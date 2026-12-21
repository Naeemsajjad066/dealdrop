# DealDrop: Design Document

> Last updated: Dec 2026. Reflects what has been implemented and shipped.

---

## 1. Stack

**TypeScript** throughout. React (Vite) frontend, Express API, PostgreSQL, Redis + BullMQ worker, Docker Compose.

**Why PostgreSQL over MongoDB:**
Row-level locking (`SELECT … FOR UPDATE`) and serializable transactions make it straightforward to enforce the core invariant — stock never goes below zero — without application-level compare-and-swap loops. Every stock-changing path runs inside a short transaction that locks the deal row first. MongoDB's document model would require distributed locks or optimistic retries to achieve the same guarantee.

**Why Express over Next.js:**
The system needs separate backend processes (API and worker run independently). There are no server-rendering or SEO requirements, so the complexity of a full-stack framework brings no benefit.

**Data access:** Prisma ORM with PostgreSQL, explicit SQL for time-critical checks (`clock_timestamp()`), and raw `SELECT … FOR UPDATE` via lock helpers in `@dealdrop/db`.

---

## 2. Architecture

```mermaid
flowchart LR
  Web[React app\nVite · port 5173] -->|HTTPS + session cookie| API[Express API\nport 3000]
  API --> DB[(PostgreSQL\nport 5432)]
  API --> Redis[(Redis\nport 6379)]
  API -->|POST /charges| Mock[Payment Mock\nport 4000]
  Redis --> Worker[BullMQ Worker]
  Worker --> DB
  Worker -->|GET /charges/:key| Mock
  Mock --> MemDB[(In-memory SQLite\nno persistence)]
```

**PostgreSQL** is the source of truth. Redis backs BullMQ job queues and the login rate-limit counter. The payment mock runs as its own process with its own in-memory SQLite store (no shared state with the API or worker).

All five services — `postgres`, `redis`, `api`, `worker`, `payment-mock`, `web` — start with `docker compose up`. The `migrate` service runs `prisma migrate deploy` to completion before `api` and `worker` are allowed to start.

---

## 3. Data Model

### Core tables

| Table | Key columns and constraints |
|---|---|
| `users` | `email` UNIQUE; `password_hash` (bcrypt cost 12); `role` (ADMIN / DEAL_MANAGER / CUSTOMER); `is_active` BOOL |
| `sessions` | `token_hash` UNIQUE (SHA-256 of raw 32-byte random token); `user_id` FK; `expires_at`; index on `user_id` |
| `deals` | `owner_id` FK; `title`, `description`, `image_url`; `original_price` INT, `deal_price` INT; `initial_stock` INT, `available_stock` INT (CHECK ≥ 0); `per_customer_limit` INT; `hold_seconds` INT; `go_live_at`, `end_at` TIMESTAMPTZ nullable; `status` enum; DB constraints: `available_stock ≥ 0`, `initial_stock > 0`, `deal_price > 0 AND deal_price < original_price`, `end_at > go_live_at`; indexes on `(status, go_live_at)`, `(status, end_at)`, `(owner_id)` |
| `reservations` | `deal_id` FK; `user_id` FK; `quantity` INT (CHECK > 0); `unit_price` INT; `status` enum; `expires_at`; indexes on `(deal_id, user_id, status)`, `(status, expires_at)`, `(user_id, created_at)` |
| `reservation_events` | `reservation_id` FK; `actor_id` FK nullable (null = system/worker); `from_status` nullable; `to_status`; `created_at`; index on `reservation_id` |
| `payments` | `reservation_id` FK; `charge_key` TEXT UNIQUE; `amount` INT; `status` enum; `card_last4` CHAR(4) nullable; `needs_review` BOOL; partial unique index — only one PENDING payment per reservation; indexes on `(reservation_id)`, `(status, created_at)` |
| `stock_ledger` | `deal_id` FK; `reservation_id` FK nullable; `actor_id` FK nullable; `type` enum; `quantity` INT; `delta` INT; `reason` TEXT; `created_at`; PostgreSQL trigger blocks all UPDATE and DELETE — ledger is append-only by constraint, not just convention; index on `(deal_id, created_at)` |
| `idempotency_keys` | UNIQUE `(user_id, endpoint, key)`; `request_hash` TEXT; `response_status` INT nullable; `response_body` JSONB nullable |

### Enums

