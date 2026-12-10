# DealDrop: Project Context for AI Assistants

Read this whole file before writing code. If a request conflicts with it, say so and ask.

## 1. How to work
- Do one task at a time, in the order in section 13. Do not build ahead.
- Before coding, state the files you will change. After coding, state how to test it.
- Explain each decision briefly. The developer must be able to explain every line in a review.
- Never claim something works unless it was run.
- Do not add libraries, change the stack or change the schema without asking.
- Write tests with each feature. Use small commits with clear messages; never squash.
- Note AI help in `docs/ai-usage.md`.

## 2. Project
Flash-deal reservation platform for one company, built in 4 working days (brief by @Asif, Nov 27, 2026), then a 45-minute demo.
A customer reserves units of a limited deal, holds them for a limited time, and pays. Unpaid or cancelled units return to stock.
Priority: all **Must** items, tested, before any Should or Could item.

## 3. Rules that must never break
1. Stock never goes below zero.
2. No customer exceeds the per-deal limit (HELD + PAYMENT_PENDING + CONFIRMED).
3. A repeated request never creates a second reservation or charge.
4. Units are never released while a payment might still succeed.
5. Every stock change writes a ledger row in the same transaction.
6. Every permission is checked on the server.
7. Never store or log passwords or full card numbers.

## 4. Stack
TypeScript (strict), npm workspaces, React + Vite, Express, PostgreSQL, Prisma 7 with `@prisma/adapter-pg`, Redis, BullMQ, bcrypt, zod, pino, Vitest, Supertest, Docker Compose.
The brief names MERN, MEAN or .NET. PostgreSQL instead of MongoDB is pending approval.

## 5. Layout
```
apps/api/src/
  index.ts  env.ts
  modules/{auth,users,deals,reservations,payments,ledger}/  routes.ts controller.ts service.ts
  policies/      all role, ownership and state rules
  middleware/    session, origin, validation, idempotency header, rate limit, errors
apps/worker/src/jobs/
apps/payment-mock/src/
apps/web/src/
packages/db/     prisma/ (schema, migrations, seed), src/ (client, stock transactions)
packages/shared/ types, zod schemas, error codes, queue names
scripts/         load script
docs/
```
Layers: routes → controller (HTTP, validation) → policy → service (rules) → database.
Shared stock logic (release, expire, apply payment result) lives in `packages/db`, used by API and worker.

## 6. How the parts connect
| From | To | How | Local | In Docker |
|---|---|---|---|---|
| web | api | HTTP `/api/*` through Vite proxy, cookie | localhost:3000 | `api:3000` |
| api, worker | PostgreSQL | Prisma, `DATABASE_URL` | localhost:5432 | `postgres:5432` |
| api | Redis | login rate limit, `REDIS_URL` | localhost:6379 | `redis:6379` |
| worker | Redis | BullMQ repeating jobs | localhost:6379 | `redis:6379` |
| api, worker | payment-mock | HTTP, `PAYMENT_URL` | localhost:4000 | `payment-mock:4000` |

The web app never talks to the mock or database. The mock never uses `@dealdrop/db`.
The proxy strips `/api`, so API routes have no `/api` prefix.

Environment (validate at startup; put each in `.env.example` and compose):
`DATABASE_URL, REDIS_URL, PORT, APP_ORIGIN=http://localhost:5173, SESSION_TTL_HOURS=8, PAYMENT_URL, PAYMENT_TIMEOUT_MS=5000, PAYMENT_GRACE_MS=60000, LOAD_TEST_MODE=false, MOCK_DELAY_MS=500, MOCK_DECLINE_RATE=0.1, MOCK_TIMEOUT_RATE=0.05`

## 7. Data model
Source of truth: `packages/db/prisma/schema.prisma` plus the constraints in the first migration.
Tables: `users, sessions, deals, reservations, reservation_events, payments, stock_ledger, idempotency_keys`.
- Money is an integer in paisa. Timestamps are `timestamptz`.
- Database checks: stock ≥ 0, valid price, time and limits, quantity > 0, one PENDING payment per reservation, ledger append-only.
- Emails are stored lowercased.

