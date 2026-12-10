# DealDrop

A flash-deal reservation platform. Deals with limited stock go live at a scheduled time, customers rush to reserve units, and the system guarantees no overselling under concurrent load.

---

## Table of Contents

- [Quick Start](#quick-start)
- [Running Without Docker](#running-without-docker)
- [Seeded Accounts](#seeded-accounts)
- [Running the Load Script](#running-the-load-script)
- [Running Tests](#running-tests)
- [Architecture Overview](#architecture-overview)
- [API Documentation](#api-documentation)
- [Trade-offs Made](#trade-offs-made)
- [What I Would Do With More Time](#what-i-would-do-with-more-time)
- [Known Limitations](#known-limitations)
- [Test Card Numbers](#test-card-numbers)

---

## Quick Start

**Prerequisites:** Docker and Docker Compose.

```bash
# 1. Clone the repo
git clone <repo-url>
cd dealdrop

# 2. Copy the env file
cp .env.example .env

# 3. Start everything
docker compose up --build

# 4. Seed the database (in a separate terminal, while containers are running)
npm run seed
```

That starts six services:

| Service | URL | What it is |
|---------|-----|-----------|
| Web UI | http://localhost:5173 | React frontend |
| API | http://localhost:3000 | Express REST API |
| Swagger UI | http://localhost:3000/docs | Interactive API docs |
| Payment Mock | http://localhost:4000 | Simulated payment processor |
| PostgreSQL | localhost:5432 | Main database |
| Redis | localhost:6379 | BullMQ job queue storage |

The Worker process runs inside the same Docker network, with no public port — it processes background jobs silently.

---

## Running Without Docker

You need PostgreSQL 15+ and Redis 7+ running locally. Update `DATABASE_URL` and `REDIS_URL` in `.env` to point at them.

```bash
# Install dependencies
npm install

# Run database migrations
npx prisma migrate deploy --schema packages/db/prisma/schema.prisma

# Seed test data
npm run seed

# Start all three backend processes (each in its own terminal)
npm run dev:api
npm run dev:worker
npm run dev:payment-mock

# Start the frontend
npm run dev -w @dealdrop/web
```

---

## Seeded Accounts

After running `npm run seed`, these accounts are ready. All passwords are `password123`.

| Role | Email |
|------|-------|
| Admin | admin@dealdrop.com |
| Deal Manager | manager@dealdrop.com |
| Customer | customer@dealdrop.com |
| Bulk customers | customer1@dealdrop.com … customer49@dealdrop.com |

Three deals are also seeded:

- **Samsung 65" QLED TV** — `SCHEDULED`, goes live in 24 hours
- **Sony WH-1000XM5 Headphones** — `LIVE`, 30 units available
- **Nike Air Max 2024** — `SOLD_OUT`, 10 units all held

---

## Running the Load Script

The load script simulates 1,000 customers hitting a 50-unit deal at go-live. It includes double-submits (10% of requests) and network retries (5%), then prints a correctness summary.

**The seed must be run first** (the script logs in as `manager@dealdrop.com` and 50 customer accounts).

```bash
# Default: 1,000 virtual users, 50-unit deal, concurrency 50
npm run load-test

# Custom options
npx dotenv -e .env -- tsx scripts/load-test.ts --users 500 --stock 30 --concurrency 100

# Point at a deal you already created
npx dotenv -e .env -- tsx scripts/load-test.ts --deal <uuid>
```

**Options:**

| Flag | Default | Description |
|------|---------|-------------|
| `--api` | `http://localhost:3000` | API base URL |
| `--users` | `1000` | Number of virtual users |
| `--stock` | `50` | Units in the fresh deal (ignored if `--deal` is set) |
| `--concurrency` | `50` | Maximum simultaneous requests |
| `--deal` | _(create new)_ | Reuse an existing deal ID |

**What it verifies:**

```
✅ No overselling (availableStock >= 0)
✅ Units reserved <= initial stock
✅ Successful reservation count == units reserved
✅ Error rate < 2%
```

The script exits with code `0` if all assertions pass and `1` if any fail — suitable for CI.

**Expected output (abbreviated):**

```
═══════════════════════════════════════════════════════
  DealDrop Load Test
  1000 virtual users · 50-unit deal · concurrency 50
═══════════════════════════════════════════════════════

  Deal:          abc-123...
  Initial stock: 50
  Final stock:   0  (status: SOLD_OUT)
  Units reserved: 50
  Oversold:      ✅ NO

  Outcomes:
    ✅  Successful reservations:          50
    🔴  Sold out rejections:             867
    🟡  Insufficient stock:               42
    🔁  Duplicate replayed (idempotent):  27

  Latency (ms):
    p50: 84  p95: 310  p99: 520
```

---

## Running Tests

```bash
# All tests (requires DATABASE_URL set for integration tests)
npm test -w @dealdrop/api

# Watch mode
npm run test:watch -w @dealdrop/api

# Single test file
npx vitest run apps/api/src/modules/reservations/__tests__/reservations.concurrency.test.ts
```

**Test suite overview:**

| File | Type | What it proves |
|------|------|----------------|
| `reservations.concurrency.test.ts` | Integration (real DB) | 50 concurrent requests on a 10-unit deal → exactly 10 succeed, `availableStock >= 0` always |
| `reservations.idempotency.test.ts` | Unit (mocked DB) | Same key + same body replays result; same key + different body → 422; in-flight key → 202 |
| `reservations.security.test.ts` | Unit | Ownership checks — customer cannot act on another customer's reservation |
| `deals.ledger.test.ts` | Unit | Ledger reconciliation math |
| `deals.metrics.test.ts` | Unit | Analytics aggregation |
| `users.security.test.ts` | Unit | Role enforcement on user management endpoints |

---

## Architecture Overview

```
Browser ──HTTP──► Express API (port 3000)
                      │
              ┌───────┼────────────────┐
              │                        │
         Prisma ORM               BullMQ Queue
              │                   (producer only)
              ▼                        │
         PostgreSQL                  Redis
         (source of truth)         (job storage)
                                       │
                                  BullMQ Worker
                                  (consumer only)
                                       │
                                  Prisma ORM
                                       │
                                  PostgreSQL
```

### Services

**API** (`apps/api`) — Express 5, handles all HTTP. Authenticates via HttpOnly session cookies backed by a `sessions` table in PostgreSQL. Never holds row locks during external HTTP calls.

**Worker** (`apps/worker`) — Separate Node.js process, no HTTP port. Connects to the same Redis and PostgreSQL. Runs four recurring/delayed jobs:

| Job | Schedule | Does |
|-----|---------|------|
| `deal.go-live` | Once, at `goLiveAt` | Transitions deal `SCHEDULED → LIVE` |
| `deal.end` | Once, at `endAt` | Transitions deal `LIVE/SOLD_OUT → ENDED` |
| `reservation.expire` | Every 2 seconds | Finds HELD reservations past `expiresAt`, marks them EXPIRED, returns stock |
| `payment.check` | Every 2 seconds | Finds PENDING payments (from crashed/timed-out API calls), polls the mock, applies the result |

**Payment Mock** (`apps/payment-mock`) — Standalone Express server on port 4000. Routes outcomes by card number. Stores charge state in in-memory SQLite. Simulates real-world delays, declines, and timeouts.

### How Overselling is Prevented

Every operation that reads and then modifies `availableStock` runs inside a PostgreSQL transaction with `SELECT ... FOR UPDATE` on the deal row. This row-level lock blocks any concurrent transaction from reading the same row until the first one commits. Without it, two requests reading `availableStock = 1` simultaneously would both succeed. With it, the second request waits, then reads `availableStock = 0` and correctly fails.

```
// packages/db/src/lock.ts
SELECT id, available_stock, ... FROM deals WHERE id = $1 FOR UPDATE
```

**Lock order:** deal row is always locked before reservation row, everywhere in the codebase. This prevents deadlocks when two transactions touch both tables.

### Payment Flow (3 steps)

Locks are held for microseconds, not for the duration of an external HTTP call:

1. **Transaction 1** — claim idempotency key, lock deal + reservation, insert PENDING payment, set reservation to `PAYMENT_PENDING`. Lock released.
2. **External call** — POST to payment mock (up to 5 seconds, then timeout). No database locks held here.
3. **Transaction 2** — re-lock, check payment still PENDING (idempotency guard), apply APPROVED/DECLINED/EXPIRED result.

If Step 2 times out or the API crashes, the Worker's `payment.check` job recovers the payment on the next 2-second poll by calling `GET /charges/:key` on the mock.

### Data Model (key tables)

```
users           → sessions
deals           → reservations → reservation_events
                               → payments
                → stock_ledger
idempotency_keys
```

`stock_ledger` is append-only. Every stock movement (RESERVE, RELEASE, EXPIRE, CONFIRM, ADMIN_ADJUSTMENT) writes a row with a signed `delta`. The reconciliation endpoint verifies that `initialStock + SUM(delta) = availableStock`.

---

## API Documentation

Swagger UI is available at **http://localhost:3000/docs** while the API is running.

The raw OpenAPI spec is at `http://localhost:3000/openapi.json` (importable into Postman or Insomnia).

A Postman collection is in `docs/dealdrop-full.postman_collection.json`.

**Key endpoints:**

```
POST   /auth/register
POST   /auth/login
POST   /auth/logout
GET    /auth/me

GET    /deals
POST   /deals
GET    /deals/:id
PATCH  /deals/:id
DELETE /deals/:id
POST   /deals/:id/schedule
POST   /deals/:id/unschedule
POST   /deals/:id/end
POST   /deals/:id/stock/adjust
GET    /deals/:id/ledger
GET    /deals/:id/ledger/reconciliation
GET    /deals/:id/analytics

POST   /deals/:dealId/reservations   (Idempotency-Key required)
GET    /reservations
GET    /reservations/:id
DELETE /reservations/:id

POST   /reservations/:id/pay         (Idempotency-Key required)

GET    /users
POST   /users
GET    /users/:id
PATCH  /users/:id

GET    /health
GET    /time
```

---

## Trade-offs Made

### PostgreSQL row locking over Redis distributed locks

The brief required explaining the database choice for concurrent updates. I chose PostgreSQL `SELECT ... FOR UPDATE` over Redis-based distributed locks (Redlock) because:

- It keeps the lock co-located with the data being protected. If the transaction rolls back, the lock is automatically released — no separate cleanup step.
- Redis distributed locks have edge cases around clock skew and network partitions that make them harder to reason about correctly.
- For a single PostgreSQL instance, `FOR UPDATE` is simpler, faster, and provably correct.

The downside: this couples concurrency correctness to PostgreSQL. If the database is sharded by deal in the future, `FOR UPDATE` only works within one shard.

### Polling over webhooks for payment recovery

The Worker polls the payment mock every 2 seconds for stuck PENDING payments. The assignment noted a webhook as a "Could" stretch goal. I chose polling because:

- It requires no changes to the mock's public interface.
- It is self-healing: if the Worker misses a poll cycle, it catches up on the next one.
- The 2-second interval is short enough that customers see results within seconds of the mock resolving.

The downside: 2 seconds of unnecessary load on both the Worker and the mock even when there are no PENDING payments. A webhook would eliminate this.

### Sessions in PostgreSQL, not Redis

Session tokens are stored in a `sessions` table, not in Redis. This means every authenticated API request does one PostgreSQL lookup for session validation.

I chose this because it simplifies the architecture (one less source of truth), enables immediate deactivation (delete the session row), and allows JOINs with the user table in a single query. Redis session caching would be a straightforward optimization if the session lookup became a bottleneck.

### In-memory SQLite for the payment mock

The payment mock uses Node's built-in `node:sqlite` with an in-memory database. This means mock state resets on restart, which is acceptable for a development/test tool but would not be appropriate for a staging environment where you need persistence across restarts.

### No waitlist

The assignment tagged the waitlist as "Should." I prioritized getting the core concurrency guarantees (oversell prevention, idempotency, payment recovery) solid over adding the waitlist. The reservation expiry job already returns stock to `availableStock` on each expiry, which is the foundation a waitlist would build on.

---

## What I Would Do With More Time

**Waitlist.** When a deal is SOLD_OUT, customers join a queue. On each expiry (stock returned), the Worker checks the waitlist and sends the next person a time-limited exclusive reservation window. The data model already has the primitives needed: `reservation.expiresAt`, the SOLD_OUT→LIVE transition hook, and the Worker's expiry job.

**Webhooks from the payment mock.** Replace the 2-second payment.check polling loop with a webhook: the mock POSTs to `/webhooks/payment/:chargeKey` when a charge resolves. This eliminates unnecessary polling when no payments are in-flight and delivers results faster. Would need the Worker to register the webhook URL with the mock on startup.

**Real-time push to the frontend.** The UI currently polls the API for stock counts and deal status. Server-Sent Events on a `/deals/:id/stream` endpoint would push stock updates as they happen. Combined with PostgreSQL `LISTEN/NOTIFY`, this could be done without Redis pub/sub.

**Two API instances behind nginx.** The assignment listed this as a stretch goal. The architecture is stateless at the API layer (no in-process state — all state is in PostgreSQL and Redis), so a second instance would work correctly. The only risk is session validation, which reads from PostgreSQL and is already shareable.

**Rate limiting on reserve.** Currently there is a global rate limiter on the API. A per-customer rate limit on `POST /deals/:dealId/reservations` specifically (e.g. 10 attempts per minute) would protect against bot-driven stock exhaustion.

**BullMQ dashboard.** A Bull Board UI (`@bull-board/express`) attached to the API would give visibility into delayed job timing, failed job inspection, and manual retries — useful for production ops.

**Outbox pattern for job enqueueing.** Scheduling a deal currently enqueues BullMQ jobs inside a Prisma transaction. If Redis is unreachable after the transaction commits, the jobs are lost. An outbox table (jobs written to PostgreSQL, then a background process moves them to Redis) would make this atomic.

---

## Known Limitations

**Job loss on Redis restart without persistence.** Redis is configured without AOF or RDB persistence in this setup. If Redis is restarted, all delayed jobs (`deal.go-live`, `deal.end`) are lost. Repeating jobs (expire, payment.check) are recreated by the Worker on startup via `upsertJobScheduler`, but one-time delayed jobs are not. Fix: enable Redis persistence, or implement the outbox pattern described above.

**Payment mock resets on restart.** The mock uses an in-memory SQLite store. Any PENDING payment whose charge key the mock no longer knows about will be treated as a 404 beyond the grace period and marked FAILED by the Worker. This only affects the development environment.

**No HTTPS in local development.** The session cookie is set without `Secure` in development (`NODE_ENV !== 'production'`). In production, `Secure` must be enabled and the API must be served over HTTPS.

**Concurrent double-submit behavior.** If two requests with the same idempotency key arrive simultaneously (before either has committed the idempotency row), both may succeed and create two reservations. Sequential replay — the same key sent after the first request completes — works correctly and is covered by the idempotency tests. True concurrent deduplication would require a database-level unique constraint check before the business logic runs, or a Redis lock scoped to the idempotency key.

**50 real accounts cycling for 1,000 virtual users.** The load script logs in 50 seeded customers and cycles their session cookies across 1,000 virtual user slots. This means per-customer limit checks are exercised across only 50 real user IDs. For a more realistic load test, seed 1,000 customers or run with `--users 50`.

**Frontend not production-built in Docker.** The Docker Compose file runs the web app with `vite --host` (the dev server), not a production build. This means the frontend includes source maps, hot-reload infrastructure, and slower asset serving. For a real deployment, `vite build` and a static file server (nginx) would be used instead.