- **DealStatus:** DRAFT · SCHEDULED · LIVE · SOLD_OUT · ENDED
- **ReservationStatus:** HELD · PAYMENT_PENDING · CONFIRMED · CANCELLED · EXPIRED
- **PaymentStatus:** PENDING · APPROVED · DECLINED · INVALID_CARD · FAILED
- **LedgerType:** RESERVE · RELEASE · EXPIRE · CONFIRM · ADMIN_ADJUSTMENT

---

## 4. Deal State Machine

```mermaid
stateDiagram-v2
  [*] --> DRAFT
  DRAFT --> SCHEDULED : staff schedules (sets goLiveAt / endAt, enqueues BullMQ jobs)
  SCHEDULED --> DRAFT : staff unschedules (cancels BullMQ jobs)
  SCHEDULED --> LIVE : worker fires deal.go-live at goLiveAt
  LIVE --> SOLD_OUT : availableStock reaches 0
  SOLD_OUT --> LIVE : units released (cancel / expire returns stock)
  LIVE --> ENDED : endAt reached (worker) or staff ends early
  SOLD_OUT --> ENDED : endAt reached (worker) or staff ends early
  ENDED --> [*]
```

All other transitions are rejected with `400 INVALID_STATE`. State machine logic lives in `deal.policy.ts` (`isValidStateTransition`), not in individual service methods.

**Edit restrictions:** deals can only be edited while in DRAFT state. `canEditDeal(status)` enforces this. The stock adjustment endpoint (`POST /deals/:id/adjust-stock`) is the only way to change `availableStock` on a live deal, and it is restricted to ADMIN.

---

## 5. Concurrency and Failure Handling

This section addresses the four races called out in the brief.

### 5.1 Overselling and per-customer limits

Every path that changes stock runs in a PostgreSQL transaction that **locks the deal row first** with `SELECT … FOR UPDATE`. This serialises all concurrent reservations for the same deal — only one transaction can hold the lock at a time.

**Reserve flow (9 steps, all inside one transaction):**

1. Claim the idempotency key (insert or find the row).
2. Lock the deal row (`FOR UPDATE`).
3. Check status is LIVE.
4. Check `endAt` using `clock_timestamp()` after the lock (not `now()`, which is fixed at transaction start).
5. Check `availableStock >= quantity`.
6. Check per-customer limit: count the caller's HELD + PAYMENT_PENDING + CONFIRMED units on this deal, then add the requested quantity.
7. Decrement `availableStock`.
8. Insert the reservation (HELD), a `ReservationEvent`, and a `StockLedger` row.
9. If `availableStock` is now 0, set deal status to SOLD_OUT.
10. Store the idempotency response and commit.

The PostgreSQL `CHECK (available_stock >= 0)` constraint is a last-resort safety net — if a bug skips the application-level check, the row constraint catches it.

**Lock order:** deal row is always locked before the reservation row. This fixed order prevents deadlocks between the reserve, cancel, expire, and payment paths.

### 5.2 Duplicate requests (idempotency)

Both the reserve endpoint and the pay endpoint require an `Idempotency-Key` header. The key is stored in the `idempotency_keys` table with a unique constraint on `(user_id, endpoint, key)`.

Behaviour:
- **Same key, same request body, response already stored:** return the stored response — no second reservation or charge created.
- **Same key, same request body, still processing:** return 202 (the transaction is in flight).
- **Same key, different request body:** return 422 `DUPLICATE_REQUEST`.
- **Business rejections (SOLD_OUT, LIMIT_REACHED, etc.):** stored in the idempotency row too, so a replay gets the same error without hitting the database again.

The `chargeKey` sent to the payment mock is the same value as the idempotency key on the pay request. This prevents duplicate charges on the mock side as well.

The frontend `useIdempotentAction` hook generates one UUID per user intent and automatically rotates to a fresh key after a 402 response (declined / invalid card, hold still valid — retry is intentional).

### 5.3 Payment arriving at the exact moment a hold expires

**Rule: a payment accepted before `expiresAt` wins.**

The pay flow enforces this in Transaction 1:
- It checks `reservation.status === 'HELD'` and `reservation.expiresAt > clock_timestamp()` inside the same FOR UPDATE lock.
- If either check fails, the payment is rejected immediately — the transaction is never created.

The expiry worker only processes HELD reservations. Once a reservation is set to PAYMENT_PENDING in Transaction 1, the worker's expiry scan skips it. There is no race where both expire and pay succeed.

