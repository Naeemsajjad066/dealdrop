# DealDrop: Development Flow

Based on the DealDrop Intern Assignment Brief. Four build days, then a demo on Day 5.

## 0. Analysis of the brief

### What earns marks
| Area | Weight | How to earn it |
|---|---|---|
| Architecture | 25% | Separate processes, clear data model, concurrency handled by design |
| Problem solving | 20% | Early questions, reasoned design document, clear race rules |
| Code quality | 20% | Layers, validation, error handling, one policy layer |
| Correctness and testing | 15% | Concurrency test that really proves the guarantees |
| Web and security | 10% | REST, status codes, auth, no secrets |
| Communication | 10% | README, honest trade-offs, demo |

### Rules that must never break
1. Stock never goes below zero.
2. No customer exceeds the per-deal limit (holds, pending payments and confirmed orders).
3. A repeated request never creates a second reservation or charge.
4. Units are never released while a payment might still succeed.
5. Every stock change has a ledger entry, and reconciliation balances.
6. Permissions are enforced on the server.

### Details that are easy to miss
- **Load script accounts:** the seed has 50 customers, but the script needs at least 1,000. It must create its own.
- **Load script login:** 1,000 logins would hit the rate limit and spend a long time in bcrypt. Have the script insert test users and sessions directly into the database.
- **Load script payments:** it relies on random outcomes, not card numbers. Add a load-test setting, off by default, where payment needs no card and the mock decides at random.
- **Timeout:** DealDrop's charge timeout must be shorter than the mock's 15 seconds (suggested: 5).
- **Sold-out seed deal:** create matching reservations and ledger entries, or reconciliation will fail.
- **Card data:** the full number goes to the mock only. Never store or log it.

## 1. Code layout and request flow
```
apps/api/src/
  modules/{auth,users,deals,reservations,payments,ledger}/
    routes.ts  controller.ts  service.ts
  policies/      all role, ownership and state rules
  middleware/    session, validation, idempotency key, rate limit, errors
apps/worker/src/jobs/
apps/payment-mock/src/
apps/web/src/
packages/db/     migrations, queries, stock transactions
packages/shared/ types, schemas, error codes
scripts/         seed, load
```
Request path: route, session, validation, controller, policy, service, database transaction.
State and ownership checks that can race must be repeated inside the transaction, after locking.

## Day 1: Design, setup, authentication

### Phase 1: Design (due 1:00 PM)
- [ ] Send questions to @Asif, PostgreSQL first
- [ ] Review `requirements.md` and `design.md`
- [ ] Check diagrams render and length is about 2 pages
- [ ] Submit

### Phase 2: Setup
- [ ] Git repo, `.gitignore`, npm workspaces, strict TypeScript, linting (see `setup-guide.md`)
- [ ] `docker-compose.yml`: web, api, worker, payment-mock, postgres, redis, with health checks
- [ ] `.env.example`; validate environment variables at startup
- [ ] `/health` (checks database and Redis), structured logs with request IDs
- [ ] Test runner against a real PostgreSQL

**Done:** `docker compose up` starts everything from a fresh clone.

### Phase 3: Database
- [ ] Migrations for all tables in the design
- [ ] Constraints, unique indexes, ledger update/delete block
- [ ] Seed: Admin, Deal Manager, Customer, 50 customers

### Phase 4: Authentication and authorization
- [ ] Register, login, logout, me
- [ ] bcrypt, session cookie, `Origin` check, login rate limit
- [ ] Admin: create staff, change role, deactivate and delete sessions
- [ ] Policy module

**Tests:** wrong password, rate limit, logout, deactivated open session, wrong role.

## Day 2: Deals, reservations, worker, ledger

### Phase 5: Deals
- [ ] Create, edit, schedule, unschedule, end
- [ ] Validate: deal price below original, end after go-live, positive stock, limit and hold time
- [ ] State machine in one place
- [ ] Block customer-affecting edits once live
- [ ] Worker: go-live and end jobs
- [ ] Ledger writer and admin stock adjustment

**Tests:** every valid and invalid transition; manager editing another's deal.

### Phase 6: Reservations (most important)
- [ ] Idempotency handling
- [ ] Reserve transaction: lock deal, check, limit, decrement, insert, ledger
- [ ] Cancel
- [ ] Expiry job
- [ ] SOLD_OUT and back to LIVE
- [ ] Status history and "my reservations" API
- [ ] Reconciliation report

**Tests:**
- Hundreds of parallel reserves on 50 units: exactly 50 held, stock 0
- One customer sending parallel requests: limit holds
- Same key sent in parallel: one reservation
- Expiry releases once, even if the job runs twice
- Cancel racing expiry: one release
- Another customer's reservation: 404

**Done:** run the concurrency test repeatedly with no failures. Do not move on before this.

## Day 3: Payments and UI

### Phase 7: Mock payment service
- [ ] Own store, unique idempotency key
- [ ] `POST /charges`, `GET /charges/{key}`
- [ ] Test cards; delay, decline and timeout settings
- [ ] Reject charges older than the grace period

### Phase 8: Pay flow
- [ ] Transaction 1, call mock, transaction 2
- [ ] Approved, declined, invalid, timeout
- [ ] Worker polls pending payments
- [ ] Store last 4 digits only

**Tests:** each card; double-click Pay; payment at expiry; decline after expiry; timeout later approved and later declined; mock unavailable.

### Phase 9: Frontend
| Customer | Staff |
|---|---|
| Register, login | Deal list, create, edit |
| Deals with countdown | Schedule, end |
| Reserve, hold countdown, cancel | Reservations view |
| Mock checkout | Ledger and reconciliation |
| My reservations and history | User management (Admin) |

- [ ] Clear messages: sold out, limit reached, hold expired, payment failed
- [ ] Loading and disabled button states
- [ ] Reuse the same idempotency key when retrying the same action
- [ ] Countdowns based on server time

## Day 4: Prove it and document it (submit by 6:00 PM)

### Phase 10: Load script
- [ ] 1,000+ customers, 50 units, simultaneous start at go-live
- [ ] Double-submits and retries
- [ ] Summary: successes, rejections by reason, final stock, limit breaches, reconciliation

### Phase 11: Should items, only if all Must items pass
1. Real-time updates (SSE)
2. Analytics
3. Waitlist (changes how released stock is handled, so update the design first)

### Phase 12: Submission
- [ ] OpenAPI spec for every endpoint, including the mock
- [ ] README: setup, load script, architecture, trade-offs, next steps, limitations
- [ ] Updated design document with what changed and why
- [ ] AI usage note
- [ ] Secrets check
- [ ] Fresh clone, `docker compose up`, seed, tests, load script

**Suggested cut-off:** stop adding features by 2:00 PM.

## Day 5: Demo
Rehearse:
1. Log in as each role; try another customer's reservation.
2. Create and schedule a deal; watch it go live.
3. Run the load script.
4. Show reconciliation.
5. Let a hold expire (use a short hold time).
6. Show decline and timeout.
7. Send the same reserve twice.

Prepare answers:
- **Worker crashes:** state is in PostgreSQL; jobs catch up. Expiry pauses meanwhile.
- **Two API servers:** locks, sessions and idempotency keys are in PostgreSQL, rate limits in Redis.
- **New requirement:** name the tables, policy, state transitions and tests affected.
- **Why lock the deal row:** correctness and simplicity, at the cost of throughput on one deal.

## If you fall behind
Cut in this order: stretch goals, waitlist, analytics, real-time updates, UI polish. Keep concurrency, payments, authorization, tests and README.

## Daily routine
Commit after each working piece, run tests before pushing, and note AI usage and design changes the same day.
