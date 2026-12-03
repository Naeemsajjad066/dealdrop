# DealDrop: Module Development Flow

**Starting point:** Docker, PostgreSQL (empty tables), Redis, basic API, worker, payment mock and web are set up.
Rules and details are in `AGENTS.md`. Finish each module (code, tests, commit) before the next.

```
0 Foundation → 1 Auth → 2 Users/Policy → 3 Deals → 4 Reservations + Ledger
→ 5 Payments → 6 Frontend → 7 Load script + Docs
```
Inside each backend module: **schema (zod) → service → policy → controller → routes → tests**.

## Module 0: Foundation (Day 1)
**Files:** `api/src/env.ts`, `app.ts`, `index.ts`, `middleware/{error,logger,validate}.ts`, `shared/src/errors.ts`
1. Validate environment variables
2. Split `app.ts` (Express app) from `index.ts` (listen), so tests can import the app
3. Request ID and structured logs, with passwords and card numbers excluded
4. `AppError` class and one error handler
5. Test setup with a separate test database
6. Seed one user per role and 50 customers

**Done:** `/health` works, a test runs, seed can run twice.

## Module 1: Auth (Day 1)
**Tables:** users, sessions
**Endpoints:** register, login, logout, me
1. Password hash and verify
2. Register (always CUSTOMER)
3. Login: check password and active flag, create session, set cookie
4. Session middleware: hash token, load session and user, check expiry and active
5. Logout: delete session, clear cookie
6. Redis login rate limit, `Origin` check

**Tests:** duplicate email, wrong password, logout invalidates, rate limit.

## Module 2: Users and policy (Day 1)
**Tables:** users, sessions
**Endpoints:** GET, POST /users; PATCH /users/:id
1. Policy functions: role, ownership, state
2. `requireAuth` and role guards
3. Admin creates staff, changes roles, deactivates (delete sessions)

**Tests:** wrong role 403; deactivated user's open session rejected.

## Module 3: Deals (Day 2 morning)
**Tables:** deals, stock_ledger
1. Create and edit, with validation
2. State machine as one table of allowed transitions
3. Schedule, unschedule, end
4. List and view (hide drafts from customers)
5. Worker jobs: activate and end due deals
6. Admin stock adjustment with ledger row

**Tests:** all valid and invalid transitions; wrong owner; edit while live; job run twice.

## Module 4: Reservations and ledger (Day 2, most important)
**Tables:** reservations, reservation_events, idempotency_keys, stock_ledger, deals
1. Idempotency helper in `packages/db`
2. Ledger and event writers (take the transaction client)
3. Reserve transaction
4. Release function shared by cancel and expiry
5. Expiry job in worker
6. My reservations, detail with history, staff view
7. Ledger and reconciliation endpoints

**Tests:** no oversell, limit under parallel requests, duplicate key, double expiry, cancel against expiry, someone else's reservation.
**Done:** concurrency tests pass repeatedly. Do not start payments before this.

## Module 5: Payments (Day 3 morning)
**Tables:** payments (plus the mock's own store)
1. Mock: store, `POST /charges`, `GET /charges/:key`, test cards, random outcomes
2. API client with timeout
3. Function that applies a payment result (shared by API and worker)
4. Pay endpoint: transaction, call, transaction
5. Worker job for pending payments

**Tests:** each card, double click, timeout then resolved, decline after expiry, mock down.

## Module 6: Frontend (Day 3 afternoon)
1. API client (`/api`, cookies, error codes, idempotency key)
2. Login, register, protected routes by role
3. Deals list and detail with countdowns
4. Reserve, hold countdown, checkout, cancel
5. My reservations with history
6. Staff: deals, reservations, ledger, reconciliation, users

**Done:** a full customer and staff journey works in the browser.

## Module 7: Proof and delivery (Day 4, by 6:00 PM)
1. Seed three deals (scheduled, live, sold out) with matching data
2. Load script with summary
3. OpenAPI spec
4. README, updated design document, AI usage note
5. Fresh clone test and demo rehearsal

## Checklist for every module
- [ ] Input validated
- [ ] Permission checked on the server
- [ ] Errors use the standard shape
- [ ] Tests pass
- [ ] You can explain the code
- [ ] Committed and pushed
