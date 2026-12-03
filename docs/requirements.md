# DealDrop: Requirements

Source: DealDrop Intern Assignment Brief (Nov 27, 2026).

## 1. Goal
A flash-deal reservation platform for one company. Stock must never be oversold, and duplicate requests, expiry races and unreliable payments must not lose or duplicate stock or charges.

## 2. Stack
React, Node.js, Express, TypeScript, PostgreSQL, Redis with BullMQ (worker), Docker Compose.
Note: PostgreSQL replaces MongoDB from standard MERN. Confirmation from @Asif is pending.

## 3. Roles
| Action | Admin | Deal Manager | Customer |
|---|---|---|---|
| Manage users and roles | Yes | No | No |
| Create and schedule deals | Yes | Yes | No |
| Edit a deal | Any | Own, not once live | No |
| Reserve, pay, cancel | No | No | Own only |
| View reservations | All | On own deals | Own |
| View stock ledger and analytics | All | Own deals | No |

## 4. Must
### Authentication and authorization
- Customers self-register; Admin creates staff accounts.
- bcrypt password hashing; never log or store plain text.
- Secure cookie sessions or short-lived access plus refresh tokens; logout invalidates.
- Login rate limiting.
- Deactivated users lose access immediately, including open sessions.
- Every endpoint checks role, ownership and state in one policy layer.
- Consistent 403, or 404 where existence would leak.

### Deals
- Fields: title, description, image, original price, deal price, total stock, go-live time, end time, per-customer limit, hold duration.
- Lifecycle: Draft, Scheduled, Live, Sold out, Ended. Automatic and staff transitions; invalid ones rejected.
- No customer-affecting edits once Live.

### Reservations
- Reserve 1 or more units of a Live deal; limit counts active holds plus confirmed orders.
- Hold ends by payment, cancellation or expiry; the worker returns expired units.
- No negative stock and no limit breaches under concurrency.
- Idempotency keys on reserve and pay.
- Documented rule for payment arriving as the hold expires.

### Payment
- Separate mock service with its own store: `POST /charges`, `GET /charges/{idempotencyKey}`.
- Delay, decline rate and timeout rate set by environment variables.
- Test cards: `4242 4242 4242 4242` approved; `4000 0000 0000 0002` declined; `4000 0000 0000 0119` no response for 15 seconds; others invalid.
- Declined: hold stays, retry allowed until expiry.
- Timeout: payment pending, worker checks status; no double charge, no early release.
- Store only the last 4 card digits.

### Stock ledger
- Append-only record of reserve, release, expire, confirm and admin adjustment: who, what, when, why.
- Reconciliation report: current stock equals starting stock plus ledger entries.

### Customer UI
- Browse upcoming and live deals with countdowns.
- Reserve, hold countdown, pay, cancel.
- "My reservations" with status history.
- Clear sold out, limit reached, hold expired and payment failed messages.
- Staff screens are also required.

### Technical
- API, worker, payment mock and frontend as separate processes.
- `docker compose up` starts everything.
- Seed: one user per role, 50 customers, three deals (scheduled, live, sold out).
- Load script: at least 1,000 customers on a 50-unit deal, with double-submits and retries, printing a summary.
- OpenAPI spec for every endpoint.
- Tests: concurrency, idempotency, hold expiry, state machine, authorization.
- `/health`, structured logs, environment config, no committed secrets.

## 5. Should
- FIFO waitlist with a short exclusive window; in-app or Mailpit notification.
- Real-time stock, countdowns and offers (SSE or WebSockets).
- Staff analytics per deal with date filter.

## 6. Could
- Virtual waiting room.
- Two API instances behind nginx.
- Reserve rate limits and multi-account detection.
- Payment webhook from the mock service.

## 7. Deliverables
- Git repository with full, unsquashed history.
- Design document (plus an updated version if the design changes).
- README: setup, load script, architecture, trade-offs, next steps, limitations.
- AI usage note.

## 8. Proposed assumptions (to confirm)
- A Sold out deal returns to Live if units are released before its end time.
- A payment started before the hold expires keeps the units held until its result is known.

## 9. Open questions for @Asif
1. Is PostgreSQL acceptable with React, Node and TypeScript?
2. Are the two assumptions above correct?
3. If the payment service never gives a final answer, how long can units stay held?
4. If staff end a deal early, what happens to active holds and pending payments?