The full state table:

| Condition | Outcome |
|---|---|
| `status = HELD`, `expiresAt > now` | Payment proceeds → PAYMENT_PENDING |
| `status = HELD`, `expiresAt ≤ now` | 400 `HOLD_EXPIRED` — no payment created |
| `status ≠ HELD` | 400 `INVALID_STATE` |

### 5.4 Unreliable payments (slow responses, timeouts, declines)

The payment flow has three distinct transactions to keep the payment call outside any database lock:

**Transaction 1 (before the HTTP call):**
- Claim idempotency key.
- Lock deal → lock reservation.
- Verify HELD and not expired.
- Insert a PENDING `Payment` row.
- Set reservation to PAYMENT_PENDING.
- Store 202 in idempotency row (crash recovery: worker will finish it).

**HTTP call (outside any transaction):**
- POST to the mock with `PAYMENT_TIMEOUT_MS` timeout (default 5 s).
- If it times out or throws, return 202 — worker will poll later.

**Transaction 2 (after the HTTP call):**
- Re-fetch the payment row — only proceed if status is still PENDING (idempotent guard).
- Apply the result:

| Mock result | Action |
|---|---|
| APPROVED | Reservation → CONFIRMED; ledger entry with delta 0 (stock already decremented at reserve time) |
| DECLINED or INVALID_CARD, hold still valid | Reservation → HELD; payment record updated; customer can retry with a new idempotency key |
| DECLINED or INVALID_CARD, hold expired | Reservation → EXPIRED; stock returned; ledger entry EXPIRE |
| Timeout / PROCESSING | Stay PAYMENT_PENDING; worker polls `GET /charges/:key` every 2 s |

**Worker crash recovery:** if the API crashes after Transaction 1 but before Transaction 2, the `payment.check` job finds the PENDING payment and calls the mock. If the mock has no record (request never reached it), the payment is marked FAILED with `needs_review = true` after the grace period (`PAYMENT_GRACE_MS`, default 60 s — longer than the request timeout, so a delayed response from the mock will still be found). Units stay held until the hold naturally expires.

---

## 6. Stock Ledger

Every stock change writes one append-only row to `stock_ledger`. A PostgreSQL trigger (`stock_ledger_append_only`) raises an exception on any UPDATE or DELETE — the guarantee is at the database level, not application level.

| Type | delta | When |
|---|---|---|
| RESERVE | `-quantity` | Reservation created (HELD) |
| RELEASE | `+quantity` | Reservation cancelled by customer |
| EXPIRE | `+quantity` | Reservation expired by worker or payment flow |
| CONFIRM | `0` | Payment approved (stock was already decremented at RESERVE) |
| ADMIN_ADJUSTMENT | `±delta` | Admin manually adjusts stock |

**Reconciliation invariant:** `initialStock + SUM(all ledger deltas) = availableStock`

This is verified by `GET /deals/:id/reconciliation`, which also returns a breakdown by entry type and a `balanced: true/false` flag. The ledger view (`GET /deals/:id/ledger`) includes a running `stockBefore` / `stockAfter` per entry, computed from the full history before pagination so running totals are correct on every page.

---

## 7. Authentication and Authorization

### Authentication

- **Token:** `crypto.randomBytes(32)` → 64-char hex string. Only the SHA-256 hash is stored in `sessions.token_hash`. The raw token is set as an `HttpOnly; Secure; SameSite=Lax` cookie named `session`.
- **Sessions expire** after `SESSION_TTL_HOURS` (default 8 h). Expired sessions are deleted on first use.
- **Logout** deletes the session row immediately and clears the cookie.
- **CSRF:** the `checkOrigin` middleware validates the `Origin` header against `APP_ORIGIN` on all state-changing requests (POST, PATCH, DELETE). This is enough because the frontend and API share one origin through the proxy; a cross-origin form cannot match.
- **Login rate limit:** 5 attempts per 15 min per IP (`express-rate-limit` backed by Redis).
- **Deactivation:** updating `user.isActive = false` deletes all existing sessions for that user immediately in the same transaction.
- **Seed credentials:** `admin@dealdrop.com` / `manager@dealdrop.com` / `customer@dealdrop.com` — all `password123`.

### Authorization

Policy logic lives in three files, not scattered across controllers:

