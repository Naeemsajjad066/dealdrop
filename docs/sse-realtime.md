# Real-Time Updates via Server-Sent Events

> **Status:** Should (post-Must). Implement after all Must items are tested and passing.  
> **Last updated:** December 2026

---

## Table of Contents

1. [Why SSE, not WebSockets](#1-why-sse-not-websockets)
2. [What Gets Pushed and When](#2-what-gets-pushed-and-when)
3. [Architecture Overview](#3-architecture-overview)
4. [Event Payload Contracts](#4-event-payload-contracts)
5. [Server Implementation](#5-server-implementation)
   - 5.1 [Redis Pub/Sub Channel Design](#51-redis-pubsub-channel-design)
   - 5.2 [SSE Route Handler](#52-sse-route-handler)
   - 5.3 [Publishing from Services and Workers](#53-publishing-from-services-and-workers)
   - 5.4 [Environment and env.ts Changes](#54-environment-and-envts-changes)
6. [Client Implementation](#6-client-implementation)
   - 6.1 [useSSE Hook](#61-usesse-hook)
   - 6.2 [Wiring into React Query](#62-wiring-into-react-query)
   - 6.3 [Polling Fallback Strategy](#63-polling-fallback-strategy)
7. [Connection Lifecycle](#7-connection-lifecycle)
8. [Free-Tier Render Constraints](#8-free-tier-render-constraints)
9. [Security](#9-security)
10. [Files to Create and Files to Change](#10-files-to-create-and-files-to-change)
11. [Build Order](#11-build-order)
12. [Testing](#12-testing)
13. [Operational Notes](#13-operational-notes)

---

## 1. Why SSE, not WebSockets

The browser only ever needs to **receive** data from the server. No DealDrop feature requires the browser to push real-time messages back (reserve and pay are already normal HTTP POST requests). WebSockets add bidirectional capability at the cost of a protocol upgrade (HTTP 101), a WebSocket library (`ws` or `socket.io`), and manual reconnect logic.

SSE is the right fit because:

| Property | SSE | WebSockets |
|---|---|---|
| Transport | Plain HTTP/1.1 long-lived GET | Protocol upgrade (101 Switching Protocols) |
| Browser reconnect after drop | Automatic — `EventSource` does it natively, sending `Last-Event-ID` | Manual — you must write exponential back-off yourself |
| Express server change | Add one route; `app.listen` unchanged | Must expose raw `http.Server` from `index.ts` |
| Extra dependencies | None | `ws` package + wiring |
| Required direction | Server → browser only | Bidirectional (unused here) |
| Render free-tier sleep | EventSource reconnects automatically on wake | Same, but no `Last-Event-ID` equivalent |

One real SSE limitation — it cannot send binary frames — does not apply because all events are JSON text.

---

## 2. What Gets Pushed and When

| Event | Trigger | Who benefits |
|---|---|---|
| `deal.stock_updated` | `availableStock` changes on any LIVE deal | Customer deal list and detail pages |
| `deal.status_changed` | Deal transitions (SCHEDULED→LIVE, LIVE→SOLD_OUT, SOLD_OUT→LIVE, LIVE→ENDED) | Customer and staff everywhere |
| `deal.go_live` | Deal transitions SCHEDULED→LIVE | Customer deal list (removes countdown, enables Reserve button) |
| `reservation.status_changed` | HELD→EXPIRED, HELD→CANCELLED, PAYMENT_PENDING→CONFIRMED, PAYMENT_PENDING→HELD (decline), PAYMENT_PENDING→EXPIRED (decline+expired hold) | Checkout page, My Reservations |
| `reservation.expiring_soon` | 30 seconds before `expiresAt` | Checkout page (warning toast) |

**What is not pushed over SSE:**  
Ledger entries, analytics, user changes — none of these need sub-second delivery. They are low-frequency staff operations that React Query's `staleTime` and window-focus refetch already handle well.

---

## 3. Architecture Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                        Browser Tab                               │
│                                                                 │
│  EventSource('GET /events?deals=d1,d2&reservations=r1')        │
│       │                                                         │
│  useSSE hook ──► queryClient.invalidateQueries(matchingKey)    │
└──────────────────────────┬──────────────────────────────────────┘
                           │  HTTP (long-lived GET, text/event-stream)
┌──────────────────────────▼──────────────────────────────────────┐
│                     Express API (port 3000)                      │
│                                                                 │
│  GET /events ──► sessionMiddleware ──► SSE handler              │
│                                           │                     │
│                                     subscribes to Redis         │
│                                     pub/sub channels            │
│                                           │                     │
│  POST /deals/:id/reservations             │                     │
│  POST /reservations/:id/pay    ──publish─►│                     │
│  POST /reservations/:id/cancel            │                     │
└───────────────────────────────────────────┼─────────────────────┘
                                            │
┌───────────────────────────────────────────▼─────────────────────┐
│                           Redis                                  │
│                                                                 │
│  Channels:                                                      │
│    dd:deal:<dealId>              one channel per deal           │
│    dd:reservation:<userId>       one channel per user           │
└───────────────────────────────────────────┬─────────────────────┘
                                            │  subscribe
┌───────────────────────────────────────────▼─────────────────────┐
│                        BullMQ Worker                             │
│                                                                 │
│  reservation.expire job ──publish──► dd:deal:<dealId>           │
│                                  ──publish──► dd:reservation:<uid>│
│  payment.check job      ──publish──► dd:reservation:<uid>       │
│  deal.go-live job       ──publish──► dd:deal:<dealId>           │
│  deal.end job           ──publish──► dd:deal:<dealId>           │
└─────────────────────────────────────────────────────────────────┘
```

**Key design decision: Redis pub/sub, not a shared in-memory map.**  
The API and the Worker are separate processes. The Worker triggers most of the interesting state changes (expiry, go-live, end). Without a shared message bus, the Worker has no way to reach connected SSE clients in the API process. Redis pub/sub is already in the stack; using it here adds zero new infrastructure.

---

## 4. Event Payload Contracts

All events follow this envelope:

```typescript
interface SSEEvent {
  type: string;        // event name
  dealId?: string;     // present for deal events
  reservationId?: string; // present for reservation events
  data: Record<string, unknown>;
}
```

### `deal.stock_updated`

```json
{
  "type": "deal.stock_updated",
  "dealId": "uuid",
  "data": {
    "availableStock": 12,
    "status": "LIVE"
  }
}
```

### `deal.status_changed`

```json
{
  "type": "deal.status_changed",
  "dealId": "uuid",
  "data": {
    "status": "LIVE",
    "previousStatus": "SCHEDULED"
  }
}
```

### `deal.go_live`

Convenience alias for `deal.status_changed` with `status: "LIVE"`. Sent so the client can distinguish a go-live from other status changes without parsing `previousStatus`.

```json
{
  "type": "deal.go_live",
  "dealId": "uuid",
  "data": {
    "availableStock": 50
  }
}
```

### `reservation.status_changed`

```json
{
  "type": "reservation.status_changed",
  "reservationId": "uuid",
  "dealId": "uuid",
  "data": {
    "status": "CONFIRMED",
    "previousStatus": "PAYMENT_PENDING"
  }
}
```

### `reservation.expiring_soon`

```json
{
  "type": "reservation.expiring_soon",
  "reservationId": "uuid",
  "dealId": "uuid",
  "data": {
    "expiresAt": "2026-12-21T14:05:30Z",
    "secondsLeft": 30
  }
}
```

### Heartbeat (keep-alive)

Sent every 25 seconds to prevent proxy timeouts (Render's load balancer drops idle connections at 55 seconds).

```
: heartbeat\n\n
```

This is an SSE comment line (starts with `:`). It has no event type and the browser's `EventSource` ignores it. It exists only to keep the TCP connection alive through proxies.

---

## 5. Server Implementation

### 5.1 Redis Pub/Sub Channel Design

Two channel namespaces:

| Channel | Subscriber | Publisher |
|---|---|---|
| `dd:deal:<dealId>` | SSE handler (one subscription per deal the client cares about) | API services after any deal stock/status change; Worker jobs |
| `dd:reservation:<userId>` | SSE handler (one subscription per signed-in user) | API services after any reservation status change; Worker |

**Why per-user reservation channels, not per-reservation?**  
A user can have multiple active reservations at once. Subscribing once to `dd:reservation:<userId>` covers all of them. The payload includes `reservationId` so the client knows which query to invalidate. This keeps the number of Redis subscriptions proportional to connected users, not to total reservations.

**Why per-deal channels, not one global channel?**  
A customer on the deal detail page for deal A does not need stock updates for deal B. Filtering at the channel level prevents the SSE handler from having to inspect and discard irrelevant messages. For the deal list page (which shows all LIVE deals), the client subscribes to each visible deal's channel.

**ioredis dual-client rule:**  
An ioredis client in `subscribe` mode cannot issue regular commands (like `get`, `set`). The existing `redis` singleton from `lib/redis.ts` must not be used for pub/sub. The SSE handler creates its own subscriber client. The publisher side uses the existing `redis` singleton (or its own dedicated publish client for the Worker, since the Worker already has its own Redis connection).

### 5.2 SSE Route Handler

**File to create:** `apps/api/src/modules/events/events.routes.ts`

```
GET /events
  Query params: deals (comma-separated deal UUIDs), reservations (comma-separated reservation UUIDs)
  Auth: session cookie required (sessionMiddleware applied)
  Response: Content-Type: text/event-stream
```

Handler responsibilities:

1. Validate the session (uses existing `sessionMiddleware` — no changes needed there).
2. Parse `?deals=` and `?reservations=` query params. Validate that each value is a UUID. Reject non-UUIDs with 400.
3. If `reservations` are requested, verify ownership: each reservation ID must belong to `req.user.id`. Non-owned IDs are silently dropped (same 404-not-403 policy as the REST endpoints).
4. Set response headers:
   ```
   Content-Type: text/event-stream
   Cache-Control: no-cache
   X-Accel-Buffering: no        ← disables nginx response buffering
   Connection: keep-alive
   ```
5. Send an initial `connected` event immediately (confirms the connection is working before the client starts relying on it).
6. Create a dedicated ioredis subscriber client. Subscribe to `dd:deal:<id>` for each requested deal and `dd:reservation:<userId>` for the authenticated user (always, regardless of `?reservations=` param — the client needs to receive reservation updates for any reservation it creates during this session).
7. On each Redis message: parse the JSON payload, write `data: <json>\n\n` to the response.
8. On the `close` event of `req` (client disconnected): unsubscribe from all channels, quit the subscriber ioredis client, clear the heartbeat interval.
9. Start a heartbeat: `setInterval(() => res.write(': heartbeat\n\n'), 25_000)`.

**What happens on Render free-tier sleep and wake:**  
The TCP connection drops when the instance sleeps. The browser's `EventSource` detects this (the connection closes) and automatically reopens after a short back-off (default ~3 seconds). The reconnect request includes `Last-Event-ID` if the server sent IDs. The SSE handler does not need to implement replay — when the client reconnects it triggers a one-time React Query `invalidateQueries` to catch up on any missed events.

### 5.3 Publishing from Services and Workers

Add a thin `publish` helper:

**File to create:** `apps/api/src/lib/sse-publish.ts`

```typescript
// Publishes an SSE event to a Redis channel.
// Uses the shared redis singleton (a regular ioredis client, not in subscribe mode).
export async function publishDealEvent(dealId: string, event: SSEEvent): Promise<void>
export async function publishReservationEvent(userId: string, event: SSEEvent): Promise<void>
```

**Where to call `publishDealEvent`:**

| Service | After which operation | Event type |
|---|---|---|
| `reservations.service.ts` — `createReservation` | After commit | `deal.stock_updated` (new stock count + status) |
| `reservations.service.ts` — `cancelReservation` | After commit | `deal.stock_updated` |
| `deals.service.ts` — `goLiveDeal` (Worker job) | After commit | `deal.go_live` + `deal.status_changed` |
| `deals.service.ts` — `endDeal` (Worker job) | After commit | `deal.status_changed` |
| Worker — `reservation.expire.ts` | After each expiry commit | `deal.stock_updated`, `reservation.status_changed` |
| Worker — `payment.check.ts` | After Transaction 2 commit | `reservation.status_changed` |
| `payments.service.ts` — Transaction 2 | After commit | `reservation.status_changed` |

**Why publish after the commit, not inside the transaction?**  
If you publish inside the transaction and the transaction rolls back, you have sent an event describing a state that never happened. Always publish after the `await tx.commit()` (or after the `prisma.$transaction` call returns).

**Worker publish client:**  
The Worker has its own ioredis connection (passed to BullMQ). It needs a second ioredis client for publishing. Add `const publishClient = new Redis(process.env.REDIS_URL)` in the Worker's `index.ts`. Pass it into job processor functions that need to publish.

### 5.4 Environment and env.ts Changes

No new environment variables are required. SSE uses the existing `REDIS_URL` for the subscriber clients.

One optional addition — a toggle to disable SSE for debugging:

```
SSE_ENABLED=true   # default true; set false to fall back to polling-only mode
```

Add this to `.env.example` with a comment.

---

## 6. Client Implementation

### 6.1 useSSE Hook

**File to create:** `apps/web/src/hooks/useSSE.ts`

This hook manages a single `EventSource` for the current page. It accepts a list of deal IDs and optionally reservation IDs to subscribe to. It returns the connection state.

```typescript
interface UseSSEOptions {
  dealIds?: string[];
  reservationIds?: string[];
  enabled?: boolean;
}

type SSEStatus = 'connecting' | 'connected' | 'error' | 'disabled';

export function useSSE(options: UseSSEOptions): { status: SSEStatus }
```

Responsibilities:

1. Build the query string: `?deals=id1,id2&reservations=r1`.
2. Create an `EventSource('/events?...')`. The Vite dev proxy forwards `/events` to `http://localhost:3000/events` (add this to `vite.config.ts`).
3. Register `onmessage` and `addEventListener` for each event type.
4. On each received event: parse `event.data` as JSON and dispatch to a registered handler (passed as a stable callback).
5. Manage `EventSource` lifecycle: create on mount, close on unmount or when `options.enabled` becomes false.
6. Reconnect is automatic — `EventSource` does it. Do not add manual reconnect logic.
7. On `onerror`: set status to `'error'`. The browser will retry; the hook reflects the current state.

**SSE vs polling interlock:**  
The hook also sets a React context value `sseConnected: boolean`. Polling hooks read this value. When `sseConnected` is true, polling is slowed to a low-frequency background safety net (30 s instead of 3 s). When `sseConnected` is false (connecting, error, or disabled), polling resumes at the original intervals.

**File to create:** `apps/web/src/context/SSEContext.tsx`

```typescript
interface SSEContextValue {
  connected: boolean;
  setConnected: (v: boolean) => void;
}
```

### 6.2 Wiring into React Query

When the SSE hook receives an event, it calls `queryClient.invalidateQueries` for the matching cache key. It does not need to merge the event payload into the cache directly — letting React Query refetch the full object is simpler and avoids stale-state bugs from partial updates.

| Event received | Cache keys to invalidate |
|---|---|
| `deal.stock_updated` | `dealKeys.detail(dealId)`, `dealKeys.lists()` |
| `deal.status_changed` | `dealKeys.detail(dealId)`, `dealKeys.lists()` |
| `deal.go_live` | `dealKeys.detail(dealId)`, `dealKeys.lists()` |
| `reservation.status_changed` | `reservationKeys.detail(reservationId)`, `reservationKeys.lists()` |
| `reservation.expiring_soon` | Show a toast; no cache invalidation needed |

**Where to place this logic:**  
Add it to the `onmessage` handler inside `useSSE`, using `useQueryClient()`. The hook already has access to the query client.

### 6.3 Polling Fallback Strategy

Modify the existing polling hooks to slow down (not stop) when SSE is connected:

```typescript
// Before (in useLiveDeals and similar hooks):
refetchInterval: (query) => {
  if (!isVisible) return false;
  const hasActive = ...;
  return hasActive ? POLL_FAST_MS : POLL_SLOW_MS;   // 3 s or 5 s
}

// After:
refetchInterval: (query) => {
  if (!isVisible) return false;
  if (sseConnected) return POLL_SSE_BACKGROUND_MS;   // 30 s — safety net only
  const hasActive = ...;
  return hasActive ? POLL_FAST_MS : POLL_SLOW_MS;   // original behaviour when SSE is down
}
```

Add `POLL_SSE_BACKGROUND_MS = 30_000` to `apps/web/src/features/deals/constants.ts`.

**Why keep polling at all when SSE is connected?**  
Free-tier Render instances sleep. During the reconnect window (a few seconds) you may miss an event. The 30-second poll catches any state divergence. It also handles the rare case where a Redis publish fails silently (network blip between Worker and Redis).

**Specific hooks to update:**

| Hook | File |
|---|---|
| `useLiveDeals` | `apps/web/src/features/deals/hooks.ts` |
| `useLiveDeal` | `apps/web/src/features/deals/hooks.ts` |
| `useDealDetailLive` (go-live fast poll) | `apps/web/src/features/deals/hooks/useDealDetailLive.ts` |
| `useMyReservations` | `apps/web/src/features/reservations/hooks.ts` |
| `useLiveStaffReservations` | `apps/web/src/features/reservations/hooks.ts` |
| `useCheckoutReservation` | `apps/web/src/features/payments/hooks.ts` |

---

## 7. Connection Lifecycle

### Happy path (page load → SSE stays connected)

```
Browser                             API (SSE handler)              Redis
  │                                       │                          │
  │── GET /events?deals=d1 ──────────────►│                          │
  │                                       │── SUBSCRIBE dd:deal:d1 ─►│
  │                                       │── SUBSCRIBE dd:res:<uid>►│
  │◄── data: {"type":"connected"} ────────│                          │
  │                                       │                          │
  │  [user creates reservation]           │                          │
  │── POST /deals/d1/reservations ───────►│                          │
  │                                       │── PUBLISH dd:deal:d1 ───►│
  │◄── 201 { reservation }                │◄── message received ─────│
  │◄── data: {"type":"deal.stock_updated"}│                          │
  │                                       │                          │
  │  [queryClient.invalidateQueries]      │                          │
  │── GET /deals/d1 ─────────────────────►│                          │
  │◄── { deal: { availableStock: 49 } }  │                          │
```

### Render free-tier sleep and reconnect

```
Browser                             API (sleeping)
  │                                       │
  │  [connection drops — instance asleep] │
  │  EventSource: onerror                 │
  │  status → 'error'                     │
  │  polling resumes at original intervals│
  │                                       │
  │  [EventSource auto-reconnects after ~3s]
  │── GET /events?deals=d1 ──────────────►│  (instance waking)
  │◄── data: {"type":"connected"} ────────│
  │  status → 'connected'                 │
  │  queryClient.invalidateQueries(all)   │  ← one-time catch-up refetch
  │  polling slows back to 30 s           │
```

The catch-up invalidation on reconnect is important. It flushes the entire React Query cache for deals and reservations so that any state changes that happened while SSE was down are fetched immediately on reconnect.

---

## 8. Free-Tier Render Constraints

| Constraint | Impact | Mitigation |
|---|---|---|
| **Instance sleeps after 15 min of no HTTP traffic** | SSE connections are HTTP, so an open SSE connection prevents sleep | No action needed — open browser tabs keep the instance awake |
| **Cold start takes 30–60 s** | First user after sleep waits; EventSource retries during this window | Nothing to do; EventSource handles it |
| **Single instance** | No cross-instance SSE fan-out problem | No action needed for now |
| **Proxy idle timeout ~55 s** | Long-lived SSE connection drops silently | Send heartbeat comment every 25 s (see §5.2) |
| **Memory per instance ~512 MB** | Each SSE connection holds one ioredis subscriber client | ioredis is lightweight (~1 MB per client); 50 concurrent connections ≈ 50 MB — fine |
| **No persistent disk** | Not relevant to SSE | N/A |

**If you later scale to two API instances on Render:**  
Redis pub/sub already handles fan-out across processes. Instance A publishes; both instances' SSE handlers (subscribed to the same Redis channels) receive the message and forward to their own connected clients. No code change needed for multi-instance.

---

## 9. Security

### Authentication

The `/events` endpoint goes through `sessionMiddleware` before the SSE handler. An unauthenticated request gets a 401 before any SSE headers are written. The `EventSource` API does not have a built-in way to handle redirects from `EventSource`; a 401 will cause `onerror` to fire on the client, which is the correct behavior (the client redirects to `/login` on 401 elsewhere — apply the same logic in `useSSE`'s `onerror` handler).

### Channel access control

The SSE handler validates that:
- Deal IDs are valid UUIDs.
- If `role === CUSTOMER`, deal IDs must correspond to non-DRAFT deals (same visibility rule as `GET /deals`).
- Reservation channels are always scoped to `dd:reservation:<req.user.id>`. The user cannot subscribe to another user's reservation channel regardless of what they pass in the query string.

### No sensitive data in events

Event payloads contain only IDs, status strings, and stock counts. They never contain card numbers, session tokens, passwords, or payment details. The client uses the event as a cache-busting signal and fetches the full object via the existing authenticated REST endpoints.

### Origin check

SSE responses set `Cache-Control: no-cache`. The existing `checkOrigin` middleware already applies to all state-changing requests. `GET /events` is read-only, so it does not need the Origin check for CSRF protection, but the session cookie is `SameSite=Lax` which provides sufficient protection for GET requests.

---

## 10. Files to Create and Files to Change

### New files

| File | Purpose |
|---|---|
| `apps/api/src/modules/events/events.routes.ts` | `GET /events` route and SSE handler |
| `apps/api/src/lib/sse-publish.ts` | `publishDealEvent` and `publishReservationEvent` helpers |
| `apps/web/src/hooks/useSSE.ts` | `EventSource` lifecycle, event dispatch |
| `apps/web/src/context/SSEContext.tsx` | `connected` boolean shared across hooks |
| `packages/shared/src/sse-events.ts` | Shared TypeScript types for event payloads (used by API and web) |

### Changed files

| File | Change |
|---|---|
| `apps/api/src/app.ts` | Mount `eventsRouter` at `GET /events` |
| `apps/api/src/env.ts` | Add optional `SSE_ENABLED` boolean (default `true`) |
| `apps/api/src/modules/reservations/reservations.service.ts` | Call `publishDealEvent` and `publishReservationEvent` after `createReservation` and `cancelReservation` commits |
| `apps/api/src/modules/payments/payments.service.ts` | Call `publishReservationEvent` after Transaction 2 commits |
| `apps/api/src/modules/deals/deals.service.ts` | Call `publishDealEvent` after `goLiveDeal` and `endDeal` |
| `apps/worker/src/index.ts` | Create a dedicated publish ioredis client; pass it to job processors |
| `apps/worker/src/jobs/reservation.expire.ts` | Call publish after each expiry commit |
| `apps/worker/src/jobs/payment.check.ts` | Call publish after Transaction 2 commit |
| `apps/worker/src/jobs/deal.go-live.ts` | Call `publishDealEvent` after go-live commit |
| `apps/worker/src/jobs/deal.end.ts` | Call `publishDealEvent` after end commit |
| `apps/web/src/features/deals/constants.ts` | Add `POLL_SSE_BACKGROUND_MS = 30_000` |
| `apps/web/src/features/deals/hooks.ts` | Slow `refetchInterval` to `POLL_SSE_BACKGROUND_MS` when SSE connected |
| `apps/web/src/features/deals/hooks/useDealDetailLive.ts` | Same SSE interlock |
| `apps/web/src/features/reservations/hooks.ts` | Same SSE interlock |
| `apps/web/src/features/payments/hooks.ts` | Same SSE interlock in `useCheckoutReservation` |
| `apps/web/src/app.tsx` (or root layout) | Wrap app in `SSEProvider`; mount `useSSE` at top level |
| `apps/web/vite.config.ts` | Add `/events` to the dev proxy rules |
| `.env.example` | Document `SSE_ENABLED` |
| `docs/design.md` | Update "Not built" section — SSE is now built |

---

## 11. Build Order

Work through these steps in sequence. Each step leaves the system in a working, testable state.

### Step 1 — Shared types

Create `packages/shared/src/sse-events.ts` with the `SSEEvent` union type and all event type literals. Export from the package index.

**Test:** TypeScript compilation passes in both `apps/api` and `apps/web`.

### Step 2 — Publish helper (server)

Create `apps/api/src/lib/sse-publish.ts`. At this stage it can just log the event to the console — the Redis subscriber does not exist yet. This lets you wire publish calls into services and confirm they fire at the right moments before the subscriber is ready.

**Test:** Add a temporary `console.log` in `sse-publish.ts`. Run a reservation creation; verify the log appears with the correct event shape.

### Step 3 — Wire publish calls into API services

Update `reservations.service.ts`, `payments.service.ts`, and `deals.service.ts` to call the publish helper after each relevant commit. The publish is best-effort — wrap each call in `try/catch` and log but do not throw. A failed publish should never fail the HTTP request.

**Test:** Repeat the reservation creation; confirm the log fires with correct `dealId` and stock count.

### Step 4 — Wire publish calls into the Worker

Add the publish ioredis client to `apps/worker/src/index.ts`. Update `reservation.expire.ts`, `payment.check.ts`, `deal.go-live.ts`, and `deal.end.ts`.

**Test:** Let a reservation expire (use a short `HOLD_SECONDS`); confirm the Worker logs the publish call.

### Step 5 — SSE route handler (server)

Create `apps/api/src/modules/events/events.routes.ts` with the full handler. Replace the `console.log` in `sse-publish.ts` with real `redis.publish(channel, JSON.stringify(event))`. Mount the router in `app.ts`.

**Test:** From the terminal:
```
curl -N -b "session=<token>" "http://localhost:3000/events?deals=<dealId>"
```
You should see `data: {"type":"connected"}` immediately, then heartbeat comment lines every 25 seconds. Create a reservation from another tab; verify the `deal.stock_updated` event appears in the curl output.

### Step 6 — `useSSE` hook and SSE context (client)

Create `apps/web/src/context/SSEContext.tsx` and `apps/web/src/hooks/useSSE.ts`. Add `/events` to the Vite proxy. Mount the `SSEProvider` and the top-level `useSSE` call in the app root.

**Test:** Open the browser console. After login you should see the SSE connection established. Create a reservation; verify `deal.stock_updated` is received in the hook's `onmessage` handler (add a temporary `console.log`).

### Step 7 — React Query integration

Wire `queryClient.invalidateQueries` into the hook's event handlers. Verify that receiving a `deal.stock_updated` event causes the deal detail page to refetch and show the updated stock count without a page reload.

**Test (manual):**
1. Open the deal detail page in one tab.
2. Create a reservation from a second tab (or Postman).
3. Confirm the stock counter in the first tab updates within 1–2 seconds.

### Step 8 — Polling interlock

Add `POLL_SSE_BACKGROUND_MS` to constants. Update all polling hooks to read `sseConnected` from context and slow down when true.

**Test:** With SSE connected, open the Network tab in DevTools. Confirm polling requests are spaced 30 seconds apart instead of 3 seconds.

### Step 9 — Catch-up refetch on reconnect

In `useSSE`, add a `useEffect` that calls `queryClient.invalidateQueries({ queryKey: dealKeys.all })` and `queryClient.invalidateQueries({ queryKey: reservationKeys.lists() })` whenever `status` transitions from `'error'` or `'connecting'` to `'connected'`.

**Test:** Kill the API process and restart it. Verify the browser shows the error state briefly, then reconnects and refetches.

---

## 12. Testing

### Unit tests

**`useSSE` hook** (`apps/web/src/__tests__/hooks/useSSE.test.ts`):
- Mocks `EventSource`. Verifies it is created with the correct URL on mount and closed on unmount.
- Verifies that receiving a `deal.stock_updated` message calls `queryClient.invalidateQueries` with `dealKeys.detail(dealId)`.
- Verifies that `sseConnected` is `true` after a `connected` event and `false` after `onerror`.
- Verifies that the hook does not create a new `EventSource` if `enabled` is `false`.

**`sse-publish.ts`** (`apps/api/src/__tests__/lib/sse-publish.test.ts`):
- Mocks the ioredis `publish` method. Verifies `publishDealEvent('d1', event)` calls `redis.publish('dd:deal:d1', JSON.stringify(event))`.
- Verifies that a Redis error is caught and logged without throwing.

### Integration tests

**SSE route** (`apps/api/src/modules/events/__tests__/events.sse.test.ts`):

These tests run against a real Redis instance (use the same `DATABASE_URL` / `REDIS_URL` test environment as the concurrency tests).

| Test | What it proves |
|---|---|
| Unauthenticated GET /events returns 401 | Auth enforcement works before SSE headers are set |
| Authenticated GET /events returns `text/event-stream` with `connected` event | Handler wires up correctly |
| Publishing to `dd:deal:<id>` causes the SSE response body to contain the matching event | Redis pub/sub → SSE pipe works end to end |
| Client disconnect cleans up the subscriber client | No Redis subscriber leak |
| Invalid UUID in `?deals=` returns 400 before SSE headers are set | Input validation works |

### Manual end-to-end test

1. `docker compose up`
2. Open two browser tabs, both logged in as different customers.
3. Tab 1: open the deal detail page for a LIVE deal.
4. Tab 2: create a reservation on the same deal.
5. Confirm: Tab 1 shows the updated stock count within 2 seconds.
6. Tab 2: let the reservation expire (set `HOLD_SECONDS=10` for testing).
7. Confirm: Tab 2 shows the EXPIRED status without a page reload.
8. Kill the API Docker container and restart it.
9. Confirm: Tab 1 shows the reconnect (error state briefly), then resumes.

---

## 13. Operational Notes

### Logging

Add structured log entries in the SSE handler:
```
[events] client connected  userId=<id>  deals=[d1,d2]  remoteAddr=<ip>
[events] client disconnected  userId=<id>  connectionDurationMs=<ms>
[events] publish  channel=dd:deal:<id>  type=deal.stock_updated
```

These help diagnose connection issues in production Render logs.

### Monitoring connection count

If you add a Prometheus or pino metrics setup later, track:
- Active SSE connections (gauge)
- Events published per second (counter by event type)
- Subscriber client count (should equal active SSE connections)

### Scaling beyond one Render instance

The Redis pub/sub design already supports multiple API instances. Each instance subscribes its own SSE clients to Redis. When a Worker (or any API instance) publishes an event, Redis fans it out to all subscribers across all instances. No code change is required for horizontal scaling.

### What to do if Redis is unavailable at SSE connection time

If the ioredis subscriber client cannot connect (Redis is restarting), catch the error in the SSE handler, send a `{"type":"sse_unavailable"}` event, and close the response. The client's `onerror` fires, polling resumes at the original intervals, and `EventSource` retries the connection after a few seconds. This is the same graceful degradation as the sleep/wake scenario.

### CORS headers for EventSource

The existing CORS middleware in `app.ts` already handles `GET` requests from `APP_ORIGIN`. `EventSource` respects CORS. No additional CORS configuration is needed as long as the SSE route is mounted before any CORS-stripping middleware.

---

*This document is part of the DealDrop docs suite. Cross-references: `design.md` §15 (not-built items), `ARCHITECTURE.md` §5 (Redis infrastructure), `development-flow.md` §11 (Should items).*
