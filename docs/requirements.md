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

### 5.1 Waitlist

When a deal is sold out, customers can join a first-come first-served waitlist. When units are released (cancel, expiry, admin adjustment), the next person in line gets a short exclusive hold window (5 minutes by default, configurable via `WAITLIST_HOLD_SECONDS`). If they miss it the unit moves to the next person automatically.

**Data model:**

| Table | Key columns |
|---|---|
| `waitlist_entries` | `id`, `deal_id`, `user_id`, `position` (1-based, immutable), `status` (`WAITING \| OFFERED \| EXPIRED \| CONVERTED \| REMOVED`), `offered_at`, `offer_expires_at`, `created_at` |

**Unique constraint:** `(deal_id, user_id)` — one entry per customer per deal.

**Endpoints:**

| Method | Path | Roles | Description |
|---|---|---|---|
| `POST /deals/:id/waitlist` | CUSTOMER | Join waitlist (only when `SOLD_OUT`) |
| `DELETE /deals/:id/waitlist` | CUSTOMER | Leave waitlist |
| `GET /deals/:id/waitlist/position` | CUSTOMER | Returns `{ position, totalWaiting, offeredAt, offerExpiresAt, status }` |
| `GET /deals/:id/waitlist` | ADMIN, DEAL_MANAGER (own) | Full waitlist list |

**Worker job — `waitlist.offer`:** Triggered after every stock-return event (cancel, expire, admin adjustment that increases stock). Finds the next `WAITING` entry for the deal, sets status to `OFFERED`, records `offered_at` and `offer_expires_at = now + WAITLIST_HOLD_SECONDS`. Emits an in-app SSE notification or stores a pending notification row.

**Worker job — `waitlist.expire`:** Runs every 30 s. Finds `OFFERED` entries where `offer_expires_at <= now`, sets status to `EXPIRED`, and immediately triggers `waitlist.offer` for the next person.

**Reserve from waitlist:** Customer with status `OFFERED` can call `POST /deals/:dealId/reservations` normally. The reservation service checks if the customer has an active offer and allows the reserve even if the deal is `SOLD_OUT` (bypassing the sold-out check). After a successful reserve the waitlist entry moves to `CONVERTED`.

**Notification:** Store a `waitlist_notifications` row (`user_id`, `deal_id`, `type: OFFER`, `created_at`, `read_at`). Optionally send via Mailpit (SMTP). The SSE stream (section 5.2) delivers it in-app.

**Rules:**
- Customers cannot join while the deal is not `SOLD_OUT`.
- Staff and admins cannot join the waitlist.
- A customer already in `HELD`, `PAYMENT_PENDING` or `CONFIRMED` on the same deal cannot join (they already have units).
- Joining twice returns the existing entry (idempotent).
- When a deal ends all `WAITING` and `OFFERED` entries move to `REMOVED` by the `deal.end` worker.

---

### 5.2 Real-time Updates (SSE)

Push live stock levels, deal status changes, go-live events, and waitlist offer notifications to the browser using Server-Sent Events. Polling remains as a fallback for environments where SSE is blocked.

**Endpoint:** `GET /deals/:id/events` — returns `text/event-stream`.

| Event name | Payload | When |
|---|---|---|
| `deal.updated` | `{ deal: { id, status, availableStock, updatedAt } }` | Any deal field change |
| `deal.live` | `{ dealId, status: "LIVE" }` | Worker transitions SCHEDULED → LIVE |
| `deal.sold-out` | `{ dealId, status: "SOLD_OUT" }` | availableStock hits 0 |
| `deal.ended` | `{ dealId, status: "ENDED" }` | Deal ends |
| `waitlist.offered` | `{ dealId, position, offerExpiresAt }` | Customer's waitlist turn arrives |

**Auth:** The SSE connection requires a valid session cookie (same as all other endpoints). Missing session → `401` before the stream opens.

**Implementation:** Use Node.js `res.write()` with `Content-Type: text/event-stream`, `Cache-Control: no-cache`, `Connection: keep-alive`. The API publishes events to a Redis pub/sub channel (`deals:<dealId>`). Each SSE connection subscribes to that channel and forwards messages to the client. On disconnect the subscription is cleaned up.

**Keep-alive:** Send a comment line (`: ping`) every 25 s to prevent proxy timeouts.

**Reconnection:** Clients use the SSE `retry` field (default 3000 ms). The `Last-Event-ID` header is accepted but events are not replayed (best-effort delivery only).

**Frontend hook:** `useLiveDeal` and `useLiveDeals` are refactored to open an SSE connection when available and fall back to polling when not. The swap happens inside the hook — screens are unaffected.

---

### 5.3 Staff Analytics

Per-deal analytics with date range filter.

**Endpoint:** `GET /deals/:id/analytics?from=<ISO>&to=<ISO>`

Roles: `ADMIN` or owning `DEAL_MANAGER`.

**Response:**

```json
{
  "analytics": {
    "dealId": "uuid",
    "period": { "from": "...", "to": "..." },
    "totalReservations": 50,
    "confirmedReservations": 38,
    "cancelledReservations": 5,
    "expiredReservations": 7,
    "conversionRate": 0.76,
    "expiredHoldRate": 0.14,
    "paymentFailureRate": 0.08,
    "timeToSellOutSeconds": null,
    "averageHoldUsedSeconds": 312,
    "waitlistConversions": 4,
    "revenueConfirmed": 945100,
    "revenuePotential": 1245100
  }
}
```

**Computed from:**
- `reservations` table (count by status, within `created_at` range)
- `payments` table (failure count)
- `waitlist_entries` table (conversion count, only if waitlist is implemented)
- `StockLedger` (time between first `RESERVE` entry and deal going `SOLD_OUT`)

**Rules:**
- `from` defaults to deal `createdAt`; `to` defaults to now.
- Rates are expressed as fractions (0–1), not percentages.
- `timeToSellOutSeconds` is `null` if the deal has not sold out.
- `waitlistConversions` is `0` if the waitlist feature is not enabled.

---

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