| File | Guards |
|---|---|
| `policies/user.policy.ts` | `requireAdmin` (non-ADMIN → 403); `requireNotSelf` (admin cannot edit their own account) |
| `policies/deal.policy.ts` | `requireDealManager` (ADMIN or DEAL_MANAGER only); `requireDealOwnership(allowedStatuses?)` (ADMIN: any deal; DEAL_MANAGER: own deals only; optional state check); `isValidStateTransition(from, to)` state machine |
| `modules/reservations/reservations.policy.ts` | `requireCustomer` (only CUSTOMER can reserve); `requireReservationOwnership()` (ADMIN: any; DEAL_MANAGER: reservations on own deals; CUSTOMER: own only — wrong ID → 404, not 403) |
| `modules/payments/payments.policy.ts` | `requireReservationOwner()` (CUSTOMER only, must own the reservation) |

**403 vs 404:** accessing another user's reservation returns 404 to avoid confirming existence. Accessing a resource you own but in a forbidden state (wrong role, wrong deal) returns 403.

---

## 8. API

| Method and path | Access |
|---|---|
| `GET /health` | Public |
| `GET /time` | Public |
| `GET /openapi.json`, `GET /docs` | Public |
| `POST /auth/register` | Public |
| `POST /auth/login` | Public (rate-limited: 5 / 15 min) |
| `POST /auth/logout` | Signed in |
| `GET /auth/me` | Signed in |
| `GET /users` | ADMIN |
| `GET /users/:id` | ADMIN |
| `POST /users` | ADMIN |
| `PATCH /users/:id` | ADMIN (not self) |
| `GET /deals` | Signed in (DRAFT hidden from customers) |
| `GET /deals/:id` | Signed in |
| `POST /deals` | ADMIN, DEAL_MANAGER |
| `PATCH /deals/:id` | ADMIN or owner (DRAFT only) |
| `POST /deals/:id/schedule` | ADMIN or owner (DRAFT only) |
| `POST /deals/:id/unschedule` | ADMIN or owner (SCHEDULED only) |
| `POST /deals/:id/end` | ADMIN or owner (LIVE / SOLD_OUT) |
| `DELETE /deals/:id` | ADMIN or owner (DRAFT only) |
| `POST /deals/:id/adjust-stock` | ADMIN |
| `GET /deals/:id/ledger` | ADMIN or owner |
| `GET /deals/:id/reconciliation` | ADMIN or owner |
| `GET /deals/:id/analytics` | ADMIN or owner |
| `POST /deals/:dealId/reservations` | CUSTOMER (requires `Idempotency-Key` header) |
| `GET /reservations` | Scoped by role |
| `GET /reservations/:id` | Scoped by role |
| `GET /reservations/:id/history` | Scoped by role |
| `POST /reservations/:id/cancel` | Owning CUSTOMER (HELD only) |
| `POST /reservations/:id/pay` | Owning CUSTOMER (requires `Idempotency-Key` header) |

**Mock payment service (port 4000):**

| Method and path | Description |
|---|---|
| `POST /charges` | Creates a charge; idempotent on `idempotencyKey` |
| `GET /charges/:idempotencyKey` | Returns current charge status |
| `GET /health` | Health check |

---

## 9. Worker Jobs

The worker process runs two BullMQ queues with concurrency 10.

| Job | Queue | Schedule | Description |
|---|---|---|---|
| `deal.go-live` | `deals` | Delayed — fires at `goLiveAt` | SCHEDULED → LIVE; idempotent |
| `deal.end` | `deals` | Delayed — fires at `endAt` | LIVE / SOLD_OUT → ENDED; idempotent |
| `reservation.expire` | `deals` | Repeating every 2 s | Finds HELD reservations past `expiresAt`; locks deal → reservation; sets EXPIRED; returns stock; writes EXPIRE ledger entry; transitions SOLD_OUT → LIVE if stock becomes available |
| `payment.check` | `deals` | Repeating every 2 s | Finds PENDING payments; polls `GET /charges/:key` on mock; applies result via same Transaction 2 logic as the pay endpoint; marks FAILED + `needs_review = true` after `PAYMENT_GRACE_MS` |

Concurrency > 1 on the deals worker ensures a slow `payment.check` HTTP call does not block the 2 s expiry scan.

**Worker crash safety:** the `expire` and `payment.check` jobs are repeating scans against the database — not one-shot jobs per reservation. A restarted worker catches up automatically. All jobs check the current status before acting, so running the same job twice is safe.

---

## 10. Frontend