## 8. Roles
| Action | Admin | Deal Manager | Customer |
|---|---|---|---|
| Manage users and roles | Yes | No | No |
| Create and schedule deals | Yes | Yes | No |
| Edit a deal | Any | Own, not once live | No |
| Reserve, pay, cancel | No | No | Own only |
| View reservations | All | On own deals | Own |
| Ledger and analytics | All | Own deals | No |

Another user's resource: 404. Forbidden role: 403. Invalid state: 409. Not logged in: 401. Bad input: 400. Rate limited: 429.

## 9. Features (Must)
**Auth:** customers self-register; Admin creates staff. bcrypt cost 12, reject passwords over 72 bytes. Random session token in an `HttpOnly; Secure; SameSite=Lax` cookie; store its SHA-256 hash. Logout deletes the session. Deactivation takes effect immediately. Rate-limit login. Check `Origin` on state-changing requests.

**Deals:** title, description, image, original price, deal price, total stock, go-live, end, per-customer limit, hold duration.
States: DRAFT ⇄ SCHEDULED → LIVE ⇄ SOLD_OUT; LIVE or SOLD_OUT → ENDED. All other moves are rejected.
Go-live, sold out and end happen automatically. No customer-affecting edits once LIVE. Changing initial stock before LIVE also sets available stock.

**Customer UI:** register, login, upcoming and live deals with countdowns, reserve, hold countdown, mock checkout showing amount and time left, pay, cancel, "My reservations" with status history. Clear messages for sold out, limit reached, hold expired, payment failed.

**Staff UI:** deal list, create, edit, schedule, end, reservations, ledger, reconciliation, user management (Admin).

**Ledger:** types RESERVE (−qty), RELEASE (+qty), EXPIRE (+qty), CONFIRM (0), ADMIN_ADJUSTMENT (±). Records who, what, when, why.
Reconciliation: `available_stock = initial_stock + SUM(delta)`.

## 10. Critical flows
Lock order everywhere: **deal row first (`SELECT ... FOR UPDATE`), then reservation.** Keep transactions short. Use `clock_timestamp()` for time checks after locking. Always use the transaction client.

**Idempotency** (`Idempotency-Key` header on reserve and pay): inside the transaction, `INSERT ... ON CONFLICT DO NOTHING` on (user_id, endpoint, key). If nothing is inserted, compare request hash: different → 422; same → return the stored response, or 202 if still in progress. The hash includes the route's resource ID and body, never the card number. Store business rejections by committing them, not throwing past the transaction.

**Reserve:** claim key → lock deal → check LIVE, before end, enough stock → check limit → decrement → insert reservation (HELD, `expires_at`), event, ledger → set SOLD_OUT if 0 → store response → commit.

**Release (cancel or expire):** lock deal → lock reservation → continue only if still HELD (expiry also needs time passed) → set status, event, ledger, return stock → SOLD_OUT becomes LIVE if before end; ENDED stays ENDED.

**Pay:** a payment accepted before `expires_at` wins.
1. Transaction: claim key, check owner, HELD and not expired; insert PENDING payment; set PAYMENT_PENDING.
2. Outside any transaction: `POST /charges` with timeout.
3. Transaction: apply only if payment is still PENDING; store response.

| Result | Action |
|---|---|
| APPROVED | CONFIRMED, ledger delta 0 |
| DECLINED / INVALID_CARD, hold valid | back to HELD, retry with a new key |
| DECLINED / INVALID_CARD, hold expired | EXPIRED, release stock |
| Timeout or network error | stay PAYMENT_PENDING; worker checks |

If the mock has no record after the grace period, mark FAILED and handle like a decline. If it never gives a final result, keep units held and set `needs_review`.

**Worker jobs** (repeating, scan PostgreSQL, safe to run twice): activate due deals; end due deals; expire due HELD reservations; check pending payments. Existing holds survive a deal ending.

