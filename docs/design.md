# DealDrop: Design Document

## 1. Stack
TypeScript, React (Vite), Express, PostgreSQL, Redis with BullMQ, Docker Compose.

- **PostgreSQL:** row locks, transactions and constraints enforce stock rules. Trade-off: requests for one deal are processed one at a time, so transactions must stay short.
- **Express over Next.js:** the system needs separate backend processes and has no server rendering or SEO requirement.
- **Data access:** node-postgres with SQL migrations, so locking is explicit.

## 2. Architecture
```mermaid
flowchart LR
  Web[React app] -->|HTTPS, session cookie| API[Express API]
  API --> DB[(PostgreSQL)]
  API --> Redis[(Redis)]
  API -->|charge| Mock[Payment mock]
  Redis --> Worker[BullMQ worker]
  Worker --> DB
  Worker -->|charge status| Mock
  Mock --> MockDB[(Mock store)]
```
PostgreSQL is the source of truth. Redis holds job scheduling and rate-limit counters.

## 3. Data model
| Table | Key columns and constraints |
|---|---|
| users | email (unique), password_hash (bcrypt, cost 12; passwords over 72 bytes rejected), role, is_active |
| sessions | token_hash (unique), user_id, expires_at |
| deals | owner_id, title, description, image_url, original_price, deal_price, initial_stock, available_stock (CHECK >= 0), per_customer_limit, hold_seconds, go_live_at, end_at, status |
| reservations | deal_id, user_id, quantity (CHECK > 0), status, expires_at |
| reservation_events | reservation_id, from_status, to_status, created_at |
| payments | reservation_id, charge_key (unique), amount, status, card_last4. One PENDING payment per reservation (partial unique index) |
| stock_ledger | deal_id, reservation_id, actor_id (null = system), type, quantity, delta, reason, created_at. Updates and deletes blocked |
| idempotency_keys | unique (user_id, endpoint, key), request_hash, response_status, response_body |

Reservation statuses: HELD, PAYMENT_PENDING, CONFIRMED, CANCELLED, EXPIRED.

## 4. Deal states
```mermaid
stateDiagram-v2
  [*] --> DRAFT
  DRAFT --> SCHEDULED: staff schedules
  SCHEDULED --> DRAFT: staff unschedules
  SCHEDULED --> LIVE: go-live time
  LIVE --> SOLD_OUT: stock reaches 0
  SOLD_OUT --> LIVE: units released
  LIVE --> ENDED: end time or staff
  SOLD_OUT --> ENDED: end time or staff
  ENDED --> [*]
```
All other transitions are rejected. After a deal ends, existing holds can be paid until they expire.

## 5. Concurrency and failure handling

### Overselling and limits
Every operation that changes stock or reservations runs in a transaction that **locks the deal row first** (`SELECT ... FOR UPDATE`), then the reservation. This fixed order avoids deadlocks between these paths.

Reserve:
1. Claim the idempotency key.
2. Lock the deal.
3. Check it is LIVE, before end time, and has enough stock.
4. Check the limit: the customer's quantity in HELD, PAYMENT_PENDING and CONFIRMED, plus the request.
5. Decrement stock, insert the reservation and ledger entry, set SOLD_OUT if stock is 0.
6. Save the response and commit.

Time checks use `clock_timestamp()` after the lock, because `now()` is fixed at transaction start.

### Duplicate requests
Reserve and pay require an `Idempotency-Key` header. A concurrent duplicate waits on the unique index, then receives the stored result. The same key with a different request returns 422. For reserve, business rejections are stored too. Full card numbers are never stored or hashed.

### Expiry versus payment
**Rule: a payment accepted before `expires_at` wins.**
- Pay requires status HELD and time before expiry, then sets PAYMENT_PENDING.
- The worker expires only HELD reservations. Cancel is allowed only in HELD.

### Unreliable payments
1. Transaction 1: record a PENDING payment and set PAYMENT_PENDING.
2. Call the mock outside any transaction, with a request timeout.
3. Transaction 2: apply the result only if the payment is still PENDING.

| Result | Action |
|---|---|
| Approved | CONFIRMED, ledger entry with delta 0 |
| Declined or invalid card, hold still valid | Back to HELD, retry allowed with a new key |
| Declined or invalid card, hold expired | EXPIRED, release stock |
| Timeout | Stay PAYMENT_PENDING; worker polls the mock |

If the API crashes mid-payment, the worker finds the old PENDING payment and checks it. If the mock has no record after a grace period longer than the request timeout, it is marked failed. A request delayed beyond that period is a known risk; the mock should reject charges older than the period.

### Worker crashes
Repeating jobs scan the database for due deals, expired holds and pending payments. A restarted worker catches up, and conditional status checks make reruns safe.

### Ledger and reconciliation
Reserve has delta -qty; release and expire +qty; confirm 0; admin adjustment plus or minus. For every deal: `available_stock = initial_stock + SUM(delta)`.

## 6. Authentication and authorization
- Server-side sessions with an `HttpOnly; Secure; SameSite=Lax; Path=/` cookie holding a random token. Only its hash is stored.
- Sessions expire after 8 hours. Logout deletes the session row and clears the cookie.
- The frontend and API share one origin through a proxy. State-changing requests also have their `Origin` header checked against CSRF.
- Each request checks `is_active`; deactivation also deletes the user's sessions.
- Login is rate-limited.
- One policy module checks role, ownership and state. Another user's resource returns 404; a forbidden role returns 403.

## 7. API
| Method and path | Access |
|---|---|
| POST /auth/register, /auth/login | Public |
| POST /auth/logout; GET /auth/me | Signed in |
| GET, POST /users; PATCH /users/:id | Admin |
| GET /deals, /deals/:id | Signed in (drafts: staff only) |
| POST /deals | Admin, Manager |
| PATCH /deals/:id; POST /deals/:id/schedule, /unschedule, /end | Admin, or owner |
| POST /deals/:id/stock-adjustments | Admin |
| POST /deals/:id/reservations | Customer |
| GET /reservations, /reservations/:id | Scoped by role |
| POST /reservations/:id/pay, /cancel | Owning customer |
| GET /deals/:id/ledger, /reconciliation | Admin, or owner |
| GET /health | Public |

Mock service: POST /charges, GET /charges/:idempotencyKey.

## 8. Scope
All Must items with tests come first. Then, in order: real-time updates (SSE), analytics, waitlist. Stretch goals are not planned.

## 9. Assumptions and open questions
- PostgreSQL in place of MongoDB needs approval.
- Sold out deals return to Live when units are released before the end time.
- Holds survive the end of a deal until they expire. Is this acceptable when staff end it early?
- If the mock never gives a final result, units stay held and are flagged for review. Is a time limit required?