React + React Router + TanStack Query + Vite.

### Routes

| Path | Role | Page |
|---|---|---|
| `/login` | Public | LoginPage |
| `/register` | Public | RegisterPage |
| `/` | Any signed-in | DealListPage (staff redirected to `/staff/deals`) |
| `/deals/:id` | Any signed-in | DealDetailPage (reserve button, hold countdown) |
| `/deals/:id/checkout` | CUSTOMER | CheckoutPage (card entry, pay, cancel) |
| `/reservations` | CUSTOMER | MyReservationsPage (status history) |
| `/staff/deals` | Staff | StaffDealsPage |
| `/staff/deals/new` | Staff | DealFormPage |
| `/staff/deals/:id` | Staff | StaffDealDetailPage (metrics, lifecycle controls) |
| `/staff/deals/:id/edit` | Staff | DealFormPage |
| `/staff/deals/:id/ledger` | Staff | DealLedgerPage |
| `/staff/deals/:id/analytics` | Staff | DealAnalyticsPage |
| `/staff/reservations` | Staff | StaffReservationsPage |
| `/staff/users` | ADMIN | UsersPage |

### Notable frontend details

- **`useServerTime`** — fetches `GET /time` and maintains a local clock offset so countdowns are based on server time, not browser time. Refreshes every 5 min; falls back to `Date` response header.
- **`useIdempotentAction`** — generates one UUID per intent; auto-rotates to a fresh key on 402 (card declined, hold still valid — retry is intentional).
- **`checkoutMachine.ts`** — a pure reducer state machine for the checkout flow (idle → submitting → success / declined / expired / error), tested independently of React.
- **Route guards** — `RequireAuth`, `RequireRole`, `PublicOnly` wrap routes; unauthenticated users are redirected to `/login`.

---

## 11. Payment Mock Service

A standalone Express process on port 4000 with an in-memory SQLite store. It has no dependency on the API or worker databases.

**Card routing:**

| Test card number | Outcome |
|---|---|
| `4242 4242 4242 4242` | APPROVED (after `MOCK_DELAY_MS`, default 500 ms) |
| `4000 0000 0000 0002` | DECLINED |
| `4000 0000 0000 0119` | Holds the HTTP connection for 15 s (API times out at 5 s → 202 PROCESSING); mock store resolves to APPROVED after 15 s |
| Anything else | INVALID_CARD |
| No card (`LOAD_TEST_MODE=true`) | Random: DECLINED at `MOCK_DECLINE_RATE` (default 10%), TIMEOUT at `MOCK_TIMEOUT_RATE` (default 5%), APPROVED otherwise |

The mock rejects requests older than `PAYMENT_GRACE_MS` to prevent stale retries from charging after the hold has expired.

The API stores only the last 4 digits of the card number. The full number is passed to the mock in the charge request body but is never logged by the API and never stored beyond the mock's routing decision.

---

## 12. Seed Data and Load Test

### Seed (`packages/db/prisma/seed/seed.ts`)

Idempotent (`upsert`). Creates:
- 1 user per role: `admin@dealdrop.com`, `manager@dealdrop.com`, `customer@dealdrop.com`
- 49 additional customers: `customer1@dealdrop.com` … `customer49@dealdrop.com`
- Password for all: `password123`
- 3 deals with fixed UUIDs:
  - **SCHEDULED** — Samsung QLED TV, 50 units, goes live in 24 h
  - **LIVE** — Sony WH-1000XM5 Headphones, 30 units
  - **SOLD_OUT** — Nike Air Max 2024, 10 units (10 HELD reservations + 10 ledger RESERVE entries)

### Load test (`scripts/load-test.ts`)

Simulates 1,000 virtual users hitting a 50-unit deal at go-live. Accepts `--api`, `--deal`, `--users`, `--stock`, `--concurrency` flags.

Flow:
1. Logs in as `manager@dealdrop.com`, creates a fresh deal, schedules it 3 s ahead, polls until LIVE.
2. Logs in up to 50 real customer accounts and cycles them across the virtual user count.
3. Fires N reservation requests at configurable concurrency; 10% double-submits (same idempotency key), 5% network retries (new key).
4. After all requests complete, reads final `availableStock` from the API.

Printed assertions:
- `availableStock >= 0` (no overselling)
- `units reserved <= initialStock`
- `successful reservations == units reserved`
- Error rate < 2%

