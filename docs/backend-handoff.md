# DealDrop — Backend Handoff

> **Audience:** Frontend developer picking up this project.
> **Source of truth:** Every fact in this document was read directly from the source code, Prisma schema, seed file, Postman collections, and `.env.example`. Where something does not exist in code, the section says **NOT IMPLEMENTED**. Where I checked a file but could not confirm a detail, the section says **UNVERIFIED (file)**.

---

## 1. Project Overview

### Stack

| Layer | Technology | Version (package.json) |
|---|---|---|
| Runtime | Node.js | ≥ 22 (uses `node:sqlite` built-in) |
| Language | TypeScript | ^7.0.2 |
| Framework | Express | ^5.x (`@types/express ^5.0.6`) |
| Database | PostgreSQL 17 | docker-compose service `postgres` |
| ORM | Prisma | (from `@dealdrop/db` package) |
| Queue / Jobs | BullMQ + Redis 7 | docker-compose service `redis` |
| Session store | PostgreSQL (`sessions` table) | — |
| Logging | Winston + Morgan | — |
| Validation | Zod | — |
| Password hashing | bcrypt, 12 rounds | `BCRYPT_ROUNDS = 12` |
| Payment mock store | SQLite in-memory (`node:sqlite`) | — |

### Monorepo Structure (top 2 levels)

```
dealdrop/
├── apps/
│   ├── api/          HTTP API (Express). Entry: src/index.ts. Port 3000.
│   ├── worker/       BullMQ worker — expiry, go-live, end-deal, payment-check jobs.
│   ├── payment-mock/ Standalone mock payment service (Express). Port 4000.
│   └── web/          React frontend (Vite). Port 5173.
├── packages/
│   ├── db/           Prisma schema, migrations, seed. Shared Prisma client.
│   └── shared/       Error codes, job names, constants (BCRYPT_ROUNDS, RATE_LIMIT, etc.)
├── docs/             Assignment brief, design docs, Postman collections, this file.
├── docker-compose.yml
├── package.json      Workspace root (npm workspaces, dev scripts)
└── .env.example
```

**`apps/api/src` layout:**

```
src/
├── app.ts            Express app: global middleware + route mounting
├── env.ts            Zod-validated env config
├── index.ts          Server startup, SIGTERM handler
├── lib/
│   ├── queue.ts      BullMQ Queue factory (deals queue)
│   └── redis.ts      ioredis client singleton
├── middleware/
│   ├── error.ts      Global error handler + 404 handler
│   ├── logger.ts     Winston + Morgan + requestId middleware
│   ├── origin.ts     CSRF/Origin check middleware
│   ├── rateLimit.ts  Redis sliding-window rate limiter + loginRateLimit
│   ├── session.ts    Session loader, requireAuth, requireRole
│   └── validate.ts   Zod request validator middleware
├── modules/
│   ├── auth/         register, login, logout, me
│   ├── deals/        CRUD + schedule/unschedule/end/delete + stock adjust + ledger + reconciliation
│   ├── reservations/ create + list + get + cancel
│   ├── payments/     pay
│   └── users/        list + get + create + update (admin only)
└── policies/
    ├── deal.policy.ts   requireDealManager, requireDealOwnership, state machine constants
    └── user.policy.ts   requireAdmin, requireNotSelf
```

### Services and Ports

| docker-compose service | Purpose | Internal port | Exposed port |
|---|---|---|---|
| `postgres` | PostgreSQL 17 | 5432 | 5432 |
| `redis` | Redis 7 (BullMQ) | 6379 | 6379 |
| `migrate` | Runs `prisma migrate deploy` once at startup | — | — |
| `api` | Express API | 3000 | 3000 |
| `worker` | BullMQ worker (all jobs) | — | — |
| `payment-mock` | Mock payment service | 4000 | 4000 |
| `web` | React/Vite frontend | 5173 | 5173 |

### How to Start Everything

```bash
# 1. Copy and fill in secrets
cp .env.example .env

# 2. Build image and start all services
docker compose up --build

# 3. Seed the database (run once after migrate completes)
npm run seed
```

**Dev mode (without Docker):**

```bash
npm run dev:api          # tsx watch on API
npm run dev:worker       # tsx watch on worker
npm run dev:payment-mock # tsx watch on payment-mock
npm run type-check       # tsc --noEmit across workspace
```

### Tests and Load Script

**Automated tests:** NOT IMPLEMENTED. No `*.test.ts` or `*.spec.ts` files exist in the project (outside `node_modules`). `vitest ^5.1.2` and `supertest ^7.3.2` are present in devDependencies but unused.

**Load script:** NOT IMPLEMENTED. No load script exists under `scripts/` or anywhere else in the repo.

---

## 2. Complete Endpoint Inventory

**Base URL:** `http://localhost:3000`

**Authentication:** All endpoints except `/health` require a valid `session` cookie. The cookie is set by `POST /auth/login`.

**Origin header:** All state-changing endpoints (`POST`, `PATCH`, `DELETE`) require an `Origin` header matching `APP_ORIGIN` (default `http://localhost:5173`). Missing or mismatched `Origin` returns `403 FORBIDDEN`.

**Idempotency-Key header:** Required on `POST /deals/:dealId/reservations` and `POST /reservations/:id/pay`. Missing key returns `400 VALIDATION_ERROR`.

---

### Auth

#### `POST /auth/register`

| Field | Value |
|---|---|
| Auth required | No |
| Roles | Public |
| Origin header | Required |
| Idempotency-Key | Not required |

**Request body:**

```json
{
  "email": "user@example.com",   // string, valid email, lowercased — required
  "password": "secret123",       // string, min 8, max 72 chars — required
  "name": "Jane Doe"             // string, min 1, max 100 chars — required
}
```

**Success `201`:**

```json
{
  "user": {
    "id": "uuid",
    "email": "user@example.com",
    "name": "Jane Doe",
    "role": "CUSTOMER",
    "isActive": true,
    "createdAt": "2026-12-06T10:00:00.000Z",
    "updatedAt": "2026-12-06T10:00:00.000Z"
  }
}
```

**Errors:**

| Status | Code | Condition |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Missing/invalid fields or password < 8 chars |
| 403 | `FORBIDDEN` | Missing or wrong `Origin` header |
| 409 | `CONFLICT` | Email already registered |

> Self-registration always creates a `CUSTOMER`. Staff are created by admin via `POST /users`.

---

#### `POST /auth/login`

| Field | Value |
|---|---|
| Auth required | No |
| Roles | Public |
| Origin header | Required |
| Rate limit | 5 requests per 15 minutes per IP (or user ID if logged in) |

**Request body:**

```json
{
  "email": "admin@dealdrop.com",
  "password": "password123"
}
```

**Success `200`** — sets `Set-Cookie: session=<token>; HttpOnly; SameSite=Lax; Max-Age=<SESSION_TTL_HOURS * 3600 * 1000>`:

```json
{
  "user": {
    "id": "uuid",
    "email": "admin@dealdrop.com",
    "name": "Admin User",
    "role": "ADMIN",
    "isActive": true,
    "createdAt": "2026-12-06T10:00:00.000Z",
    "updatedAt": "2026-12-06T10:00:00.000Z"
  }
}
```

**Errors:**

| Status | Code | Condition |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Missing/invalid email or empty password |
| 401 | `INVALID_CREDENTIALS` | Wrong email or password |
| 403 | `FORBIDDEN` | Missing or wrong `Origin` header, or account deactivated |
| 429 | `RATE_LIMITED` | Exceeded 5 attempts in 15 minutes |

---

#### `POST /auth/logout`

| Field | Value |
|---|---|
| Auth required | Yes |
| Roles | Any |
| Origin header | Required |

No request body. Deletes the `Session` row from the database, clears the cookie.

**Success `200`:**

```json
{ "message": "Logged out successfully" }
```

**Errors:**

| Status | Code | Condition |
|---|---|---|
| 401 | `UNAUTHORIZED` | No valid session cookie |
| 403 | `FORBIDDEN` | Missing or wrong `Origin` header |

---

#### `GET /auth/me`

| Field | Value |
|---|---|
| Auth required | Yes |
| Roles | Any |
| Origin header | Not required (GET) |

**Success `200`:**

```json
{
  "user": {
    "id": "uuid",
    "email": "customer@dealdrop.com",
    "name": "Customer User",
    "role": "CUSTOMER",
    "isActive": true,
    "createdAt": "2026-12-06T10:00:00.000Z",
    "updatedAt": "2026-12-06T10:00:00.000Z"
  }
}
```

**Errors:**

| Status | Code | Condition |
|---|---|---|
| 401 | `UNAUTHORIZED` | No valid session cookie |

---

### Users (Admin only)