## 11. API
| Method and path | Access |
|---|---|
| POST /auth/register, /auth/login | Public |
| POST /auth/logout; GET /auth/me | Signed in |
| GET, POST /users; PATCH /users/:id | Admin |
| GET /deals, /deals/:id | Signed in (drafts: staff with access) |
| POST /deals | Admin, Manager |
| PATCH /deals/:id; POST /deals/:id/schedule, /unschedule, /end | Admin or owner |
| POST /deals/:id/stock-adjustments | Admin |
| POST /deals/:id/reservations `{quantity}` | Customer |
| GET /reservations, /reservations/:id | Scoped by role |
| POST /reservations/:id/pay `{cardNumber}`, /cancel | Owning customer |
| GET /deals/:id/ledger, /reconciliation | Admin or owner |
| GET /health | Public |

Errors use one shape: `{ "error": { "code": "SOLD_OUT", "message": "..." } }`.
Codes include SOLD_OUT, LIMIT_REACHED, HOLD_EXPIRED, PAYMENT_FAILED, INVALID_STATE.
Every endpoint appears in an OpenAPI spec.

## 12. Payment mock
Own store (proposed: SQLite via `node:sqlite`, unique idempotency key, Docker volume).
- `POST /charges` `{idempotencyKey, reservationId, amount, cardNumber, requestedAt}`
- `GET /charges/:idempotencyKey` → PROCESSING, APPROVED, DECLINED, INVALID_CARD, or 404
- Same key returns the original result. Reject requests older than the grace period.

| Card | Result |
|---|---|
| 4242 4242 4242 4242 | Approved |
| 4000 0000 0000 0002 | Declined |
| 4000 0000 0000 0119 | No response for 15 seconds (assumption: then approved) |
| anything else | Invalid |

Delay, decline rate and timeout rate come from environment variables. Without a card (load test only, `LOAD_TEST_MODE=true`) the outcome is random. Never store or log the card number.

## 13. Build order
Done: repository, workspaces, Docker services, schema and migration, skeleton apps (confirm before relying on it).
1. Env validation, logging with request IDs, error handling, `/health`
2. Seed: one user per role, 50 customers
3. Auth, session middleware, rate limit
4. Policy layer, user management, auth tests
5. Deals, state machine, go-live and end jobs
6. Reserve, cancel, expiry, ledger, reconciliation, **concurrency tests**
7. Payment mock, pay flow, pending-payment job
8. Customer and staff UI
9. Seed three deals: scheduled, live, sold out (with matching reservations and ledger)
10. Load script, OpenAPI, README, final checks

## 14. Required tests
- Many parallel reserves on 50 units: no oversell
- Parallel requests by one customer: limit holds
- Same idempotency key in parallel: one reservation, one charge
- Expiry runs twice, or races cancel or pay: one outcome
- Every valid and invalid deal transition
- Wrong role, wrong owner, wrong state
- Each test card; timeout later resolved

Run database tests against real PostgreSQL.

## 15. Load script
At least 1,000 customers on one 50-unit deal at go-live, with double-submits and retries. Create test users and sessions directly in the database. Print successes, rejections by reason, final stock, limit breaches and reconciliation.

## 16. Deliverables
Git history; design document (updated, with what changed and why); README (setup, load script, architecture, authorization approach, trade-offs, next steps, limitations); AI usage note. `docker compose up` must start everything. Structured logs; no committed secrets.
Final deadline: Day 4, 6:00 PM.

## 17. Later (only after all Must items)
- Should: real-time updates (SSE), staff analytics with date filter, FIFO waitlist with exclusive window (needs a design change first).
- Could: waiting room, two API instances behind nginx, reserve rate limits and multi-account detection, payment webhook.

## 18. Assumptions awaiting confirmation
- PostgreSQL is acceptable.
- SOLD_OUT returns to LIVE when units are released before the end.
- Holds and pending payments survive a deal being ended, including by staff.
- No time limit on an unresolved payment; it is flagged for review.
