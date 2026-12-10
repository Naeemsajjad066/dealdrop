# DealDrop — Internal Architecture Deep Dive

> **Who this is for:** Anyone who wants to understand exactly why PostgreSQL, Redis, BullMQ, and the Worker process exist, what each one does, and how they talk to each other step by step across every scenario in the app.

---

## Table of Contents

1. [The Big Picture](#1-the-big-picture)
2. [Why Each Technology Exists](#2-why-each-technology-exists)
3. [Data Model at a Glance](#3-data-model-at-a-glance)
4. [State Machines](#4-state-machines)
5. [Infrastructure: Redis and BullMQ Internals](#5-infrastructure-redis-and-bullmq-internals)
6. [Scenario A — Auth: Register and Login](#6-scenario-a--auth-register-and-login)
7. [Scenario B — Deal Lifecycle: Draft → Scheduled → Live → Ended](#7-scenario-b--deal-lifecycle-draft--scheduled--live--ended)
8. [Scenario C — Reservation: Customer Reserves Units](#8-scenario-c--reservation-customer-reserves-units)
9. [Scenario D — Payment: 3-Step Flow](#9-scenario-d--payment-3-step-flow)
10. [Scenario E — Reservation Expiry (Worker Job)](#10-scenario-e--reservation-expiry-worker-job)
11. [Scenario F — Payment Check (Worker Job)](#11-scenario-f--payment-check-worker-job)
12. [Scenario G — Deal End (Worker Job)](#12-scenario-g--deal-end-worker-job)
13. [Scenario H — Concurrent Reservations (Anti-Oversell)](#13-scenario-h--concurrent-reservations-anti-oversell)
14. [Scenario I — Idempotency](#14-scenario-i--idempotency)
15. [The Lock Order Rule](#15-the-lock-order-rule)
16. [The Stock Ledger](#16-the-stock-ledger)
17. [The Payment Mock](#17-the-payment-mock)
18. [Session Management with Redis](#18-session-management-with-redis)
19. [End-to-End Data Flow Diagram](#19-end-to-end-data-flow-diagram)
20. [FAQ — Why Not Something Else?](#20-faq--why-not-something-else)

---

## 1. The Big Picture

DealDrop is a **flash-deal reservation platform**. Here is what that means operationally:

- A **Deal Manager** creates a deal (product + stock + price) and schedules it to go live at a future time.
- At the scheduled time, the deal flips to LIVE and customers can reserve units.
- Each reservation is a **time-limited hold** — the customer has `holdSeconds` seconds to pay before their hold expires and stock is returned to the pool.
- Payment goes through an **external payment service** (the mock). That HTTP call can timeout or fail.
- Multiple customers can try to reserve the last unit at the exact same millisecond.

These four facts — timed jobs, concurrent writes, external HTTP calls that can fail, and time-limited holds — are exactly why the system needs four separate technologies working together.

```
┌─────────────────────────────────────────────────────────┐
│                   Browser / API Client                   │
└──────────────────────────┬──────────────────────────────┘
                           │  HTTP
┌──────────────────────────▼──────────────────────────────┐
│                    Express API (port 3000)                │
│  auth  users  deals  reservations  payments  uploads     │
└──────┬───────────────────────┬──────────────────────────┘
       │  Prisma ORM            │  ioredis / BullMQ Queue
┌──────▼──────────┐   ┌────────▼────────────────────────┐
│   PostgreSQL    │   │             Redis                 │
│  (source of    │   │  • BullMQ job queues             │
│   truth)       │   │  • Session tokens (via sessions  │
└─────────────────┘   │    table in Postgres, NOT Redis) │
                       └────────────┬────────────────────┘
                                    │  BullMQ Worker
                       ┌────────────▼────────────────────┐
                       │   Worker Process (port-less)     │
                       │  deal.go-live  deal.end          │
                       │  reservation.expire              │
                       │  payment.check                   │
                       └────────────┬────────────────────┘
                                    │  Prisma ORM
                       ┌────────────▼────────────────────┐
                       │   PostgreSQL (same DB)            │
                       └─────────────────────────────────┘
```

> **Note:** Sessions are stored in PostgreSQL (`sessions` table), not Redis. Redis is used exclusively as BullMQ's job queue storage.

---

## 2. Why Each Technology Exists

### PostgreSQL — The Source of Truth

PostgreSQL is the **only** place where business data lives permanently. Every deal, reservation, payment, user, and ledger entry is a row in Postgres. It is chosen because:

- **ACID transactions** — multiple table writes either all succeed or all roll back. This is non-negotiable when decrementing stock and creating a reservation in the same operation.
- **`SELECT ... FOR UPDATE`** — row-level locking. This is the only mechanism that prevents two concurrent requests from both reading `availableStock = 1`, both deciding they can proceed, and both inserting a reservation (overselling).
- **`clock_timestamp()`** — returns the actual wall clock time inside a transaction, not the transaction start time. This matters when checking whether a hold has expired after acquiring a lock.
- **Enums and constraints** — the database enforces `DealStatus`, `ReservationStatus`, `PaymentStatus` at the schema level, making invalid states impossible to store.

### Redis — BullMQ's Storage Layer

Redis is a fast, in-memory data structure store. In this project it has **one job**: act as the persistent storage backend for BullMQ job queues. BullMQ uses Redis because:

- Jobs need to survive an API server restart (a delayed job scheduled for 2 hours from now must still run even if the API restarts).
- Redis `ZADD` (sorted sets) is how BullMQ schedules delayed jobs — the job's scheduled timestamp is the score, and BullMQ polls for jobs whose score ≤ now.
- Redis is single-threaded for commands, making job state transitions (WAITING → ACTIVE) atomic without locks.

> Redis is **not** used for sessions, caching, or any business data in this codebase. The `getRedis()` client in `apps/api/src/lib/redis.ts` is used only for the `/health` endpoint ping and by BullMQ internally.

### BullMQ — The Job Queue

BullMQ is a Node.js job queue library built on top of Redis. It provides:

- **Delayed jobs** — `queue.add(name, data, { delay: ms })` stores a job in Redis and delivers it to a worker after `delay` milliseconds. This is how deal go-live and deal end are triggered at exact times without polling.
- **Repeating jobs** (schedulers) — `queue.upsertJobScheduler(name, { every: ms })` fires a job on a fixed interval. This powers the `reservation.expire` scan every 2 seconds and the `payment.check` poll every 2 seconds.
- **Job deduplication by ID** — `jobId: 'deal.go-live.<uuid>'` means adding the same job twice replaces the first. This prevents duplicate go-live jobs if a deal is rescheduled.
- **Concurrency** — the Worker is started with `concurrency: 10`, meaning it can process 10 jobs in parallel. This prevents a slow `payment.check` HTTP call from blocking the `reservation.expire` scan.
- **Retry and failure tracking** — failed jobs are stored in Redis (not removed) so they can be inspected and retried.

### The Worker Process

The Worker is a **separate Node.js process** (`apps/worker/`) that runs independently from the API. It:

- Connects to the same Redis (to pull jobs) and the same PostgreSQL (via Prisma) to write results.
- Has **no HTTP server** — it is purely a background processor.
- Must be deployed alongside the API but can be scaled independently.

Why a separate process instead of running jobs inside the API? Because:
- A job that takes 30 seconds (e.g., bulk expiry of thousands of reservations) must not block API request handling.
- If the API crashes mid-payment, the Worker's `payment.check` job will recover the in-flight payment on the next poll.
- Worker and API can be restarted independently without losing scheduled jobs (they live in Redis).

---

## 3. Data Model at a Glance

```
users ──────────────┬──────────────────────────────────────────┐
                    │ owns                                       │ actor
                    ▼                                           ▼
                  deals ◄──────── stock_ledger ◄──── reservations
                    │                                       │
                    │ has many                               │ has many
                    ▼                                       ▼
              reservations ──────────────────► reservation_events
                    │
                    │ has many
                    ▼
                payments

sessions (token_hash → user_id, expires_at)
idempotency_keys (user_id + endpoint + key → cached response)
```

**Key design decisions:**

- `available_stock` on `deals` is the live counter decremented on reserve and incremented on expire/cancel. `initial_stock` never changes — it is the reference point.
- `unit_price` is **locked at reservation time** from `deal_price`. Even if a deal manager changes the price later, existing reservations pay the price they saw.
- `expires_at` on reservations is computed at creation time: `now + deal.holdSeconds`. The Worker uses this column to find expired holds.
- `charge_key` on payments equals the idempotency key sent by the client. This makes the payment to the external service idempotent — if the same `charge_key` is sent twice, the mock returns the original result.
- `idempotency_keys` stores the final HTTP response so that retrying a request replays the original result without re-running the business logic.

---

## 4. State Machines

### Deal Status

```
DRAFT ──► SCHEDULED ──► LIVE ──► SOLD_OUT ──► ENDED
  │                      │          │
  └──────────────────────┴──────────┘
     (admin end early)         (stock released back makes SOLD_OUT → LIVE)
```

| Transition | Who triggers it |
|-----------|----------------|
| DRAFT → SCHEDULED | API: `scheduleDeal()` — also enqueues BullMQ jobs |
| SCHEDULED → DRAFT | API: `unscheduleDeal()` — also removes BullMQ jobs |
| SCHEDULED → LIVE | **Worker**: `deal.go-live` job at `goLiveAt` |
| LIVE → SOLD_OUT | API: `createReservation()` when `availableStock` hits 0 |
| SOLD_OUT → LIVE | API/Worker: when stock is returned (cancel/expire/declined payment) |
| LIVE/SOLD_OUT → ENDED | **Worker**: `deal.end` job at `endAt`, or API admin action |

### Reservation Status

```
        ┌────────────────────────────────────────────────┐
        │                                                │
       HELD ──► PAYMENT_PENDING ──► CONFIRMED            │
        │               │                               │
        │               └──► HELD (decline, hold valid) │
        │               └──► EXPIRED (decline, hold gone)│
        └──► CANCELLED (customer cancels)               │
        └──► EXPIRED (Worker expire job)                │
        └───────────────────────────────────────────────┘
```

### Payment Status

```
PENDING ──► APPROVED
         ──► DECLINED
         ──► INVALID_CARD
         ──► FAILED (timeout beyond grace, or mock 404 beyond grace)
```

---

## 5. Infrastructure: Redis and BullMQ Internals

### How BullMQ Stores Jobs in Redis

BullMQ uses several Redis keys per queue. For the `deals` queue:

```
bull:deals:wait          — sorted set of jobs waiting to be picked up
bull:deals:delayed       — sorted set of delayed jobs (score = run-at timestamp in ms)
bull:deals:active        — set of jobs currently being processed
bull:deals:completed     — set of completed job IDs (removed if removeOnComplete: true)
bull:deals:failed        — set of failed jobs (kept for inspection if removeOnFail: false)
bull:deals:<jobId>       — hash of the job's data, metadata, attempts
bull:deals:scheduler:<name> — repeating job scheduler state
```

**When `queue.add('deal.go-live', data, { delay: 7200000 })`** is called:
1. BullMQ calls `ZADD bull:deals:delayed <timestamp+delay> <jobId>`.
2. The job sits there until a Worker polling loop finds jobs with score ≤ `Date.now()`.
3. When the time comes, BullMQ atomically moves the job from `delayed` to `active` and delivers it to a free Worker slot.

**Why this survives restarts:** Redis persists the sorted set. The Worker reconnects and resumes polling. The job is not lost.

### How the API and Worker Share the Queue

Both the API (`apps/api/src/lib/queue.ts`) and the Worker (`apps/worker/src/index.ts`) connect to the same Redis URL:

- The API creates a **`Queue` instance** — a producer. It only adds jobs, never consumes them.
- The Worker creates a **`Worker` instance** — a consumer. It pulls and processes jobs, never adds them (except the repeating schedulers, which are set up once at startup).

They share the queue name `'deals'` defined in `@dealdrop/shared`. This is the only coupling between the two processes.

### Repeating Jobs vs. Delayed Jobs

| Type | How set up | When it runs | Used for |
|------|-----------|--------------|---------|
| Delayed | `queue.add(name, data, { delay: ms })` | Once, after a fixed delay | `deal.go-live`, `deal.end` |
| Repeating | `queue.upsertJobScheduler(name, { every: ms })` | Every `ms` milliseconds, forever | `reservation.expire`, `payment.check` |

The repeating schedulers are set up in the Worker's `index.ts` on startup. `upsertJobScheduler` is idempotent — restarting the Worker does not create duplicate schedulers.

---

## 6. Scenario A — Auth: Register and Login

**No Redis or Worker involved.** Auth is a pure PostgreSQL operation.

### Register

```
Client                     API                      PostgreSQL
  │                         │                           │
  │── POST /auth/register ──►│                           │
  │                         │── findUnique(email) ──────►│
  │                         │◄── null ──────────────────│
  │                         │── bcrypt.hash(password) ──│ (CPU, ~100ms)
  │                         │── user.create({...}) ─────►│
  │                         │◄── user row ──────────────│
  │◄── 201 { user } ────────│                           │
```

**What is stored:** A `users` row with `password_hash` (bcrypt, `BCRYPT_ROUNDS` rounds). The raw password is never stored.

### Login

```
Client                     API                      PostgreSQL
  │                         │                           │
  │── POST /auth/login ─────►│                           │
  │                         │── findUnique(email,        │
  │                         │   select passwordHash) ───►│
  │                         │◄── user row ──────────────│
  │                         │── bcrypt.compare() ───────│ (CPU)
  │                         │── randomBytes(32) ────────│ (token = 64 hex chars)
  │                         │── sha256(token) → hash ───│
  │                         │── session.create({         │
  │                         │   tokenHash, expiresAt}) ──►│
  │                         │◄── session row ────────────│
  │◄── Set-Cookie: session= │                           │
  │    token (HttpOnly) ────│                           │
```

**Why SHA-256 on the token?** The raw token goes to the browser. If an attacker reads the `sessions` table, they get only hashes — useless without the original token. The token is never stored anywhere on the server.

**How session auth works on subsequent requests:** The `sessionMiddleware` reads the cookie, hashes it with SHA-256, looks up `sessions` table by `token_hash`, checks `expires_at`, checks `user.isActive`, and attaches `req.user` to the request. No Redis lookup.

---

## 7. Scenario B — Deal Lifecycle: Draft → Scheduled → Live → Ended

This is where **BullMQ and the Worker** first appear.

### Step 1: Create Deal (DRAFT)

API writes a row to `deals` with `status = DRAFT`. No queue involvement.

### Step 2: Schedule Deal (DRAFT → SCHEDULED)

```
API                        PostgreSQL                   Redis (BullMQ)
 │                             │                            │
 │── prisma.$transaction ──────►│                            │
 │   UPDATE deals SET           │                            │
 │   status=SCHEDULED,          │                            │
 │   goLiveAt=X, endAt=Y ──────►│                            │
 │                             │◄── updated deal ───────────│
 │── queue.add('deal.go-live', │                            │
 │   {dealId}, {delay: X-now}) ─────────────────────────────►│
 │── queue.add('deal.end',      │                            │
 │   {dealId}, {delay: Y-now}) ─────────────────────────────►│
 │◄── tx commit ───────────────│                            │
```

**Critical detail:** Both the database update and both `queue.add()` calls happen inside a `prisma.$transaction`. If the DB update fails, neither job is enqueued. If Redis is unreachable after the DB commits — the jobs are lost. This is an acknowledged trade-off (the TODO in the codebase notes this). A production system would use an outbox pattern or check for missing jobs on startup.

**Job IDs:** `deal.go-live.<dealId>` and `deal.end.<dealId>`. Using deterministic IDs means if `scheduleDeal` is called twice (a retry), the second call replaces the first job — no duplicates.

### Step 3: Unschedule Deal (SCHEDULED → DRAFT)

```
API                        PostgreSQL                   Redis (BullMQ)
 │── prisma.$transaction ──►│                            │
 │   UPDATE deals SET        │                            │
 │   status=DRAFT,           │                            │
 │   goLiveAt=null, endAt=null►│                           │
 │── queue.remove('deal.go-live.<id>') ──────────────────►│
 │── queue.remove('deal.end.<id>') ───────────────────────►│
 │◄── tx commit ────────────│                            │
```

### Step 4: Go Live (SCHEDULED → LIVE) — Worker

```
Redis (BullMQ)              Worker                   PostgreSQL
 │                             │                         │
 │  delay expires ─────────────►│                         │
 │  deliver job ───────────────►│                         │
 │                             │── findUnique(dealId) ───►│
 │                             │◄── { status: SCHEDULED }─│
 │                             │── deal.update(LIVE) ─────►│
 │                             │◄── updated ──────────────│
 │                             │── job complete ──────────►│
 │  remove from active ────────│                         │
```

**Idempotency guard:** If the job fires twice (BullMQ retry after a crash), the Worker checks `deal.status !== 'SCHEDULED'` and returns early. The second run is a no-op.

### Step 5: Deal Ends (LIVE/SOLD_OUT → ENDED) — Worker

Same pattern as go-live but fired at `endAt`. The Worker checks `status === 'LIVE' || status === 'SOLD_OUT'` before updating.

---

## 8. Scenario C — Reservation: Customer Reserves Units

This is the most complex single-request scenario because it must prevent overselling under concurrent load.

### Full Step-by-Step Flow

```
Client                     API                        PostgreSQL
  │                         │                              │
  │── POST /deals/:id/       │                              │
  │   reservations           │                              │
  │   Idempotency-Key: K1 ──►│                              │
  │                         │                              │
  │                         │── prisma.$transaction ───────►│
  │                         │                              │
  │                         │  1. findUnique(idempotency)  │
  │                         │     → null (first request) ──►│
  │                         │                              │
  │                         │  2. idempotencyKey.create() ──►│
  │                         │     (claim the slot)          │
  │                         │                              │
  │                         │  3. SELECT * FROM deals       │
  │                         │     WHERE id = $1             │
  │                         │     FOR UPDATE          ──────►│
  │                         │     ← BLOCKS if another tx   │
  │                         │       holds this row's lock  │
  │                         │◄── locked deal row ──────────│
  │                         │                              │
  │                         │  4. Check status === 'LIVE'  │
  │                         │     Check endAt > now         │
  │                         │     Check availableStock >= qty│
  │                         │     Check per-customer limit  │
  │                         │                              │
  │                         │  5. UPDATE deals SET          │
  │                         │     availableStock -= qty ───►│
  │                         │                              │
  │                         │  6. reservation.create()      │
  │                         │     (HELD, expiresAt=now+hold)►│
  │                         │     reservationEvent.create() ►│
  │                         │     stockLedger.create()      │
  │                         │     (type=RESERVE, delta=-qty)►│
  │                         │                              │
  │                         │  7. if newStock === 0:        │
  │                         │     UPDATE deals SET          │
  │                         │     status = 'SOLD_OUT' ─────►│
  │                         │                              │
  │                         │  8. idempotencyKey.update()   │
  │                         │     (store 201 response) ─────►│
  │                         │                              │
  │                         │◄── COMMIT ───────────────────│
  │                         │                              │
  │◄── 201 { reservation } ─│                              │
```

**Why everything is in one transaction:** If the server crashes after step 5 (stock decremented) but before step 6 (reservation created), stock would be permanently lost. The transaction ensures atomicity — either all 8 steps succeed or nothing changes.

**Why `SELECT ... FOR UPDATE`:** Without it, two concurrent requests could both read `availableStock = 1`, both pass the stock check, both decrement to 0, and both create reservations. `FOR UPDATE` makes the second request wait at step 3 until the first transaction commits. After the commit, the second request reads `availableStock = 0` and fails correctly.

---

## 9. Scenario D — Payment: 3-Step Flow

Payment is the most architecturally interesting scenario because it involves an **external HTTP call that can fail or timeout**.

### Why Three Steps?

The external payment service (`POST /charges`) can:
1. Succeed quickly (APPROVED or DECLINED in ~500ms).
2. Timeout (5 seconds, then aborted — the mock card `4000000000000119` simulates this).
3. Never respond (network failure).

A naive approach — call the payment API inside a database transaction — would hold a database row lock open during the HTTP call. If the HTTP call takes 5 seconds, that lock blocks every other request touching the same deal for 5 seconds. That is unacceptable.

The 3-step design solves this by **minimizing the time any lock is held**:

### Step 1 — Transaction 1: Claim the Payment Slot

```
API                                        PostgreSQL
 │── prisma.$transaction ─────────────────►│
 │                                         │
 │  1. Check/claim idempotency key         │
 │  2. Lock deal (FOR UPDATE)              │
 │  3. Lock reservation (FOR UPDATE)       │
 │  4. Check: owner, status=HELD, not expired│
 │  5. payment.create({ status: PENDING })  │
 │  6. reservation.update(PAYMENT_PENDING) │
 │  7. reservationEvent.create()           │
 │  8. idempotencyKey.update(202)          │
 │                                         │
 │◄── COMMIT (locks released) ────────────│
 │   (holds deal & reservation lock for
 │    ~1ms — not 5 seconds)
```

After this transaction commits, the reservation is `PAYMENT_PENDING` and there is a `PENDING` payment row. If the server crashes right here, the Worker's `payment.check` job will recover it.

### Step 2 — External HTTP Call (Outside Any Transaction)

```
API                             Payment Mock (port 4000)
 │── POST /charges ────────────►│
 │   { chargeKey, amount,       │
 │     cardNumber, ... }        │
 │                              │── determine outcome based on card
 │                              │── wait MOCK_DELAY_MS (~500ms)
 │◄── { status: 'APPROVED' } ───│
```

No database locks held during this. If this times out (>5s), the API throws and falls through to returning 202 "Payment in progress". The Worker will check the payment status later.

### Step 3 — Transaction 2: Apply the Result

```
API                                        PostgreSQL
 │── prisma.$transaction ─────────────────►│
 │                                         │
 │  1. findUnique(payment by chargeKey)    │
 │     if payment.status !== 'PENDING'     │
 │     → already handled, return early     │
 │                                         │
 │  2. Lock deal (FOR UPDATE)              │
 │  3. Lock reservation (FOR UPDATE)       │
 │  4. Check if hold has expired           │
 │                                         │
 │  If APPROVED:                           │
 │    payment.update(APPROVED)             │
 │    reservation.update(CONFIRMED)        │
 │    reservationEvent.create()            │
 │    stockLedger.create(CONFIRM, delta=0) │
 │                                         │
 │  If DECLINED and hold still valid:      │
 │    payment.update(DECLINED)             │
 │    reservation.update(HELD)   ← retry  │
 │    reservationEvent.create()            │
 │                                         │
 │  If DECLINED and hold expired:          │
 │    payment.update(DECLINED)             │
 │    reservation.update(EXPIRED)          │
 │    deal.update(availableStock += qty)   │
 │    stockLedger.create(EXPIRE, delta=+q) │
 │                                         │
 │◄── COMMIT ──────────────────────────────│
```

**Why check `payment.status !== 'PENDING'` at the start of Transaction 2?** The Worker's `payment.check` job might have already processed this payment while Step 2 was running. The idempotency guard prevents double-application.

### Full Timeline with Timeout Recovery

```
T+0ms    Transaction 1 commits. Reservation=PAYMENT_PENDING, Payment=PENDING.
T+5000ms HTTP call times out. API returns 202 to client.
T+7000ms Worker payment.check fires (every 2000ms).
           Finds PENDING payment for this reservation.
           Calls GET /charges/<chargeKey> on the mock.
           Mock returns { status: 'APPROVED' } (resolved after 15s).
           Worker runs Transaction 2: CONFIRMED.
T+9000ms Worker payment.check fires again.
           payment.status is now APPROVED (not PENDING).
           Guard triggers. No-op.
```

---

## 10. Scenario E — Reservation Expiry (Worker Job)

Runs every 2 seconds. Finds HELD reservations past their `expiresAt` and releases their stock.

### Step-by-Step

```
Redis (BullMQ)         Worker                              PostgreSQL
 │                       │                                    │
 │── every 2000ms ───────►│                                    │
 │  deliver job           │                                    │
 │                       │── findMany({                       │
 │                       │   status: HELD,                    │
 │                       │   expiresAt: { lte: new Date() },  │
 │                       │   take: 100 }) ────────────────────►│
 │                       │◄── [ {id, dealId}, ... ] ──────────│
 │                       │                                    │
 │                       │  for each candidate:               │
 │                       │                                    │
 │                       │── prisma.$transaction ─────────────►│
 │                       │  1. lockDeal(tx, dealId)           │
 │                       │     SELECT ... FOR UPDATE ──────────►│
 │                       │◄── locked deal ────────────────────│
 │                       │                                    │
 │                       │  2. lockReservation(tx, reservId)  │
 │                       │     SELECT ... FOR UPDATE ──────────►│
 │                       │◄── locked reservation ─────────────│
 │                       │                                    │
 │                       │  3. clock_timestamp() check        │
 │                       │     (re-verify expiry after lock)  │
 │                       │                                    │
 │                       │  4. reservation.update(EXPIRED) ───►│
 │                       │  5. reservationEvent.create() ─────►│
 │                       │  6. deal.update(               │
 │                       │     availableStock += qty) ────────►│
 │                       │  7. stockLedger.create(EXPIRE) ────►│
 │                       │◄── COMMIT ─────────────────────────│
 │                       │                                    │
 │                       │  After tx:                         │
 │                       │  if deal was SOLD_OUT and          │
 │                       │  availableStock > 0 and            │
 │                       │  endAt > now:                      │
 │                       │── deal.update(LIVE) ───────────────►│
```

**Why is the SOLD_OUT → LIVE transition done outside the transaction?** It reads the `availableStock` that was just committed. Inside the transaction, the `UPDATE` to `availableStock` is not yet visible to other connections. Outside the transaction, it reads the committed value and can safely decide to flip the deal back to LIVE.

**Why batch size of 100?** To keep each individual transaction short. If 10,000 reservations expire simultaneously (a large deal just ended), the job processes them in batches of 100, each in its own transaction. One slow or failed expiry does not roll back all 100.

---

## 11. Scenario F — Payment Check (Worker Job)

Runs every 2 seconds. Recovers payments stuck in `PENDING` state (timeout, crash, or network failure during the payment HTTP call).

### Why This Job Exists

Consider this sequence:
1. Transaction 1 commits. `payment.status = PENDING`.
2. The API calls the payment mock. The network cable is physically unplugged.
3. The API process crashes.
4. No one ever calls Transaction 2.
5. The reservation is permanently stuck in `PAYMENT_PENDING`.

The `payment.check` job is the safety net. It polls the mock's `GET /charges/:chargeKey` endpoint to find out what actually happened and applies the result.

### Grace Period Logic

```
ageMs = now - payment.createdAt

if mockStatus === 'PROCESSING' and ageMs < PAYMENT_GRACE_MS (60s):
    → Wait. The mock might still be processing.

if mockStatus === 'PROCESSING' and ageMs > 60s:
    → Treat as FAILED. Something went wrong.

if GET /charges/:key returns 404 and ageMs > 60s:
    → Treat as FAILED. The mock never received the charge.

if GET /charges/:key returns 404 and ageMs < 60s:
    → Wait. The charge might still be in-flight.
```

A `FAILED` payment is marked with `needsReview: true` for human inspection. It is then treated as `DECLINED` for the reservation state machine (the customer can retry if the hold is still valid).

---

## 12. Scenario G — Deal End (Worker Job)

Fires once at `endAt` for each scheduled deal.

### What Happens

```
Worker                              PostgreSQL
 │                                      │
 │── findUnique(dealId) ────────────────►│
 │◄── { status: 'LIVE' } ───────────────│
 │                                      │
 │── deal.update({ status: 'ENDED' }) ──►│
 │◄── updated ──────────────────────────│
```

**Current behavior (TODO in codebase):** HELD reservations are not yet auto-cancelled when a deal ends. The expiry worker will naturally clean them up once their `expiresAt` passes. PAYMENT_PENDING reservations are left to resolve naturally — the payment check worker will confirm or decline them.

**Market standard rationale:** Payments initiated before the deal ended should be honored. A customer who clicked "Pay" at 21:59:59 on a deal ending at 22:00:00 should not have their charge voided mid-flight.

---

## 13. Scenario H — Concurrent Reservations (Anti-Oversell)

This is the hardest correctness problem: **two users try to reserve the last unit simultaneously**.

### Without `SELECT ... FOR UPDATE` (The Bug)

```
Time    Connection A                    Connection B
T1      BEGIN                           BEGIN
T2      SELECT available_stock → 1      SELECT available_stock → 1
T3      1 >= 1 ✓ (passes check)         1 >= 1 ✓ (passes check)
T4      UPDATE stock = 1 - 1 = 0        UPDATE stock = 1 - 1 = 0
T5      INSERT reservation              INSERT reservation
T6      COMMIT                          COMMIT
```

Result: 2 reservations for 1 unit of stock. The database allows this because both transactions read the value before either committed.

### With `SELECT ... FOR UPDATE` (The Fix)

```
Time    Connection A                    Connection B
T1      BEGIN                           BEGIN
T2      SELECT ... FOR UPDATE → 1       SELECT ... FOR UPDATE
                                        ← BLOCKED (waiting for A's lock)
T3      1 >= 1 ✓
T4      UPDATE stock = 0
T5      INSERT reservation
T6      COMMIT → lock released          ← UNBLOCKED
T7                                      reads stock → 0
                                        0 >= 1 ✗ → INSUFFICIENT_STOCK error
```

Result: 1 reservation, correct behavior. Connection B waits at T2 and then correctly rejects.

### Where This Lock is Used

Every operation that reads and then modifies `availableStock` or checks `reservationStatus` acquires the lock:
- `reservations.service.ts` — `createReservation()`
- `reservations.service.ts` — `cancelReservation()`
- `payments.service.ts` — both Transaction 1 and Transaction 2 of `payReservation()`
- `payment.check.ts` — Worker's `applyResult()`
- `reservation.expire.ts` — Worker's `expireSingle()`

---

## 14. Scenario I — Idempotency

**Problem:** Networks are unreliable. A client sends `POST /reservations`, the server processes it successfully, inserts the reservation, and then the response is lost (TCP timeout). The client retries. Without idempotency, a second reservation is created.

**Solution:** The client generates a unique `Idempotency-Key` header (e.g., a UUID). The server stores the key and the final response. On retry, the server returns the stored response without re-running the business logic.

### How It Works in This Codebase

```
Request → check idempotency_keys table
            ├── key exists, same hash, response stored → return stored response
            ├── key exists, same hash, no response yet → 202 (still processing)
            ├── key exists, different hash → 422 (misuse)
            └── key absent → claim it (INSERT) → run business logic
                                                  → store response (UPDATE)
                                                  → return fresh response
```

**The key insight:** The `idempotencyKey.create()` happens **inside the same transaction as the business logic**. If the business logic rolls back, the key claim also rolls back. The next retry will find no key and re-run from scratch.

**For payment specifically:** The `idempotency_key` is reused as the `charge_key` sent to the payment mock. This means:
- The same payment is never charged twice, even if the client retries the pay endpoint.
- The mock's own idempotency (backed by SQLite) also protects against duplicate charges at the network level.

---

## 15. The Lock Order Rule

**Rule: Always lock `deals` before `reservations` within any transaction.**

**Why:** Deadlocks occur when two transactions acquire locks in opposite orders:
```
Transaction A: locks reservation R1, waits for deal D1
Transaction B: locks deal D1, waits for reservation R1
→ Deadlock. PostgreSQL kills one transaction.
```

By enforcing a consistent order (deal → reservation everywhere), no deadlock is possible:
```
Transaction A: waits for deal D1 lock
Transaction B: holds deal D1 lock, finishes and releases
Transaction A: acquires deal D1 lock, then acquires reservation R1 lock
→ No deadlock. Sequential.
```

This rule is documented in `packages/db/src/lock.ts` and must be followed by any new code that touches both tables in a transaction.

---

## 16. The Stock Ledger

The `stock_ledger` table is an **append-only audit log** of every stock movement.

| Type | When Created | Delta |
|------|-------------|-------|
| `RESERVE` | Customer creates a reservation | `-quantity` |
| `RELEASE` | Customer cancels a HELD reservation | `+quantity` |
| `EXPIRE` | Worker expires a HELD reservation | `+quantity` |
| `CONFIRM` | Payment approved | `0` (stock was already decremented at RESERVE) |
| `ADMIN_ADJUSTMENT` | Admin adjusts stock directly | `±delta` |

**Reconciliation:** The sum of all deltas should equal `availableStock - initialStock`. The API exposes a reconciliation endpoint (`GET /deals/:id/ledger/reconciliation`) that computes this and flags any discrepancy. This is how you detect bugs in production without reading complex transaction logs.

---

## 17. The Payment Mock

The payment mock (`apps/payment-mock/`) is a standalone Express server on port 4000. It simulates an external payment processor.

### Card Number Routing

| Card Number | Outcome |
|------------|---------|
| `4242 4242 4242 4242` | APPROVED |
| `4000 0000 0000 0002` | DECLINED |
| `4000 0000 0000 0119` | No response for 15 seconds (timeout simulation) |
| Anything else | INVALID_CARD |

### How the Timeout Card Tests the Recovery Flow

1. API calls `POST /charges` with card `...0119`.
2. Mock creates a `PROCESSING` charge in its SQLite store. Schedules `resolveCharge('APPROVED')` after 15 seconds. Holds the HTTP response.
3. API's `AbortController` fires after `PAYMENT_TIMEOUT_MS` (5 seconds). The fetch throws.
4. API catches the error, returns 202 to client. Reservation stays `PAYMENT_PENDING`.
5. Worker's `payment.check` job fires 2 seconds later. Calls `GET /charges/<key>`.
6. Mock returns `{ status: 'PROCESSING' }` (charge is still in progress, not yet 15s).
7. Worker checks grace period: `ageMs < 60s` → wait.
8. Worker fires again at T+15s. Charge is now `APPROVED`.
9. Worker applies Transaction 2: reservation → CONFIRMED.

The mock's storage is **in-memory SQLite** (`new DatabaseSync(':memory:')`). It resets on restart. This is intentional — it is only a development/test tool.

---

## 18. Session Management with Redis

Technically, **sessions are not stored in Redis in this codebase**. They are stored in the `sessions` table in PostgreSQL. Redis is exclusively BullMQ's backing store.

Here is how session lookup works on every authenticated request:

```
Request with cookie: session=<64-char-hex-token>
         │
         ▼
sessionMiddleware:
  1. Read cookie
  2. sha256(token) → tokenHash
  3. SELECT * FROM sessions JOIN users WHERE token_hash = $1
  4. Check session.expiresAt > now
  5. Check user.isActive = true
  6. req.user = user row
  7. next()
```

This means **every authenticated request hits PostgreSQL once for session validation**. For a high-traffic system you would cache this in Redis with a short TTL. This codebase keeps it simple.

The `/health` endpoint pings Redis with `redis.ping()` to verify the Redis connection is alive, which is why `getRedis()` is called from the app — but that Redis instance is the same ioredis client that BullMQ uses internally.

---

## 19. End-to-End Data Flow Diagram

### Happy Path: Customer Reserves and Pays

```
1. DEAL MANAGER schedules deal
   API ──► Postgres: deals.status = SCHEDULED
   API ──► Redis: ZADD bull:deals:delayed (go-live job, end job)

2. TIME PASSES

3. WORKER: deal.go-live fires
   Redis ──► Worker: deliver job
   Worker ──► Postgres: deals.status = LIVE

4. CUSTOMER reserves
   API ──► Postgres (tx):
     FOR UPDATE deal
     availableStock -= qty
     INSERT reservation (HELD, expiresAt = now + holdSeconds)
     INSERT reservation_events
     INSERT stock_ledger (RESERVE, delta=-qty)
     INSERT idempotency_keys (201 response)

5. CUSTOMER pays
   API ──► Postgres (tx1):
     FOR UPDATE deal, reservation
     INSERT payment (PENDING)
     UPDATE reservation → PAYMENT_PENDING
     INSERT reservation_events
     UPDATE idempotency_keys (202)
   
   API ──► payment-mock: POST /charges
   payment-mock ──► API: { status: 'APPROVED' }
   
   API ──► Postgres (tx2):
     FOR UPDATE deal, reservation
     UPDATE payment → APPROVED
     UPDATE reservation → CONFIRMED
     INSERT reservation_events
     INSERT stock_ledger (CONFIRM, delta=0)

6. TIME PASSES (deal endAt arrives)

7. WORKER: deal.end fires
   Redis ──► Worker: deliver job
   Worker ──► Postgres: deals.status = ENDED
```

### Unhappy Path: Hold Expires

```
4. CUSTOMER reserves (same as above)

5. CUSTOMER does NOT pay within holdSeconds

6. WORKER: reservation.expire (every 2s)
   Worker ──► Postgres (scan): find HELD reservations past expiresAt
   Worker ──► Postgres (tx per reservation):
     FOR UPDATE deal
     FOR UPDATE reservation
     UPDATE reservation → EXPIRED
     INSERT reservation_events
     UPDATE deal.availableStock += qty
     INSERT stock_ledger (EXPIRE, delta=+qty)
   Worker ──► Postgres (outside tx):
     if deal.status == SOLD_OUT and availableStock > 0 and endAt > now:
       UPDATE deals → LIVE (deal reopens!)
```

---

## 20. FAQ — Why Not Something Else?

### Why not use Redis for sessions instead of PostgreSQL?

You could. Redis sessions are faster (no SQL join). But this codebase prioritizes correctness: PostgreSQL sessions are durable (survive Redis restart), have referential integrity (deleting a user cascades to sessions), and can be queried with SQL. Redis would add a second source of truth.

### Why not use a cron job instead of BullMQ?

A cron job fires on a schedule (e.g., every minute). Triggering deal go-live at exactly `goLiveAt` would require either polling every second (wasteful) or accepting up to 60 seconds of latency. BullMQ's delayed jobs are precise to milliseconds because Redis sorted sets allow "give me all jobs with score ≤ now".

### Why not use PostgreSQL `pg_cron` for the expiry job?

You could — `pg_cron` is a PostgreSQL extension that runs SQL on a schedule. But it couples the schedule logic to the database, makes local development harder (needs the extension installed), and cannot do HTTP calls (like `payment.check` needs). BullMQ keeps the scheduling in application code where it is easier to test and version-control.

### Why not Kafka or RabbitMQ instead of BullMQ?

Kafka and RabbitMQ are message brokers designed for high-throughput event streaming between many services. This system has one producer (the API) and one consumer (the Worker). BullMQ on Redis is simpler to operate, provides delayed jobs natively, and is sufficient for this scale. Migrate to Kafka if you need fan-out to multiple consumers or audit logs of every job ever run.

### Why is the payment call outside the transaction?

Holding a database row lock for 5+ seconds during an HTTP call is catastrophic for concurrency. If `holdSeconds = 600` and the system processes 100 payments/second, you would have 500 open transactions all holding locks, starving out every other operation. The 3-step pattern — claim slot (fast tx), call external service (no lock), apply result (fast tx) — keeps locks held for microseconds.

### Why does the Worker use Prisma instead of raw SQL?

Both the API and the Worker share the `@dealdrop/db` package, which exports the Prisma client and the `lockDeal`/`lockReservation` helpers. Using Prisma everywhere means schema changes (a migration) are reflected everywhere automatically. The lock helpers use raw SQL (`$queryRaw`) only for the `SELECT ... FOR UPDATE` syntax that Prisma's high-level API does not support.

---

*Generated from source analysis of `apps/api`, `apps/worker`, `apps/payment-mock`, and `packages/db` in the DealDrop monorepo.*