Exits 0 when all pass, 1 when any fail. Run with `LOAD_TEST_MODE=true` on the mock for random payment outcomes.

---

## 13. Tests

| File | Type | What it proves |
|---|---|---|
| `reservations/__tests__/reservations.concurrency.test.ts` | Integration (real PostgreSQL) | 50 concurrent requests on a 10-unit deal → no overselling; 10 concurrent requests with limit 3 → no limit breach; mixed load, 20 users × 5 requests |
| `reservations/__tests__/reservations.idempotency.test.ts` | Unit (mocked DB) | Same key + same body replays 201 with no second INSERT; same key + different body → 422; different key → new reservation; in-flight key → 202 |
| `reservations/__tests__/reservations.security.test.ts` | Unit | Manager scoped to own deals; ADMIN unscoped; DEAL_MANAGER blocked on another's deal |
| `deals/__tests__/deals.ledger.test.ts` | Unit | Running stockBefore/stockAfter across all entry types; pagination stability; balanced reconciliation; unbalanced detection |
| `deals/__tests__/deals.metrics.test.ts` | Unit | Metrics returned for ADMIN and owning manager; omitted for customer and non-owning manager |
| `users/__tests__/users.security.test.ts` | Unit | `passwordHash` never in userSelect; `requireAdmin` blocks non-admin; last-admin protection; deactivation with session cleanup; case-insensitive email duplicate check |
| `web/src/__tests__/hooks/useIdempotentAction.test.ts` | Unit | Key lifecycle, 402 rotation |
| `web/src/__tests__/features/payments/checkoutMachine.test.ts` | Unit | All checkout state transitions |
| `web/src/__tests__/features/auth/guards.test.tsx` | Unit | RequireAuth, RequireRole, PublicOnly route guards |

---

## 14. Operations

- **`/health`** — pings PostgreSQL (`SELECT 1`) and Redis (`PING`); returns 503 if either is unavailable.
- **`/time`** — returns server UTC timestamp for frontend clock-offset computation.
- **Structured logs** — Morgan HTTP logging with request IDs; all services log to stdout for Docker log collection.
- **Environment variables** — all configuration via env vars; no secrets in code or repo. `.env.example` documents every variable.
- **OpenAPI** — full Swagger spec auto-generated from JSDoc comments on every route; available at `/docs` (interactive) and `/openapi.json` (importable).

---

## 15. Scope and Trade-offs

**Built (all Must items):**
- Authentication and authorization with the described policy layer
- Full deal lifecycle with automatic state transitions
- Reservation creation with FOR UPDATE locking, per-customer limit, hold expiry
- Payment flow with idempotency, timeout handling, and worker recovery
- Append-only stock ledger with reconciliation report
- Staff analytics per deal (conversion rate, expired-hold rate, payment failure rate, revenue, time to sell out)
- Customer UI: deal list, deal detail, checkout, my reservations with status history
- Staff UI: deal management, ledger, analytics, reservation list, user management
- Load test script with correctness assertions
- Full test suite for the core concurrency, idempotency, security, and ledger properties

**Not built:**
- **Waitlist** — the analytics endpoint returns `waitlistConversions: 0` as a placeholder; no queue, no notification
- **Real-time updates (SSE)** — built. `GET /events` streams deal stock/status and reservation status changes over Server-Sent Events backed by Redis pub/sub (`dd:deal:<id>`, `dd:reservation:<userId>` channels). The API, worker, and scan jobs publish after each state-changing commit; the web app subscribes per page (deal list/detail channels plus the user's reservation channel via a global bridge) and invalidates React Query caches on each event. Polling remains as a 30-second safety net while SSE is connected and falls back to the original fast intervals when it is not. Design and build order: `docs/sse-realtime.md`.
- **Stretch goals** — no virtual waiting room, no multi-instance nginx setup, no abuse detection

**Known limitations:**
- The `deal.end` worker job transitions the deal to ENDED but does not currently cancel open HELD reservations. Those holds expire naturally via the repeating expiry scan.
- The payment mock uses in-memory SQLite. A mock restart loses all charge records. Worker `payment.check` will then mark in-flight payments as FAILED after the grace period.
- Cycling 50 real accounts across 1,000 virtual users in the load test means each account generates up to 20 requests. Because `perCustomerLimit = 2` on the load test deal, most attempts past the first two per account are rejected with `LIMIT_REACHED` rather than `SOLD_OUT`. This is the expected behaviour given the seeded account count.