All `/users` routes require `ADMIN` role. Non-admins get `403 FORBIDDEN`. An admin cannot modify their own account (`PATCH /users/:id` where `:id` is the requesting admin's own ID → `403 FORBIDDEN`).

#### `GET /users`

Lists all users. No query parameters. Origin header not required (GET).

**Success `200`:**

```json
{
  "users": [
    {
      "id": "uuid",
      "email": "admin@dealdrop.com",
      "name": "Admin User",
      "role": "ADMIN",
      "isActive": true,
      "createdAt": "2026-12-06T10:00:00.000Z",
      "updatedAt": "2026-12-06T10:00:00.000Z"
    }
  ]
}
```

**Errors:**

| Status | Code | Condition |
|---|---|---|
| 401 | `UNAUTHORIZED` | No session |
| 403 | `FORBIDDEN` | Not ADMIN |

---

#### `GET /users/:id`

`:id` must be a valid UUID, else `400 VALIDATION_ERROR`. Returns `404 NOT_FOUND` for unknown user.

**Success `200`:** Same shape as a single user object in `GET /users`.

---

#### `POST /users`

Admin creates a staff account. Origin header required.

**Request body:**

```json
{
  "email": "newstaff@dealdrop.com",   // string, valid email — required
  "password": "secret123",             // string, min 8, max 72 — required
  "name": "New Staff",                 // string, min 1, max 100 — required
  "role": "DEAL_MANAGER"               // enum: "ADMIN" | "DEAL_MANAGER" — required (no CUSTOMER)
}
```

**Success `201`:** Same user object shape.

**Errors:**

| Status | Code | Condition |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Invalid fields; `role` = `CUSTOMER` is rejected |
| 403 | `FORBIDDEN` | Not ADMIN or bad Origin |
| 409 | `CONFLICT` | Email already registered |

---

#### `PATCH /users/:id`

Update a user's `name`, `role`, or `isActive`. All fields optional but at least one required. Origin header required. Admin cannot update their own account.

**Request body (all optional, but at least one):**

```json
{
  "name": "Updated Name",           // string, min 1, max 100
  "role": "ADMIN",                  // enum: "ADMIN" | "DEAL_MANAGER" | "CUSTOMER"
  "isActive": false                 // boolean — setting false deletes all sessions immediately
}
```

**Success `200`:** Updated user object.

**Errors:**

| Status | Code | Condition |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Empty body or invalid fields |
| 403 | `FORBIDDEN` | Not ADMIN, bad Origin, or attempting to edit own account |
| 404 | `NOT_FOUND` | User not found |

> **Important:** Setting `isActive: false` runs a Prisma transaction that deletes all `Session` rows for that user before updating the user record. The deactivated user loses access on their next request, as `sessionMiddleware` re-checks `isActive` on every request and deletes the session if false.

---

### Health

#### `GET /health`

No auth required. Pings PostgreSQL (`SELECT 1`) and Redis (`PING`).

**Success `200`:**

```json
{ "status": "ok" }
```

**Degraded `503`:**

```json
{ "status": "unavailable" }
```

---

### Deals

#### `GET /deals`

| Field | Value |
|---|---|
| Auth required | Yes |
| Roles | Any authenticated |
| Origin header | Not required (GET) |
| Query params | `?status=DRAFT\|SCHEDULED\|LIVE\|SOLD_OUT\|ENDED` (optional) |

**Visibility by role:**
- `CUSTOMER`: Never sees `DRAFT` deals, even with explicit `?status=DRAFT` (returns empty array).
- `ADMIN` / `DEAL_MANAGER`: Sees all statuses.

**Success `200`:**

```json
{
  "deals": [
    {
      "id": "uuid",
      "ownerId": "uuid",
      "title": "Sony WH-1000XM5 Headphones",
      "description": "Industry-leading noise cancelling...",
      "imageUrl": "https://example.com/sony-headphones.jpg",
      "originalPrice": 39900,
      "dealPrice": 24900,
      "initialStock": 30,
      "availableStock": 30,
      "perCustomerLimit": 1,
      "holdSeconds": 600,
      "goLiveAt": "2026-12-06T09:00:00.000Z",
      "endAt": "2026-12-07T09:00:00.000Z",
      "status": "LIVE",
      "createdAt": "2026-12-06T08:00:00.000Z",
      "updatedAt": "2026-12-06T08:00:00.000Z",
      "owner": {
        "id": "uuid",
        "name": "Deal Manager",
        "email": "manager@dealdrop.com"
      }
    }
  ]
}
```

> **Money fields** (`originalPrice`, `dealPrice`, `unitPrice`, `amount`) are **integers in Pakistani Rupees (PKR)**. `39900` = Rs. 39,900. Display as-is; no division required.

**Errors:**

| Status | Code | Condition |
|---|---|---|
| 401 | `UNAUTHORIZED` | No session |
| 400 | `VALIDATION_ERROR` | `?status` has an invalid enum value |

---

#### `GET /deals/:id`

Same auth and visibility rules as `GET /deals`. `:id` must be a valid UUID.

**Success `200`:**

```json
{ "deal": { /* same deal object as above */ } }
```

**Errors:**

| Status | Code | Condition |
|---|---|---|
| 400 | `VALIDATION_ERROR` | `:id` is not a valid UUID |
| 401 | `UNAUTHORIZED` | No session |
| 404 | `NOT_FOUND` | Deal not found |

---

#### `POST /deals`

| Field | Value |
|---|---|
| Auth required | Yes |
| Roles | `ADMIN`, `DEAL_MANAGER` |
| Origin header | Required |
| Policy | `requireDealManager` (`deal.policy.ts`) |

**Request body:**

```json
{
  "title": "iPhone 15 Pro Flash Sale",   // string, min 1, max 200 — required
  "description": "Limited time offer.",  // string, min 1, max 2000 — required
  "imageUrl": "https://example.com/img.jpg", // string, valid URL — required
  "originalPrice": 199900,               // integer, positive (PKR) — required
  "dealPrice": 149900,                   // integer, positive (PKR) — required; must be < originalPrice
  "initialStock": 10,                    // integer, positive — required
  "perCustomerLimit": 2,                 // integer, positive — required
  "holdSeconds": 900                     // integer, positive (seconds) — required
}
```

Creates deal in `DRAFT` status. `availableStock` = `initialStock`. `goLiveAt` and `endAt` are `null` until scheduled.

**Success `201`:** Full deal object.

**Errors:**

| Status | Code | Condition |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Missing/invalid fields; `dealPrice >= originalPrice` |
| 401 | `UNAUTHORIZED` | No session |
| 403 | `FORBIDDEN` | Not DEAL_MANAGER or ADMIN; bad Origin |

---

#### `PATCH /deals/:id`

| Field | Value |
|---|---|
| Auth required | Yes |
| Roles | `ADMIN`, `DEAL_MANAGER` |
| Origin header | Required |
| Ownership | `requireDealOwnership(['DRAFT'])` — DEAL_MANAGER must own the deal; ADMIN can edit any |
| State check | Deal must be `DRAFT`; editing any other state → `400 INVALID_STATE` |

**Request body** (all optional, at least one required):

```json
{
  "title": "Updated Title",
  "description": "Updated description",
  "imageUrl": "https://example.com/new.jpg",
  "originalPrice": 199900,
  "dealPrice": 139900,
  "initialStock": 20,
  "perCustomerLimit": 3,
  "holdSeconds": 600
}
```

**Success `200`:** Updated deal object.

**Errors:**

| Status | Code | Condition |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Empty body; `dealPrice >= originalPrice` |
| 400 | `INVALID_STATE` | Deal is not `DRAFT` |
| 401 | `UNAUTHORIZED` | No session |
| 403 | `FORBIDDEN` | Not DEAL_MANAGER/ADMIN; bad Origin; DEAL_MANAGER doesn't own deal |
| 404 | `NOT_FOUND` | Deal not found |

---

#### `POST /deals/:id/schedule`

| Field | Value |
|---|---|
| Auth required | Yes |
| Roles | `ADMIN`, `DEAL_MANAGER` |
| Origin header | Required |
| Ownership | `requireDealOwnership(['DRAFT'])` |
| Transition | `DRAFT → SCHEDULED` |

**Request body:**

```json
{
  "goLiveAt": "2027-01-01T18:00:00.000Z",  // ISO 8601 datetime, must be in the future — required
  "endAt":    "2027-01-01T22:00:00.000Z"   // ISO 8601 datetime, must be after goLiveAt — required
}
```

**Side effects:** Enqueues two BullMQ jobs on the `deals` queue:
- `deal.go-live` with `jobId: "deal.go-live.<dealId>"`, delayed until `goLiveAt`
- `deal.end` with `jobId: "deal.end.<dealId>"`, delayed until `endAt`

**Success `200`:** Updated deal object with `status: "SCHEDULED"`.

**Errors:**

| Status | Code | Condition |
|---|---|---|
| 400 | `VALIDATION_ERROR` | `goLiveAt` in the past; `endAt` before `goLiveAt` |
| 400 | `INVALID_STATE` | Deal is not `DRAFT` |
| 401 | `UNAUTHORIZED` | No session |
| 403 | `FORBIDDEN` | Authorization failure |
| 404 | `NOT_FOUND` | Deal not found |

---

#### `POST /deals/:id/unschedule`

| Field | Value |
|---|---|
| Auth required | Yes |
| Roles | `ADMIN`, `DEAL_MANAGER` |
| Origin header | Required |
| Ownership | `requireDealOwnership(['SCHEDULED'])` |
| Transition | `SCHEDULED → DRAFT` |

No request body. Clears `goLiveAt` and `endAt`. Removes the two BullMQ jobs.

**Success `200`:** Updated deal with `status: "DRAFT"`, `goLiveAt: null`, `endAt: null`.

**Errors:**

| Status | Code | Condition |
|---|---|---|
| 400 | `INVALID_STATE` | Deal is not `SCHEDULED` |
| 401 | `UNAUTHORIZED` | No session |
| 403 | `FORBIDDEN` | Authorization failure |
| 404 | `NOT_FOUND` | Deal not found |

---

#### `POST /deals/:id/end`

| Field | Value |
|---|---|
| Auth required | Yes |
| Roles | `ADMIN`, `DEAL_MANAGER` |
| Origin header | Required |
| Ownership | `requireDealOwnership(['LIVE', 'SOLD_OUT'])` |
| Transition | `LIVE → ENDED` or `SOLD_OUT → ENDED` |

No request body. Manual early end.

**Success `200`:** Updated deal with `status: "ENDED"`.

**Errors:**

| Status | Code | Condition |
|---|---|---|
| 400 | `INVALID_STATE` | Deal is not `LIVE` or `SOLD_OUT` |
| 401 | `UNAUTHORIZED` | No session |
| 403 | `FORBIDDEN` | Authorization failure |
| 404 | `NOT_FOUND` | Deal not found |

---

#### `DELETE /deals/:id`

| Field | Value |
|---|---|
| Auth required | Yes |
| Roles | `ADMIN`, `DEAL_MANAGER` |
| Origin header | Required |
| Ownership | `requireDealOwnership(['DRAFT'])` |

Permanently deletes a `DRAFT` deal. No body.

**Success `204`:** No content.

**Errors:**

| Status | Code | Condition |
|---|---|---|
| 400 | `INVALID_STATE` | Deal is not `DRAFT` |
| 401 | `UNAUTHORIZED` | No session |
| 403 | `FORBIDDEN` | Authorization failure |
| 404 | `NOT_FOUND` | Deal not found |

---

#### `POST /deals/:id/adjust-stock`

| Field | Value |
|---|---|
| Auth required | Yes |
| Roles | `ADMIN` only |
| Origin header | Required |
| Policy | `requireAdmin` (`user.policy.ts`) |

Manually adjusts `availableStock`. Writes a `ADMIN_ADJUSTMENT` ledger entry. Can flip status between `LIVE` and `SOLD_OUT` automatically.

**Request body:**

```json
{
  "delta": -5,                                    // integer, non-zero — required (negative = reduce)
  "reason": "Inventory correction — damaged"     // string, min 1, max 500 — required
}
```

**Success `200`:** Updated deal object (stock and potentially status changed).

**Errors:**

| Status | Code | Condition |
|---|---|---|
| 400 | `VALIDATION_ERROR` | `delta = 0` |
| 400 | `INSUFFICIENT_STOCK` | `availableStock + delta < 0` |
| 401 | `UNAUTHORIZED` | No session |
| 403 | `FORBIDDEN` | Not ADMIN or bad Origin |
| 404 | `NOT_FOUND` | Deal not found |

---

#### `GET /deals/:id/ledger`

| Field | Value |
|---|---|
| Auth required | Yes |
| Roles | `ADMIN` or the DEAL_MANAGER who owns this deal |
| Origin header | Not required (GET) |
| Policy | `requireDealOwnership()` — no status restriction |

**Success `200`:**

```json
{
  "ledger": [
    {
      "id": 1,
      "type": "RESERVE",
      "quantity": 1,
      "delta": -1,
      "reason": "Customer reserved units",
      "createdAt": "2026-12-06T10:00:00.000Z",
      "actor": { "id": "uuid", "name": "Customer 1", "email": "customer1@dealdrop.com" },
      "reservation": { "id": "uuid", "status": "HELD" }
    }
  ]
}
```

`actor` is `null` for system-initiated entries (worker expiry, worker payment-check). `reservation` is `null` for `ADMIN_ADJUSTMENT` entries.

**Errors:**

| Status | Code | Condition |
|---|---|---|
| 401 | `UNAUTHORIZED` | No session |
| 403 | `FORBIDDEN` | Customer, or DEAL_MANAGER who doesn't own this deal |
| 404 | `NOT_FOUND` | Deal not found |

---

#### `GET /deals/:id/reconciliation`

| Field | Value |
|---|---|
| Auth required | Yes |
| Roles | `ADMIN` or owning `DEAL_MANAGER` |
| Origin header | Not required (GET) |
| Policy | `requireDealOwnership()` |

**Success `200`:**

```json
{
  "report": {
    "dealId": "uuid",
    "title": "Sony WH-1000XM5 Headphones",
    "status": "LIVE",
    "initialStock": 30,
    "availableStock": 25,
    "totalDelta": -5,
    "expectedStock": 25,
    "balanced": true,
    "breakdown": [
      { "type": "RESERVE", "count": 5, "totalDelta": -5 }
    ]
  }
}
```

`balanced: true` means `initialStock + totalDelta === availableStock`. Use this to verify correctness after a load test.

**Errors:** Same as `/ledger`.

---

### Reservations

#### `POST /deals/:dealId/reservations`

| Field | Value |
|---|---|
| Auth required | Yes |
| Roles | `CUSTOMER` only |
| Origin header | Required |
| Idempotency-Key | Required (header) |
| Policy | `requireCustomer` (`reservations.policy.ts`) |
| State check | Deal must be `LIVE` and within `endAt` |

**Request body:**

```json
{
  "quantity": 1   // integer, positive — required; subject to per-customer limit and available stock
}
```

**Per-customer limit check:** Counts existing `HELD + PAYMENT_PENDING + CONFIRMED` reservations for this user on this deal. If `existing + quantity > perCustomerLimit` → `400 LIMIT_REACHED`.

**Success `201`:**

```json
{
  "reservation": {
    "id": "uuid",
    "dealId": "uuid",
    "userId": "uuid",
    "quantity": 1,
    "unitPrice": 24900,
    "status": "HELD",
    "expiresAt": "2026-12-06T10:10:00.000Z",
    "createdAt": "2026-12-06T10:00:00.000Z",
    "updatedAt": "2026-12-06T10:00:00.000Z",
    "deal": {
      "id": "uuid",
      "title": "Sony WH-1000XM5 Headphones",
      "imageUrl": "https://example.com/sony-headphones.jpg",
      "dealPrice": 24900,
      "status": "LIVE"
    },
    "user": { "id": "uuid", "name": "Customer User", "email": "customer@dealdrop.com" }
  }
}
```

**Idempotency replay (same key + same body):** Returns the stored response with the original status code (201). Same reservation ID — no duplicate created.

**Errors:**

| Status | Code | Condition |
|---|---|---|
| 400 | `VALIDATION_ERROR` | `quantity` ≤ 0 or `dealId` not a UUID |
| 400 | `MISSING_IDEMPOTENCY_KEY` (`VALIDATION_ERROR`) | No `Idempotency-Key` header |
| 400 | `DEAL_NOT_LIVE` | Deal status is not `LIVE`, or `endAt` has passed |
| 400 | `SOLD_OUT` | Deal `availableStock` = 0 at time of check |
| 400 | `INSUFFICIENT_STOCK` | Less stock than requested |
| 400 | `LIMIT_REACHED` | Customer already at or over `perCustomerLimit` |
| 401 | `UNAUTHORIZED` | No session |
| 403 | `FORBIDDEN` | Not a CUSTOMER; bad Origin |
| 404 | `NOT_FOUND` | `dealId` does not exist |
| 422 | `DUPLICATE_REQUEST` | Same `Idempotency-Key` used with a different request body |

---

#### `GET /reservations`

| Field | Value |
|---|---|
| Auth required | Yes |
| Roles | Any; results scoped by role |
| Origin header | Not required (GET) |
| Query params | `?dealId=<uuid>` (optional); `?status=HELD\|PAYMENT_PENDING\|CONFIRMED\|CANCELLED\|EXPIRED` (optional) |

**Visibility:**
- `CUSTOMER`: own reservations only
- `DEAL_MANAGER`: reservations on deals they own
- `ADMIN`: all reservations

**Success `200`:**

```json
{
  "reservations": [
    {
      "id": "uuid",
      "dealId": "uuid",
      "userId": "uuid",
      "quantity": 1,
      "unitPrice": 24900,
      "status": "HELD",
      "expiresAt": "2026-12-06T10:10:00.000Z",
      "createdAt": "2026-12-06T10:00:00.000Z",
      "updatedAt": "2026-12-06T10:00:00.000Z",
      "deal": { "id": "uuid", "title": "...", "imageUrl": "...", "dealPrice": 24900, "status": "LIVE" },
      "user": { "id": "uuid", "name": "Customer User", "email": "customer@dealdrop.com" }
    }
  ]
}
```

**Errors:**

| Status | Code | Condition |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Invalid `?status` enum value or non-UUID `?dealId` |
| 401 | `UNAUTHORIZED` | No session |

---

#### `GET /reservations/:id`

| Field | Value |
|---|---|
| Auth required | Yes |
| Roles | Any; ownership enforced |
| Origin header | Not required (GET) |
| Policy | `requireReservationOwnership()` (`reservations.policy.ts`) |

**Ownership:** CUSTOMER sees own only (returns 404 for another's). DEAL_MANAGER sees reservations on their own deals. ADMIN sees all.

**Success `200`:**

```json
{ "reservation": { /* same shape as above */ } }
```

**Errors:**

| Status | Code | Condition |
|---|---|---|
| 400 | `VALIDATION_ERROR` | `:id` is not a valid UUID |
| 401 | `UNAUTHORIZED` | No session |
| 404 | `NOT_FOUND` | Reservation not found, or belongs to another user/deal |

---

#### `POST /reservations/:id/cancel`

| Field | Value |
|---|---|
| Auth required | Yes |
| Roles | `CUSTOMER` only (ownership enforced) |
| Origin header | Required |
| Policy | `requireReservationOwnership()` |
| State check | Reservation must be `HELD` |

No request body. Returns stock to deal. If deal was `SOLD_OUT` and stock returns > 0, transitions deal back to `LIVE`.

**Success `200`:**

```json
{ "reservation": { /* reservation with status: "CANCELLED" */ } }
```

**Errors:**

| Status | Code | Condition |
|---|---|---|
| 400 | `VALIDATION_ERROR` | `:id` not a UUID |
| 400 | `INVALID_STATE` | Reservation is not `HELD` (e.g. already `CANCELLED`, `CONFIRMED`, `EXPIRED`) |
| 401 | `UNAUTHORIZED` | No session |
| 403 | `FORBIDDEN` | Bad Origin |
| 404 | `NOT_FOUND` | Reservation not found or owned by another user |

---

### Payments

#### `POST /reservations/:id/pay`

| Field | Value |
|---|---|
| Auth required | Yes |
| Roles | `CUSTOMER` only, must own the reservation |
| Origin header | Required |
| Idempotency-Key | Required (header) |
| Policy | `requireReservationOwner()` (`payments.policy.ts`) |

**Request body:**

```json
{
  "cardNumber": "4242 4242 4242 4242"   // string, optional in LOAD_TEST_MODE; spaces stripped internally
}
```

> `cardNumber` is never stored. Only last 4 digits are written to the `payments` table's `card_last4` field.
> The idempotency request hash intentionally **excludes** `cardNumber` (hash covers only `reservationId`).

**Outcomes by card number:**

| Card | Outcome |
|---|---|
| `4242 4242 4242 4242` | APPROVED → `200` with CONFIRMED reservation |
| `4000 0000 0000 0002` | DECLINED → `402 PAYMENT_FAILED` (hold still valid) or `400 HOLD_EXPIRED` (hold expired) |
| `4000 0000 0000 0119` | Mock holds HTTP response 15s; API aborts at `PAYMENT_TIMEOUT_MS` (default 5s) → `202` |
| Any other value | INVALID_CARD → `402 INVALID_CARD` (hold valid) or `400 HOLD_EXPIRED` (expired) |

**Success `200` (APPROVED):**

```json
{
  "reservation": {
    "id": "uuid",
    "status": "CONFIRMED",
    "unitPrice": 24900,
    "quantity": 1,
    "deal": { "id": "uuid", "title": "...", "imageUrl": "...", "dealPrice": 24900, "status": "LIVE" },
    "user": { "id": "uuid", "name": "Customer User", "email": "customer@dealdrop.com" }
  }
}
```

**Accepted `202` (TIMEOUT — payment in progress):**

```json
{
  "message": "Payment in progress",
  "reservation": { /* reservation with status: "PAYMENT_PENDING" */ }
}
```

**Errors:**

| Status | Code | Condition |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Missing `Idempotency-Key` header or invalid `:id` UUID |
| 400 | `INVALID_STATE` | Reservation is not `HELD` or already `PAYMENT_PENDING`/`CONFIRMED` |
| 400 | `HOLD_EXPIRED` | Hold expired before or during payment processing |
| 401 | `UNAUTHORIZED` | No session |
| 402 | `PAYMENT_FAILED` | Card declined (hold still active, customer may retry) |
| 402 | `INVALID_CARD` | Unrecognized card number (hold still active, retry allowed) |
| 403 | `FORBIDDEN` | Not CUSTOMER; bad Origin |
| 404 | `NOT_FOUND` | Reservation not found or belongs to another user |
| 422 | `DUPLICATE_REQUEST` | Same `Idempotency-Key` used with different body |

> After a 402 decline, the customer **must** send a new `Idempotency-Key` to retry payment on the same reservation (the hold returns to `HELD` status). The old key is consumed.

---

### Endpoints NOT in Postman but present in code

| Endpoint | Status |
|---|---|
| `GET /deals/:id/ledger` | Implemented — not in Postman collections |
| `GET /deals/:id/reconciliation` | Implemented — not in Postman collections |
| `POST /deals/:id/adjust-stock` | In Postman deals collection |
| `POST /deals/:id/end` | In Postman deals collection |
| `DELETE /deals/:id` | In Postman deals collection |
| `POST /users`, `PATCH /users/:id` | Not in any Postman collection |

### Endpoints in the brief but NOT IMPLEMENTED

| Endpoint | Notes |
|---|---|
| `GET /reservations/:id/history` | **IMPLEMENTED** — returns `reservation_events` rows in chronological order |
| Waitlist join/leave/status | NOT IMPLEMENTED — see §16 for full spec |
| `GET /deals/:id/events` (SSE) | NOT IMPLEMENTED — see §17 for full spec |
| `GET /deals/:id/analytics` | NOT IMPLEMENTED — see §18 for full spec |
| Webhook receiver from payment mock | NOT IMPLEMENTED (brief says "Could") |
| `GET /deals/:id/reservations` (staff view by deal) | Use `GET /reservations?dealId=<id>` instead |

---

## 3. Data Models

### User

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | UUID | PK, default uuid() | |
| `name` | String | not null | |
| `email` | String | unique, not null | |
| `password_hash` | String | not null | Never returned in any response |
| `role` | `Role` enum | default `CUSTOMER` | `ADMIN \| DEAL_MANAGER \| CUSTOMER` |
| `is_active` | Boolean | default `true` | Deactivating deletes sessions in same transaction |
| `created_at` | Timestamptz(3) | default now() | |
| `updated_at` | Timestamptz(3) | auto-updated | |

**Enum `Role`:** `ADMIN`, `DEAL_MANAGER`, `CUSTOMER`

**Indexes:** unique on `email`.

---

### Session

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | UUID | PK | |
| `user_id` | UUID | FK → users.id | Indexed |
| `token_hash` | String | unique | SHA-256 of the raw cookie token |
| `expires_at` | Timestamptz(3) | | Checked on every request by `sessionMiddleware` |
| `created_at` | Timestamptz(3) | default now() | |

**Token generation:** `crypto.randomBytes(32)` → 64-character hex string stored in cookie. The hash (`SHA-256`) is stored in DB, never the raw token.

---

### Deal

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | UUID | PK | |
| `owner_id` | UUID | FK → users.id | Indexed |
| `title` | String | not null | max 200 chars |
| `description` | String | not null | max 2000 chars |
| `image_url` | String | not null | |
| `original_price` | Int | not null | PKR |
| `deal_price` | Int | not null | PKR; must be < `original_price` |
| `initial_stock` | Int | not null | Never changes after creation |
| `available_stock` | Int | not null | Decremented on reserve, incremented on cancel/expire |
| `per_customer_limit` | Int | not null | Max units per customer (HELD + PAYMENT_PENDING + CONFIRMED) |
| `hold_seconds` | Int | not null | Seconds before a HELD reservation expires |
| `go_live_at` | Timestamptz(3) | nullable | Null while in DRAFT |
| `end_at` | Timestamptz(3) | nullable | Null while in DRAFT |
| `status` | `DealStatus` enum | default `DRAFT` | |
| `created_at` | Timestamptz(3) | default now() | |
| `updated_at` | Timestamptz(3) | auto-updated | |

**Enum `DealStatus`:** `DRAFT`, `SCHEDULED`, `LIVE`, `SOLD_OUT`, `ENDED`

**Indexes:** `(status, go_live_at)`, `(status, end_at)`, `(owner_id)`

---

### Reservation

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | UUID | PK | |
| `deal_id` | UUID | FK → deals.id | |
| `user_id` | UUID | FK → users.id | |
| `quantity` | Int | not null | Units reserved |
| `unit_price` | Int | not null | `deal.dealPrice` at time of reservation (cents) |
| `status` | `ReservationStatus` enum | default `HELD` | |
| `expires_at` | Timestamptz(3) | not null | `created_at + hold_seconds` |
| `created_at` | Timestamptz(3) | default now() | |
| `updated_at` | Timestamptz(3) | auto-updated | |

**Enum `ReservationStatus`:** `HELD`, `PAYMENT_PENDING`, `CONFIRMED`, `CANCELLED`, `EXPIRED`

**Indexes:** `(deal_id, user_id, status)`, `(status, expires_at)` (used by expiry worker), `(user_id, created_at)`

---

### ReservationEvent (status history)

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | UUID | PK | |
| `reservation_id` | UUID | FK → reservations.id | Indexed |
| `actor_id` | UUID | nullable, FK → users.id | null for system/worker actions |
| `from_status` | `ReservationStatus?` | nullable | null on creation (HELD) |
| `to_status` | `ReservationStatus` | not null | |
| `created_at` | Timestamptz(3) | default now() | |

> No API endpoint exposes this table. It is written on every status change but only readable by querying the DB directly. See §13 Gap Analysis.

---

### Payment

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | UUID | PK | |
| `reservation_id` | UUID | FK → reservations.id | Indexed |
| `charge_key` | String | unique | = the idempotency key used on the pay call |
| `amount` | Int | not null | `quantity × unit_price` (cents) |
| `status` | `PaymentStatus` enum | default `PENDING` | |
| `card_last4` | Char(4) | nullable | Last 4 digits only |
| `needs_review` | Boolean | default false | Set true when worker marks payment `FAILED` |
| `created_at` | Timestamptz(3) | default now() | |
| `updated_at` | Timestamptz(3) | auto-updated | |

**Enum `PaymentStatus`:** `PENDING`, `APPROVED`, `DECLINED`, `INVALID_CARD`, `FAILED`

> `FAILED` is set by the worker when a charge is `PROCESSING` beyond `PAYMENT_GRACE_MS` or returns 404 from the mock. `needs_review` is flagged true in that case.

**Indexes:** `(reservation_id)`, `(status, created_at)` (used by payment-check worker)

---

### StockLedger

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | Int | PK, autoincrement | |
| `deal_id` | UUID | FK → deals.id | Indexed with `created_at` |
| `reservation_id` | UUID | nullable, FK → reservations.id | null for `ADMIN_ADJUSTMENT` |
| `actor_id` | UUID | nullable, FK → users.id | null for system/worker actions |
| `type` | `LedgerType` enum | not null | |
| `quantity` | Int | not null | Absolute quantity affected |
| `delta` | Int | not null | Signed change to `available_stock` (-N = reduce, +N = restore) |
| `reason` | String | not null | Human-readable |
| `created_at` | Timestamptz(3) | default now() | |

**Enum `LedgerType`:** `RESERVE` (−), `RELEASE` (+), `EXPIRE` (+), `CONFIRM` (0), `ADMIN_ADJUSTMENT` (±)

> `CONFIRM` entries always have `delta = 0` because stock was already decremented at reserve time.

---

### IdempotencyKey

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | UUID | PK | |
| `user_id` | UUID | FK → users.id | |
| `endpoint` | String | | e.g. `/deals/<dealId>/reservations` |
| `key` | String | | Client-supplied key string |
| `request_hash` | String | | SHA-256 of `{dealId, body}` or `{reservationId}` |
| `response_status` | Int | nullable | Stored after completion |
| `response_body` | JSON | nullable | Full response body stored for replay |
| `created_at` | Timestamptz(3) | default now() | |

**Unique constraint:** `(user_id, endpoint, key)` — keys are scoped per user and per endpoint.

**TTL:** No TTL is configured. Records accumulate indefinitely.

---

## 4. State Machines and Business Rules

### Deal Lifecycle

```
DRAFT ──schedule──► SCHEDULED ──(worker: goLiveAt)──► LIVE ──(stock=0)──► SOLD_OUT
  ▲                     │                               │                      │
  └──unschedule──────────┘                 (stock>0)◄───┘                      │
                                            (manual end or worker: endAt)       │
                                                    └──────────────────────────►ENDED
```

**State transition table** (from `deal.policy.ts` `DealStateTransitions`):

| From | Allowed → To |
|---|---|
| `DRAFT` | `SCHEDULED` |
| `SCHEDULED` | `DRAFT`, `LIVE` |
| `LIVE` | `SOLD_OUT`, `ENDED` |
| `SOLD_OUT` | `LIVE`, `ENDED` |
| `ENDED` | *(terminal, no transitions)* |

**Who/what triggers each transition:**

| Transition | Trigger |
|---|---|
| `DRAFT → SCHEDULED` | Staff: `POST /deals/:id/schedule` |
| `SCHEDULED → DRAFT` | Staff: `POST /deals/:id/unschedule` |
| `SCHEDULED → LIVE` | Worker: `deal.go-live` job fires at `goLiveAt` |
| `LIVE → SOLD_OUT` | Automatic: reservation service when `availableStock` reaches 0; or admin `adjust-stock` to 0 |
| `SOLD_OUT → LIVE` | Automatic: cancel/expire returns stock → `transitionBackToLiveIfNeeded()`; or admin `adjust-stock` > 0 |
| `LIVE → ENDED` | Staff: `POST /deals/:id/end`; or Worker: `deal.end` job fires at `endAt` |
| `SOLD_OUT → ENDED` | Staff: `POST /deals/:id/end`; or Worker: `deal.end` job fires at `endAt` |

**Invalid transition error:** `400 INVALID_STATE` with message `"Cannot [action] deal from <STATUS> state"`.

**Editable states:** Only `DRAFT`. Any `PATCH /deals/:id` on a non-DRAFT deal returns `400 INVALID_STATE "Cannot edit deal after it has been scheduled"`.

---

### Reservation Lifecycle

```
              ┌─────────────────────────────────────────────┐
              │                                             │
           HELD ──pay──► PAYMENT_PENDING ──(APPROVED)──► CONFIRMED
              │                │                             
              │                ├──(DECLINED, hold valid)──► HELD (retry)
              │                ├──(DECLINED, hold expired)──► EXPIRED  
              │                └──(TIMEOUT stay PENDING)──worker resolves
              │
              ├──cancel──► CANCELLED
              └──(worker expiry)──► EXPIRED
```

**Transitions:**

| From | To | Trigger |
|---|---|---|
| *(new)* | `HELD` | Customer: `POST /deals/:dealId/reservations` |
| `HELD` | `PAYMENT_PENDING` | Customer: `POST /reservations/:id/pay` (Step 1) |
| `HELD` | `CANCELLED` | Customer: `POST /reservations/:id/cancel` |
| `HELD` | `EXPIRED` | Worker: `reservation.expire` job every 30s |
| `PAYMENT_PENDING` | `CONFIRMED` | API (Step 3) or Worker: `payment.check` — APPROVED |
| `PAYMENT_PENDING` | `HELD` | API (Step 3) or Worker: `payment.check` — DECLINED, hold valid |
| `PAYMENT_PENDING` | `EXPIRED` | API (Step 3) or Worker: `payment.check` — DECLINED, hold expired |
| `CONFIRMED` | *(terminal)* | — |
| `CANCELLED` | *(terminal)* | — |
| `EXPIRED` | *(terminal)* | — |

**Per-customer limit rule:** When checking if a reservation can be created, the service counts all existing rows for `(userId, dealId)` where `status IN ('HELD', 'PAYMENT_PENDING', 'CONFIRMED')`. If `SUM(quantity) + requested_quantity > perCustomerLimit` → `400 LIMIT_REACHED`.

**What happens when payment arrives at exact hold expiry:**

Both the pay endpoint (Transaction 1) and the expiry worker use `SELECT clock_timestamp() as now` inside a Postgres transaction to get real-time (not transaction-start-time) timestamps. The rule is:

- If `reservation.expiresAt <= clock_timestamp()` at the moment the row is locked inside the transaction → the hold is considered expired and a `400 HOLD_EXPIRED` or `EXPIRED` transition is applied.
- If the expiry worker gets the lock first and marks the reservation `EXPIRED`, the pay endpoint's Transaction 1 will find `status = 'EXPIRED'` (not `HELD`) and return `400 INVALID_STATE`.
- If the pay endpoint gets the lock first and sets `PAYMENT_PENDING`, the expiry worker's re-check inside its transaction will find `status != 'HELD'` and skip it.

**One clear outcome is guaranteed** because the expiry check and the pay check both happen inside serialised row-level locks on the same reservation row.

---

### Deal Editable Fields by State

| Field | DRAFT | SCHEDULED | LIVE | SOLD_OUT | ENDED |
|---|---|---|---|---|---|
| `title` | ✓ | ✗ | ✗ | ✗ | ✗ |
| `description` | ✓ | ✗ | ✗ | ✗ | ✗ |
| `imageUrl` | ✓ | ✗ | ✗ | ✗ | ✗ |
| `originalPrice` | ✓ | ✗ | ✗ | ✗ | ✗ |
| `dealPrice` | ✓ | ✗ | ✗ | ✗ | ✗ |
| `initialStock` | ✓ | ✗ | ✗ | ✗ | ✗ |
| `perCustomerLimit` | ✓ | ✗ | ✗ | ✗ | ✗ |
| `holdSeconds` | ✓ | ✗ | ✗ | ✗ | ✗ |
| `availableStock` (admin adjust) | — | — | ✓ | ✓ | ✗ |

---

### Payment Decline and Timeout Flows

**Decline / Invalid card, hold still active:**
1. `Payment.status` → `DECLINED` or `INVALID_CARD`
2. `Reservation.status` → back to `HELD`
3. Event written: `PAYMENT_PENDING → HELD`
4. API returns `402 PAYMENT_FAILED` or `402 INVALID_CARD`
5. Customer must use a **new** `Idempotency-Key` to retry

**Decline / Invalid card, hold has expired during processing:**
1. `Payment.status` → `DECLINED` or `INVALID_CARD`
2. `Reservation.status` → `EXPIRED`
3. Stock returned to deal; deal transitions `SOLD_OUT → LIVE` if applicable
4. API returns `400 HOLD_EXPIRED`

**Timeout (card `4000 0000 0000 0119`):**
1. API aborts fetch after `PAYMENT_TIMEOUT_MS` (default 5 s)
2. `Payment` row already exists with `status: PENDING`; `Reservation` is `PAYMENT_PENDING`
3. API returns `202 { message: "Payment in progress" }`
4. Worker `payment.check` polls `GET /charges/:chargeKey` on the mock every **15 seconds**
5. Mock resolves the charge to `APPROVED` after 15 s internally
6. Worker applies the result (CONFIRMED, stock untouched), or if still `PROCESSING` beyond `PAYMENT_GRACE_MS` (default 60 s), marks `Payment.status = FAILED` and `needs_review = true`, then treats it as DECLINED

**Units are never released while a payment might still succeed:** A `PAYMENT_PENDING` reservation is excluded from the expiry worker scan (`status: 'HELD'` filter only). Stock is only returned when the reservation transitions to `EXPIRED` (after a failed payment with an expired hold).

---

## 5. Auth, Security, and Cross-Origin Details

### Session Mechanism

| Property | Value |
|---|---|
| Cookie name | `session` |
| Value | 64-char hex token (`randomBytes(32).toString('hex')`) |
| `HttpOnly` | Yes |
| `Secure` | Yes in `production`; No otherwise |
| `SameSite` | `Lax` |
| Expiry (MaxAge) | `SESSION_TTL_HOURS × 3600 × 1000` ms (default 8 hours) |
| Storage | Hashed (SHA-256) in `sessions` table in PostgreSQL |
| Refresh | NOT IMPLEMENTED — no sliding expiry or refresh endpoint |

**Logout:** Deletes the `Session` row from the database (`prisma.session.delete({ where: { tokenHash } })`). Clears the cookie with `res.clearCookie('session')`. The raw token is never stored, so there is nothing to revoke in memory — invalidation is entirely by DB row deletion.

**Deactivated user cut-off:** `sessionMiddleware` runs on every request. When it loads the session it calls `authService.getUserByToken()`, which checks `session.user.isActive`. If `false`, it deletes the session row and returns `null`, making the request anonymous. `requireAuth` will then reject it with `401`. Since deactivation itself deletes all sessions in the same transaction, the user is cut off immediately.

---

### CORS and Origin Check

There is **no `cors` package** installed. The `checkOrigin` middleware (`middleware/origin.ts`) performs a manual check:

- Safe methods (`GET`, `HEAD`): **no check** — Origin header is not required or inspected.
- Mutating methods (`POST`, `PATCH`, `DELETE`): the `Origin` header **must be present** and must exactly equal `APP_ORIGIN` (default `http://localhost:5173`). Missing Origin → `403 FORBIDDEN`. Wrong Origin → `403 FORBIDDEN`.

**Applied to:** All POST/PATCH/DELETE routes except `GET /auth/me` and `GET /health` which are GETs.

The browser's same-origin policy ensures `Origin` matches the frontend URL. This guards against CSRF from other origins.

---

### Rate Limiting

| Limit | Config | Key |
|---|---|---|
| Login | 5 requests per 15 minutes | `ratelimit:login:<userId or IP>` |

No other rate limits are configured in code.

**Rate limit response:**

```
HTTP/1.1 429 Too Many Requests
Content-Type: application/json

{
  "error": {
    "code": "RATE_LIMITED",
    "message": "Too many requests, please try again later"
  }
}
```

> No `Retry-After` header is added. UNVERIFIED — the `rateLimit` function in `rateLimit.ts` does not set this header.

---

### Standard Error Response Shape

Every error from the API follows this exact shape:

```json
{
  "error": {
    "code": "ERROR_CODE_STRING",
    "message": "Human-readable description"
  }
}
```

### Full Error Code List

| Code | HTTP Status | Meaning |
|---|---|---|
| `INVALID_CREDENTIALS` | 401 | Wrong email or password |
| `UNAUTHORIZED` | 401 | No valid session |
| `FORBIDDEN` | 403 | Insufficient role, bad Origin, or trying to edit own account |
| `SESSION_EXPIRED` | 401 | (Defined in ErrorCodes but not thrown explicitly; expired sessions are deleted silently) |
| `RATE_LIMITED` | 429 | Too many login attempts |
| `SOLD_OUT` | 400 | Deal is sold out |
| `DEAL_NOT_LIVE` | 400 | Deal is not currently live (DRAFT/SCHEDULED/ENDED) |
| `INVALID_STATE` | 400 | Illegal state transition or editing in wrong state |
| `LIMIT_REACHED` | 400 | Per-customer unit limit reached |
| `HOLD_EXPIRED` | 400 | Hold has expired |
| `INSUFFICIENT_STOCK` | 400 | Not enough available stock |
| `PAYMENT_FAILED` | 402 | Payment declined |
| `INVALID_CARD` | 402 | Unrecognized card number |
| `PAYMENT_TIMEOUT` | (defined, not thrown directly — results in 202) | Payment timed out |
| `NOT_FOUND` | 404 | Resource not found |
| `VALIDATION_ERROR` | 400 | Zod validation failure or missing required header |
| `DUPLICATE_REQUEST` | 422 | Same idempotency key reused with different body |
| `CONFLICT` | 409/202 | Email taken; or in-flight duplicate request |
| `INTERNAL_ERROR` | 500 | Unexpected server error |

---

## 6. Idempotency

### Which Endpoints Require `Idempotency-Key`

| Endpoint | Required |
|---|---|
| `POST /deals/:dealId/reservations` | Yes |
| `POST /reservations/:id/pay` | Yes |
| All others | No |

### Scoping

Keys are scoped by `(userId, endpoint, key)` via the `@@unique([userId, endpoint, key])` constraint on the `idempotency_keys` table.

- Two different users can use the same key string without conflict.
- The same user can reuse the same key string on a *different* endpoint without conflict.
- The key is scoped per endpoint string (e.g., `/deals/abc/reservations` and `/deals/xyz/reservations` are different endpoints).

### How Keys Are Stored

Stored in the `idempotency_keys` table in PostgreSQL. **No TTL is set** — records accumulate indefinitely. The `created_at` column exists but no cleanup job runs.

### Replay Behaviour

| Scenario | Response |
|---|---|
| Same key + same body, original completed | Stored `responseStatus` and `responseBody` returned directly — idempotent |
| Same key + same body, original still in-flight (Step 1 done, Step 2 not) | `202 CONFLICT "Request is still being processed"` |
| Same key + **different** body | `422 DUPLICATE_REQUEST` — key was used for a different request |
| Different key | Treated as a new request |

**Request hash:** For reservations: `SHA-256(JSON.stringify({ dealId, body }))`. For payments: `SHA-256(JSON.stringify({ reservationId }))` — card number is intentionally excluded from the hash so retrying with the same card on a new key doesn't collide.

---

## 7. Payments

### Mock Payment Service (`apps/payment-mock`)

**Endpoints:**

| Method | Path | Description |
|---|---|---|
| `GET` | `/health` | Health check → `{ status: "ok" }` |
| `POST` | `/charges` | Create a charge |
| `GET` | `/charges/:idempotencyKey` | Poll charge status |

**`POST /charges` request body:**

```json
{
  "idempotencyKey": "string",          // required
  "reservationId":  "uuid",            // required
  "amount":         24900,             // required, integer PKR
  "cardNumber":     "4242424242424242",// optional
  "requestedAt":    "2026-12-06T10:00:00.000Z" // required ISO 8601
}
```

If `requestedAt` is older than `PAYMENT_GRACE_MS` (default 60s), the mock rejects with `422 "Request too old"`.

**`POST /charges` response:** `{ "status": "APPROVED" | "DECLINED" | "INVALID_CARD" | "PROCESSING" }`

**`GET /charges/:idempotencyKey` response:** `{ "status": "..." }` or `404 { error: "Charge not found" }`

**Idempotency on mock:** Same `idempotencyKey` → returns original result, never creates a second charge.

**Mock store:** In-memory SQLite (`node:sqlite`, `:memory:`). **Data is lost on restart.** Worker polls will get 404 after a mock restart, which triggers the grace-period FAILED logic.

**Environment variables for mock:**

| Var | Default | Purpose |
|---|---|---|
| `PAYMENT_MOCK_PORT` | `4000` | Port the mock listens on |
| `MOCK_DELAY_MS` | `500` | Artificial delay before responding (ms) |
| `MOCK_DECLINE_RATE` | `0.1` | Fraction of requests randomly declined (load test mode) |
| `MOCK_TIMEOUT_RATE` | `0.05` | Fraction of requests that result in timeout (load test mode) |
| `PAYMENT_GRACE_MS` | `60000` | Max age of a `requestedAt` before the mock rejects it |
| `LOAD_TEST_MODE` | `false` | Disables card-number routing; uses random rates instead |

### Test Card Mapping

| Card number | Mock outcome | DealDrop outcome |
|---|---|---|
| `4242 4242 4242 4242` | `APPROVED` | Reservation → `CONFIRMED`, `200` |
| `4000 0000 0000 0002` | `DECLINED` | `402 PAYMENT_FAILED` or `400 HOLD_EXPIRED` |
| `4000 0000 0000 0119` | Holds HTTP response 15s (`PROCESSING`) | `202` immediately; worker resolves later |
| Any other string | `INVALID_CARD` | `402 INVALID_CARD` or `400 HOLD_EXPIRED` |
| Omitted (load test) | Random based on rates | As above |

### DealDrop Charge Timeout

`PAYMENT_TIMEOUT_MS` default: **5000 ms** (5 seconds). Configured in `env.ts`. The API uses `AbortController` to cut the fetch to the mock at this limit.

### Pending Payment Resolution

The `payment.check` worker job runs every **15 seconds**. It:

1. Fetches all `Payment` rows with `status = 'PENDING'` (up to 50 per run).
2. For each, calls `GET /charges/:chargeKey` on the mock.
3. If the mock returns `APPROVED`, `DECLINED`, or `INVALID_CARD` → applies the result.
4. If still `PROCESSING` and age < `PAYMENT_GRACE_MS` → waits for next run.
5. If still `PROCESSING` or 404 and age ≥ `PAYMENT_GRACE_MS` → marks payment `FAILED` with `needs_review: true`, then treats as `DECLINED`.

---

## 8. Worker and Real-time

### Worker Jobs

The worker process (`apps/worker`) runs two BullMQ workers: one on the `maintenance` queue and one on the `deals` queue.

| Job name | Queue | Schedule / Trigger | What it does |
|---|---|---|---|
| `heartbeat` | `maintenance` | Every 10 seconds (repeating) | Logs `[maintenance] ran heartbeat` — no DB changes |
| `deal.go-live` | `deals` | Delayed — fires at `goLiveAt` | `SCHEDULED → LIVE`: updates deal status |
| `deal.end` | `deals` | Delayed — fires at `endAt` | `LIVE/SOLD_OUT → ENDED`: updates deal status. **Does NOT cancel HELD reservations** (noted as TODO in `deal.end.ts`) |
| `reservation.expire` | `deals` | Every 30 seconds (repeating) | Finds `HELD` reservations with `expiresAt ≤ now`, marks each `EXPIRED`, returns stock, transitions `SOLD_OUT → LIVE` if applicable. Processes up to 100 per run |
| `payment.check` | `deals` | Every 15 seconds (repeating) | Finds `PENDING` payments, polls mock, applies results. Up to 50 per run |

**Job IDs for delayed jobs:** `"deal.go-live.<dealId>"` and `"deal.end.<dealId>"` — this ensures only one go-live job and one end job per deal exists in the queue at a time. Calling `unscheduleDeal` removes them by these IDs.

### Real-time Updates

**NOT IMPLEMENTED.** No SSE, WebSocket, or webhook endpoints exist. The frontend must poll `GET /deals/:id` and `GET /reservations` to see live stock changes and status updates.

### Server Time

No dedicated server-time endpoint exists. The standard HTTP `Date` response header is present on all responses (Express default). The frontend can read this header to synchronize countdown timers.

---

## 9. Ledger and Reconciliation

### Ledger Entry Structure

Each `StockLedger` row records one stock change:

| Field | Description |
|---|---|
| `id` | Auto-increment integer |
| `dealId` | Which deal |
| `reservationId` | Which reservation (null for `ADMIN_ADJUSTMENT`) |
| `actorId` | Who triggered it (null for worker/system) |
| `type` | `RESERVE \| RELEASE \| EXPIRE \| CONFIRM \| ADMIN_ADJUSTMENT` |
| `quantity` | Absolute units affected (always positive) |
| `delta` | Signed change to `availableStock` |
| `reason` | String description |
| `createdAt` | Timestamp |

### When Each Entry Type Is Written

| Type | Trigger | Delta |
|---|---|---|
| `RESERVE` | Customer creates reservation | `-quantity` |
| `RELEASE` | Customer cancels a HELD reservation | `+quantity` |
| `EXPIRE` | Worker expires a HELD reservation; or declined payment on expired hold | `+quantity` |
| `CONFIRM` | Payment approved | `0` (stock was already decremented at RESERVE) |
| `ADMIN_ADJUSTMENT` | Admin calls `POST /deals/:id/adjust-stock` | `+delta` or `-delta` |

### Ledger Endpoint

`GET /deals/:id/ledger` — see §2 for full details. Returns entries ordered `createdAt ASC`.

### Reconciliation Endpoint

`GET /deals/:id/reconciliation` — see §2 for full details.

**Proof formula:** `initialStock + SUM(delta over all ledger entries) === availableStock`

The `balanced` boolean field in the response is `true` when this holds. The `breakdown` array shows totals per entry type for auditing.

---

## 10. Seed Data

Run with: `npm run seed` (from workspace root, after DB is up).

Script: `packages/db/prisma/seed/seed.ts`

### Seeded Users

| Email | Password | Role | Name |
|---|---|---|---|
| `admin@dealdrop.com` | `password123` | `ADMIN` | Admin User |
| `manager@dealdrop.com` | `password123` | `DEAL_MANAGER` | Deal Manager |
| `customer@dealdrop.com` | `password123` | `CUSTOMER` | Customer User |
| `customer1@dealdrop.com` through `customer49@dealdrop.com` | `password123` | `CUSTOMER` | Customer 1–49 |

**Total customers:** 50 (1 named `customer@dealdrop.com` + 49 named `customer1`–`customer49`).

### Seeded Deals

| Fixed ID | Title | Status | Stock | perCustomerLimit | holdSeconds | goLiveAt | endAt |
|---|---|---|---|---|---|---|---|
| `00000000-0000-0000-0000-000000000001` | Samsung 65" QLED TV | `SCHEDULED` | 50/50 | 2 | 900 | now + 24h | now + 48h |
| `00000000-0000-0000-0000-000000000002` | Sony WH-1000XM5 Headphones | `LIVE` | 30/30 | 1 | 600 | now − 1h | now + 24h |
| `00000000-0000-0000-0000-000000000003` | Nike Air Max 2024 Limited Edition | `SOLD_OUT` | 0/10 | 1 | 300 | now − 2h | now + 22h |

> The SCHEDULED deal is **not** in the BullMQ queue when seeded — no go-live job is enqueued. It will stay SCHEDULED indefinitely unless manually scheduled via the API or the seed is changed. This is a known issue (see §13).

The sold-out deal has 10 `HELD` reservations (one per the first 10 of the 50 customers) with `expiresAt = now + 5 minutes`. These will be expired by the worker shortly after seeding.

---

## 11. Environment Variables

All sourced from `.env.example`. Values shown are safe examples; never commit real secrets.

| Variable | Default / Example | Purpose |
|---|---|---|
| `POSTGRES_USER` | `postgres` | PostgreSQL username |
| `POSTGRES_PASSWORD` | `change_me_locally` | PostgreSQL password — **change before use** |
| `POSTGRES_DB` | `dealdrop` | PostgreSQL database name |
| `DATABASE_URL` | `postgresql://postgres:change_me_locally@localhost:5432/dealdrop` | Prisma connection string |
| `REDIS_URL` | `redis://localhost:6379` | Redis connection string for BullMQ and rate limiter |
| `API_PORT` | `3000` | Port the API listens on |
| `APP_ORIGIN` | `http://localhost:5173` | Allowed Origin for CSRF check; must match the frontend URL exactly |
| `SESSION_TTL_HOURS` | `8` | Session cookie max-age in hours |
| `PAYMENT_URL` | `http://localhost:4000` | URL of the payment-mock service (use `http://payment-mock:4000` in Docker) |
| `PAYMENT_TIMEOUT_MS` | `5000` | ms before the API aborts a charge call and returns 202 |
| `PAYMENT_GRACE_MS` | `60000` | ms after which a PROCESSING/missing charge is marked FAILED by the worker |
| `PAYMENT_MOCK_PORT` | `4000` | Port the payment-mock listens on |
| `MOCK_DELAY_MS` | `500` | Artificial response delay on the mock |
| `MOCK_DECLINE_RATE` | `0.1` | Random decline fraction in LOAD_TEST_MODE |
| `MOCK_TIMEOUT_RATE` | `0.05` | Random timeout fraction in LOAD_TEST_MODE |
| `LOAD_TEST_MODE` | `false` | When `true`: disables card-number routing on mock; also skips `cardNumber` validation on the API pay endpoint |
| `NODE_ENV` | `development` | `development \| production \| test`. In `production`: cookie `Secure=true`, error messages are generic |

---

## 12. API Documentation

**Swagger UI:** `http://localhost:3000/docs`

**Raw OpenAPI JSON spec:** `http://localhost:3000/openapi.json`

Both are served by the running API. No separate build step is required — `swagger-jsdoc` generates the spec at startup from `@swagger` JSDoc blocks in every route file.

### Setup

| File | Role |
|---|---|
| `apps/api/src/lib/swagger.ts` | `swagger-jsdoc` options: OpenAPI 3.0.3 definition, all component schemas, reusable responses, parameters, and security schemes |
| `apps/api/src/app.ts` | Mounts `GET /openapi.json` and `GET /docs` (swagger-ui-express) |
| Each `*.routes.ts` file | Contains `@swagger` JSDoc block per endpoint |

### Exporting the spec

```bash
# Download the spec while the API is running
curl http://localhost:3000/openapi.json -o openapi.json
```

This file can be imported directly into Postman, Insomnia, or any OpenAPI-compatible tool.

### Coverage

Every endpoint is documented including all request bodies, query parameters, path parameters, required headers (`Origin`, `Idempotency-Key`), every success response with schema reference, and every error response with its `code` example.

### Authentication in the UI

The API uses an HttpOnly cookie (`session`). Browsers handle this automatically when you log in via `POST /auth/login` from the same origin. In Swagger UI's "Try it out" panel, the cookie will be sent automatically if the UI is served from the same host as the API (`localhost:3000/docs`). No manual token entry is needed.

### Postman collections (also available)

| File | Contents |
|---|---|
| `docs/dealdrop-deals.postman_collection.json` | Deals module — full happy path + error cases |
| `docs/dealdrop-reservations.postman_collection.json` | Reservations module — happy path, idempotency, role checks, error cases |
| `docs/dealdrop-full.postman_collection.json` | Combined collection |

---

## 13. Gap Analysis Against Assignment Brief

| Requirement | Tag | Status | Evidence |
|---|---|---|---|
| Roles: ADMIN, DEAL_MANAGER, CUSTOMER | Must | **Done** | `schema.prisma` enum Role; `user.policy.ts`, `deal.policy.ts`, `reservations.policy.ts` |
| Permission matrix enforced server-side | Must | **Done** | All routes guarded; policies in `src/policies/` |
| Admin can change user role | Must | **Done** | `PATCH /users/:id` with `role` field |
| Admin can deactivate user (immediate cut-off) | Must | **Done** | `PATCH /users/:id` `isActive: false`; sessions deleted in same transaction; `sessionMiddleware` re-checks `isActive` |
| Customers self-register | Must | **Done** | `POST /auth/register` |
| Staff accounts created by admin | Must | **Done** | `POST /users` |
| Deal CRUD | Must | **Done** | `POST/PATCH/DELETE /deals` and `GET /deals/:id` |
| Deal lifecycle (DRAFT→SCHEDULED→LIVE→SOLD_OUT→ENDED) | Must | **Done** | `deal.policy.ts` state machine; schedule/unschedule/end endpoints; worker jobs |
| Staff can end deal early | Must | **Done** | `POST /deals/:id/end` |
| Staff can cancel/unschedule a deal | Must | **Done** | `POST /deals/:id/unschedule` (SCHEDULED → DRAFT only) |
| Deal editable only in DRAFT | Must | **Done** | `canEditDeal()` in `deals.service.ts` |
| Reserve units (customer) | Must | **Done** | `POST /deals/:dealId/reservations` |
| Per-customer limit (HELD + PAYMENT_PENDING + CONFIRMED) | Must | **Done** | `reservations.service.ts` aggregate check |
| Hold expiry worker releases stock | Must | **Done** | `reservation.expire` job every 30s |
| Stock never goes below zero under concurrency | Must | **Done** | Prisma transactions with row-level locking; `available_stock` decremented inside transaction |
| Idempotency on reserve | Must | **Done** | `Idempotency-Key` header on `POST /deals/:dealId/reservations` |
| Idempotency on pay | Must | **Done** | `Idempotency-Key` header on `POST /reservations/:id/pay` |
| Mock payment service (4 cards + timeout + idempotency) | Must | **Done** | `apps/payment-mock/src/index.ts` |
| Payment: approve flow | Must | **Done** | Card `4242...` → CONFIRMED |
| Payment: decline flow | Must | **Done** | Card `4000...0002` → 402 |
| Payment: timeout flow (202 + worker resolves) | Must | **Done** | Card `4000...0119` → 202; `payment.check` worker |
| Payment: invalid card | Must | **Done** | Any other card → 402 |
| Units held during PAYMENT_PENDING (not released on timeout) | Must | **Done** | `payment.check` only releases on EXPIRED transition |
| Stock ledger (append-only, all event types) | Must | **Done** | `StockLedger` table; written in every reservation/cancel/expire/confirm/adjust transaction |
| Reconciliation report | Must | **Done** | `GET /deals/:id/reconciliation` |
| Health endpoint | Must | **Done** | `GET /health` checks PG + Redis |
| Structured logs | Must | **Done** | Winston JSON logs + Morgan HTTP logs |
| Configuration via env vars | Must | **Done** | `env.ts` Zod schema; `docker-compose.yml` passes all vars |
| No secrets committed | Must | **Done** | `.env` is in `.gitignore` per `.env.example` convention |
| `docker compose up` starts everything | Must | **Done** | `docker-compose.yml` with 7 services including migrate |
| Seed data: 1 user per role | Must | **Done** | `seed.ts` |
| Seed data: 50 customer accounts | Must | **Done** | `seed.ts` creates 50 customers |
| Seed data: 3 deals (scheduled, live, sold out) | Must | **Done** | `seed.ts` |
| Hold-expiry race: payment arrives at exact expiry | Must | **Done** | `clock_timestamp()` inside locked transaction; documented in §4 |
| Reservation status history | Must | **Done** | `GET /reservations/:id/history` implemented; `reservation_events` table exposed |
| Browse deals with countdown | Must | **Partial** | `GET /deals` returns `goLiveAt` and `endAt` timestamps but no server-clock endpoint exists |
| "My reservations" page data | Must | **Partial** | `GET /reservations` exists; status history not exposed |
| HELD reservations cancelled when deal ends | Must | **Partial** | `deal.end` worker transitions status but has a TODO comment — it does **not** cancel HELD reservations or release their stock |
| OpenAPI/Swagger spec | Must | **Done** | `GET /openapi.json` (raw spec) + `GET /docs` (Swagger UI) — `swagger-jsdoc` + `swagger-ui-express` wired in `app.ts`; `@swagger` blocks on every route |
| Load script (1000 customers, 50 units, summary) | Must | **Missing** | No load script exists in repo |
| Automated concurrency tests | Must | **Missing** | No test files exist |
| Idempotency tests | Must | **Missing** | Tests are only in Postman; no automated test suite |
| Authorization tests | Must | **Missing** | Same — Postman only |
| Hold expiry tests | Must | **Missing** | No automated tests |
| State machine tests | Must | **Missing** | No automated tests |
| Waitlist (join, offer, exclusive window, notify) | Should | **Missing** | NOT IMPLEMENTED — see §16 for full spec |
| Real-time updates (SSE/WebSocket) | Should | **Missing** | NOT IMPLEMENTED — see §17 for full spec |
| Staff analytics (time-to-sell-out, conversion, etc.) | Should | **Missing** | NOT IMPLEMENTED — see §18 for full spec |
| Payment webhook from mock to DealDrop | Could | **Missing** | NOT IMPLEMENTED (brief marks this Could) |
| Virtual waiting room | Could | **Missing** | NOT IMPLEMENTED |
| Two API instances (horizontal scale test) | Could | **Missing** | NOT IMPLEMENTED |

---

## 14. Sample Payloads

### User

```json
{
  "id": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
  "email": "customer@dealdrop.com",
  "name": "Customer User",
  "role": "CUSTOMER",
  "isActive": true,
  "createdAt": "2026-12-06T08:00:00.000Z",
  "updatedAt": "2026-12-06T08:00:00.000Z"
}
```

> `passwordHash` is never returned. `updatedAt` is always present.

---

### Deal — DRAFT

```json
{
  "id": "uuid",
  "ownerId": "uuid",
  "title": "iPhone 15 Pro Flash Sale",
  "description": "Limited time offer on the latest iPhone 15 Pro.",
  "imageUrl": "https://example.com/iphone15.jpg",
  "originalPrice": 199900,
  "dealPrice": 149900,
  "initialStock": 10,
  "availableStock": 10,
  "perCustomerLimit": 2,
  "holdSeconds": 900,
  "goLiveAt": null,
  "endAt": null,
  "status": "DRAFT",
  "createdAt": "2026-12-06T08:00:00.000Z",
  "updatedAt": "2026-12-06T08:00:00.000Z",
  "owner": {
    "id": "uuid",
    "name": "Deal Manager",
    "email": "manager@dealdrop.com"
  }
}
```

---

### Deal — LIVE

```json
{
  "id": "00000000-0000-0000-0000-000000000002",
  "ownerId": "uuid",
  "title": "Sony WH-1000XM5 Headphones",
  "description": "Industry-leading noise cancelling wireless headphones.",
  "imageUrl": "https://example.com/sony-headphones.jpg",
  "originalPrice": 39900,
  "dealPrice": 24900,
  "initialStock": 30,
  "availableStock": 25,
  "perCustomerLimit": 1,
  "holdSeconds": 600,
  "goLiveAt": "2026-12-06T09:00:00.000Z",
  "endAt": "2026-12-07T09:00:00.000Z",
  "status": "LIVE",
  "createdAt": "2026-12-06T08:00:00.000Z",
  "updatedAt": "2026-12-06T09:00:00.000Z",
  "owner": {
    "id": "uuid",
    "name": "Deal Manager",
    "email": "manager@dealdrop.com"
  }
}
```

---

### Reservation — HELD

```json
{
  "id": "res-uuid",
  "dealId": "00000000-0000-0000-0000-000000000002",
  "userId": "user-uuid",
  "quantity": 1,
  "unitPrice": 24900,
  "status": "HELD",
  "expiresAt": "2026-12-06T10:10:00.000Z",
  "createdAt": "2026-12-06T10:00:00.000Z",
  "updatedAt": "2026-12-06T10:00:00.000Z",
  "deal": {
    "id": "00000000-0000-0000-0000-000000000002",
    "title": "Sony WH-1000XM5 Headphones",
    "imageUrl": "https://example.com/sony-headphones.jpg",
    "dealPrice": 24900,
    "status": "LIVE"
  },
  "user": {
    "id": "user-uuid",
    "name": "Customer User",
    "email": "customer@dealdrop.com"
  }
}
```

---

### Reservation — CONFIRMED

```json
{
  "id": "res-uuid",
  "dealId": "uuid",
  "userId": "user-uuid",
  "quantity": 1,
  "unitPrice": 24900,
  "status": "CONFIRMED",
  "expiresAt": "2026-12-06T10:10:00.000Z",
  "createdAt": "2026-12-06T10:00:00.000Z",
  "updatedAt": "2026-12-06T10:05:00.000Z",
  "deal": { "id": "uuid", "title": "...", "imageUrl": "...", "dealPrice": 24900, "status": "LIVE" },
  "user": { "id": "user-uuid", "name": "Customer User", "email": "customer@dealdrop.com" }
}
```

---

### Reservation — PAYMENT_PENDING

```json
{
  "id": "res-uuid",
  "status": "PAYMENT_PENDING",
  "expiresAt": "2026-12-06T10:10:00.000Z",
  "..."
}
```

---

### Reservation — CANCELLED / EXPIRED

Both look identical to `HELD` above but with `"status": "CANCELLED"` or `"status": "EXPIRED"`. The `expiresAt` field is still present (it was set at creation time).

---

### Ledger Entry

```json
{
  "id": 1,
  "type": "RESERVE",
  "quantity": 1,
  "delta": -1,
  "reason": "Customer reserved units",
  "createdAt": "2026-12-06T10:00:00.000Z",
  "actor": {
    "id": "user-uuid",
    "name": "Customer User",
    "email": "customer@dealdrop.com"
  },
  "reservation": {
    "id": "res-uuid",
    "status": "HELD"
  }
}
```

For a worker-initiated entry (`EXPIRE`), `actor` is `null`. For `ADMIN_ADJUSTMENT`, `reservation` is `null`.

---

### Error Response

```json
{
  "error": {
    "code": "LIMIT_REACHED",
    "message": "Limit is 1 units per customer. You have 1, requesting 1 more."
  }
}
```

---

### Reconciliation Report

```json
{
  "report": {
    "dealId": "00000000-0000-0000-0000-000000000002",
    "title": "Sony WH-1000XM5 Headphones",
    "status": "LIVE",
    "initialStock": 30,
    "availableStock": 25,
    "totalDelta": -5,
    "expectedStock": 25,
    "balanced": true,
    "breakdown": [
      { "type": "RESERVE", "count": 7, "totalDelta": -7 },
      { "type": "CANCEL",  "count": 2, "totalDelta": 2 }
    ]
  }
}
```

---

### Pagination

**NOT IMPLEMENTED.** No pagination parameters (`page`, `limit`, `offset`, `cursor`) exist on any endpoint. All list endpoints (`GET /deals`, `GET /reservations`, `GET /users`, `GET /deals/:id/ledger`) return the full dataset. For large datasets this will be a performance issue.

---

## 15. Known Issues and Quirks

### Money Is in Pakistani Rupees (PKR)

`originalPrice`, `dealPrice`, `unitPrice`, and `amount` are all integers representing whole Pakistani Rupees. `39900` = Rs. 39,900. Display as-is; no division required. There is no currency code anywhere in the API.

### Timestamps Are UTC Timestamptz

All `DateTime` fields in Prisma use `@db.Timestamptz(3)` (UTC with millisecond precision). JSON serialisation via Prisma produces ISO 8601 strings ending in `Z`, e.g. `"2026-12-06T10:00:00.000Z"`. No timezone conversion is performed server-side.

### `expiresAt` Is Always Present on Reservations

Even `CANCELLED`, `EXPIRED`, and `CONFIRMED` reservations carry the original `expiresAt` value. It has no operational meaning once the reservation leaves `HELD` state. Do not use it to drive UI logic for non-HELD reservations.

### No Pagination

All list endpoints return complete datasets. This is a known gap — not suitable for production without adding `take`/`skip` or cursor-based pagination.

### Idempotency Keys Never Expire

`idempotency_keys` rows accumulate indefinitely. No background job cleans them up. For a long-running system this table will grow without bound.

### `deal.end` Worker Does Not Cancel HELD Reservations

When a deal reaches its `endAt` and the worker transitions it to `ENDED`, the `deal.end.ts` job has explicit TODO comments acknowledging that it should cancel all `HELD` reservations and release their stock. **This is not implemented.** HELD reservations on an ENDED deal will remain in state `HELD` until the expiry worker processes them (up to 30 s later). The units will eventually return to stock even though the deal is ENDED, which creates a brief period of inconsistency.

### `SOLD_OUT` Error vs `DEAL_NOT_LIVE` Error

If a customer tries to reserve on a `SOLD_OUT` deal they get `400 SOLD_OUT`. If the deal is `DRAFT`, `SCHEDULED`, or `ENDED` they get `400 DEAL_NOT_LIVE`. The frontend should handle both codes distinctly to show the right message.

### DEAL_MANAGER Can See All Deals on `GET /deals`

A `DEAL_MANAGER` sees all deals including DRAFT deals from other managers. The `listDeals` service only filters DRAFTs for `CUSTOMER` role. There is no "own deals only" filter on the list endpoint for managers.

### `Idempotency-Key` Header Is Case-Insensitive in HTTP but Read as Lowercase

The controller reads `req.headers['idempotency-key']` (lowercase). HTTP headers are case-insensitive per spec, and Express normalises all header names to lowercase internally. Clients sending `Idempotency-Key` (mixed case) will work correctly. No special handling is needed.

### Session Cookie `Secure` Flag Is Off in Development

`secure: env.NODE_ENV === 'production'` — in development the cookie does not require HTTPS. When testing over plain HTTP locally this is fine. In any deployed (non-production) environment that uses HTTPS, set `NODE_ENV=production` or the cookie will not be sent.

### Scheduled Deal Seed Does Not Enqueue Worker Jobs

The seed creates the Samsung TV deal with `status: SCHEDULED` and `goLiveAt: now + 24h`, but it does not call the BullMQ queue to enqueue a go-live job. The deal will remain `SCHEDULED` forever after a fresh seed unless it is unscheduled and rescheduled via the API. The `reservation.expire` and `payment.check` worker jobs are repeating schedulers that survive restarts, but the deal go-live/end delayed jobs must be re-enqueued manually after a seed.

---

## Summary: Biggest Backend Gaps

**5 biggest gaps for the frontend developer to know about:**

1. **No load script.** The assignment requires a script that simulates 1,000 customers hitting a 50-unit deal. Nothing exists. Any concurrency proof is currently Postman-only.

2. **No test suite.** `vitest` and `supertest` are installed but no test files exist. The assignment requires concurrency, idempotency, expiry, state machine, and authorization tests. The Postman collections cover happy paths and some error cases but are not automated CI tests.

3. **No real-time updates (SSE/WebSocket).** The frontend must poll `GET /deals/:id` for stock and `GET /reservations` for status. Any countdown or stock ticker will be stale between polls. This is a `Should` requirement in the brief.

4. **`deal.end` worker does not release HELD reservations.** When a deal ends automatically at `endAt`, the worker transitions the deal to `ENDED` but leaves all in-flight `HELD` reservations untouched (a TODO comment in `deal.end.ts` acknowledges this). The expiry worker will eventually clean them up (within 30s) but there is a window of inconsistency.

5. **No pagination on list endpoints.** `GET /deals`, `GET /reservations`, `GET /users`, and `GET /deals/:id/ledger` return the full dataset. No `page`/`limit`/`cursor` support exists. This will become a performance issue at scale.

**Endpoints the frontend will need that do not exist yet:**

| Needed endpoint | Notes |
|---|---|
| `GET /reservations/:id/history` | Expose `reservation_events` table so the frontend can show status history timeline |
| `GET /deals` server clock or `GET /time` | Needed for accurate countdown-to-go-live synchronisation |
| Waitlist endpoints (`POST /deals/:id/waitlist`, `DELETE /deals/:id/waitlist`, `GET /deals/:id/waitlist/position`) | Full waitlist feature is not implemented |
| SSE endpoint (e.g. `GET /deals/:id/events`) | Real-time stock and status push to browser |
| Analytics endpoints (`GET /deals/:id/analytics`) | Staff dashboard data: conversion rate, expired-hold rate, time-to-sell-out |
| `GET /users/me` alias | Currently `/auth/me` — a frontend might expect `/users/me` or `/profile` |

---

## 16. Should Feature: Waitlist

### Overview

When a deal reaches `SOLD_OUT`, customers can join a FIFO waitlist. When units are released (cancel, expiry, or admin adjustment that increases stock), the next person in line receives a short exclusive offer window (`WAITLIST_HOLD_SECONDS`, default 300 s / 5 min). If they do not reserve within that window the offer moves to the next person.

### New Data Models

**`waitlist_entries`**

| Column | Type | Notes |
|---|---|---|
| `id` | UUID PK | |
| `deal_id` | UUID FK → deals | Indexed |
| `user_id` | UUID FK → users | |
| `position` | Int | 1-based, immutable after creation |
| `status` | enum | `WAITING \| OFFERED \| EXPIRED \| CONVERTED \| REMOVED` |
| `offered_at` | Timestamptz? | Set when status moves to OFFERED |
| `offer_expires_at` | Timestamptz? | `offered_at + WAITLIST_HOLD_SECONDS` |
| `created_at` | Timestamptz | |

**Unique constraint:** `(deal_id, user_id)` — one entry per customer per deal.

**`waitlist_notifications`**

| Column | Type | Notes |
|---|---|---|
| `id` | UUID PK | |
| `user_id` | UUID FK → users | |
| `deal_id` | UUID FK → deals | |
| `type` | enum | `OFFER` |
| `created_at` | Timestamptz | |
| `read_at` | Timestamptz? | null = unread |

### New Endpoints

#### `POST /deals/:id/waitlist`

Joins the waitlist. Only allowed when deal is `SOLD_OUT` and the customer has no active reservation (`HELD`, `PAYMENT_PENDING`, `CONFIRMED`) on this deal. Idempotent — returns the existing entry if already joined.

| Field | Value |
|---|---|
| Auth | Yes — CUSTOMER only |
| Origin | Required |

**Success `201`:**
```json
{
  "entry": {
    "dealId": "uuid", "position": 3, "status": "WAITING", "createdAt": "..."
  }
}
```

**Errors:** `400 INVALID_STATE` (deal not SOLD_OUT), `400 LIMIT_REACHED` (customer already has units), `409 CONFLICT` (already on waitlist — returns existing entry instead).

---

#### `DELETE /deals/:id/waitlist`

Leaves the waitlist. Sets status to `REMOVED`. Only allowed while `WAITING` or `OFFERED`.

**Success `200`:** `{ "message": "Removed from waitlist" }`

---

#### `GET /deals/:id/waitlist/position`

Returns the customer's current position and offer details.

**Success `200`:**
```json
{
  "position": 3,
  "totalWaiting": 12,
  "status": "WAITING",
  "offeredAt": null,
  "offerExpiresAt": null
}
```

When status is `OFFERED`:
```json
{
  "position": 1,
  "totalWaiting": 11,
  "status": "OFFERED",
  "offeredAt": "2026-12-07T10:00:00.000Z",
  "offerExpiresAt": "2026-12-07T10:05:00.000Z"
}
```

**Errors:** `404 NOT_FOUND` if the customer is not on the waitlist.

---

#### `GET /deals/:id/waitlist`

Staff view — returns the full waitlist in position order.

| Auth | ADMIN or owning DEAL_MANAGER |

**Success `200`:**
```json
{
  "waitlist": [
    { "position": 1, "status": "OFFERED", "user": { "id": "...", "name": "..." }, "offeredAt": "...", "offerExpiresAt": "..." },
    { "position": 2, "status": "WAITING", "user": { "id": "...", "name": "..." }, "offeredAt": null, "offerExpiresAt": null }
  ]
}
```

---

### New Worker Jobs

| Job | Queue | Trigger | What it does |
|---|---|---|---|
| `waitlist.offer` | `deals` | After any stock-return event (cancel/expire/adjust) | Finds next `WAITING` entry for the deal; sets to `OFFERED`; sets `offer_expires_at = now + WAITLIST_HOLD_SECONDS`; writes a `waitlist_notifications` row; publishes `waitlist.offered` SSE event |
| `waitlist.expire` | `deals` | Repeating every 30 s | Finds `OFFERED` entries where `offer_expires_at <= now`; sets to `EXPIRED`; triggers `waitlist.offer` for the next person |

### Reserve from Waitlist

The existing `POST /deals/:dealId/reservations` endpoint is extended to bypass the `SOLD_OUT` check when the customer has an active `OFFERED` waitlist entry for that deal. After a successful reserve the waitlist entry is updated to `CONVERTED`.

### New Environment Variable

| Variable | Default | Purpose |
|---|---|---|
| `WAITLIST_HOLD_SECONDS` | `300` | Exclusive offer window duration in seconds |

---

## 17. Should Feature: Real-time Updates (SSE)

### Overview

A Server-Sent Events endpoint pushes deal and waitlist state changes to the browser. The frontend polling hooks (`useLiveDeal`, `useLiveDeals`) are refactored to consume this stream and fall back to polling when SSE is unavailable.

### New Endpoint

#### `GET /deals/:id/events`

Returns `text/event-stream`. Requires a valid session cookie. Streams events until the client disconnects.

| Field | Value |
|---|---|
| Auth | Yes — any role |
| Response type | `text/event-stream` |
| Keep-alive | `: ping` comment every 25 s |

**Event types:**

| Event | Data shape | When emitted |
|---|---|---|
| `deal.updated` | `{ id, status, availableStock, updatedAt }` | Any deal field change |
| `deal.live` | `{ dealId, status: "LIVE" }` | Worker transitions SCHEDULED → LIVE |
| `deal.sold-out` | `{ dealId, status: "SOLD_OUT" }` | availableStock reaches 0 |
| `deal.ended` | `{ dealId, status: "ENDED" }` | Deal ends |
| `waitlist.offered` | `{ dealId, position, offerExpiresAt }` | Customer's waitlist turn arrives |

**Wire format:**
```
id: 1734523200000
event: deal.updated
data: {"id":"uuid","status":"LIVE","availableStock":48,"updatedAt":"2026-12-08T10:00:00.000Z"}

```

### Implementation Notes

- The API publishes events to a Redis pub/sub channel (`deals:<dealId>`) from service layer methods and worker jobs.
- Each SSE connection subscribes to that channel via `ioredis` and writes to `res`.
- On client disconnect the subscriber is unsubscribed and the response stream is closed.
- Reconnection: include `retry: 3000` in the stream. `Last-Event-ID` is accepted but events are not replayed (best-effort).
- Two API instances will both subscribe to the same Redis channel — horizontal scaling works without sticky sessions.

### New Environment Variable

| Variable | Default | Purpose |
|---|---|---|
| `SSE_PING_INTERVAL_MS` | `25000` | Interval between keep-alive pings |

---

## 18. Should Feature: Staff Analytics

### Overview

Per-deal analytics endpoint returning conversion rates, hold expiry rates, payment failure rates, revenue figures, and time-to-sell-out. Filterable by date range.

### New Endpoint

#### `GET /deals/:id/analytics?from=<ISO>&to=<ISO>`

| Field | Value |
|---|---|
| Auth | Yes — ADMIN or owning DEAL_MANAGER |
| Query params | `from` (ISO 8601, defaults to deal `createdAt`), `to` (ISO 8601, defaults to now) |

**Success `200`:**
```json
{
  "analytics": {
    "dealId": "uuid",
    "period": {
      "from": "2026-12-01T00:00:00.000Z",
      "to":   "2026-12-08T23:59:59.000Z"
    },
    "totalReservations":    50,
    "confirmedReservations": 38,
    "cancelledReservations":  5,
    "expiredReservations":    7,
    "conversionRate":       0.76,
    "expiredHoldRate":      0.14,
    "paymentFailureRate":   0.08,
    "timeToSellOutSeconds": 142,
    "averageHoldUsedSeconds": 312,
    "waitlistConversions":   4,
    "revenueConfirmed":   945100,
    "revenuePotential": 1245100
  }
}
```

**Field definitions:**

| Field | Computed from |
|---|---|
| `totalReservations` | COUNT all reservations for the deal within the period |
| `confirmedReservations` | COUNT where `status = CONFIRMED` |
| `cancelledReservations` | COUNT where `status = CANCELLED` |
| `expiredReservations` | COUNT where `status = EXPIRED` |
| `conversionRate` | `confirmedReservations / totalReservations` |
| `expiredHoldRate` | `expiredReservations / totalReservations` |
| `paymentFailureRate` | COUNT `Payment.status IN (DECLINED, INVALID_CARD)` / COUNT all payments for the deal |
| `timeToSellOutSeconds` | Seconds between deal `goLiveAt` and first ledger entry that brought `availableStock` to 0; `null` if never sold out |
| `averageHoldUsedSeconds` | Average seconds between `reservation.createdAt` and `reservation.updatedAt` for CONFIRMED reservations |
| `waitlistConversions` | COUNT `waitlist_entries` where `status = CONVERTED` and within period; `0` if waitlist not implemented |
| `revenueConfirmed` | SUM `quantity × unitPrice` for CONFIRMED reservations |
| `revenuePotential` | SUM `quantity × unitPrice` for all reservations (HELD + PENDING + CONFIRMED) |

**Errors:**

| Status | Code | Condition |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Invalid `from`/`to` format |
| 401 | `UNAUTHORIZED` | No session |
| 403 | `FORBIDDEN` | Not ADMIN or not owning DEAL_MANAGER |
| 404 | `NOT_FOUND` | Deal not found |
