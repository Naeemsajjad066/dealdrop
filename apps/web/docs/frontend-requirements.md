# DealDrop Frontend: Requirements (Must Items)

| | |
|---|---|
| **Scope** | Frontend only (`apps/web`). Every screen, behavior and rule the UI must deliver for the **Must** items of the assignment. |
| **Sources** | `DealDrop_Assignment_Brief.md`, `backend-handoff.md`, Postman collection |
| **Not in this file** | Backend changes, development phases, Should/Could features (listed in section 17 for awareness) |
| **Convention** | Requirement IDs are `FE-<area>-<n>`. Plan, tests and demo script should cite these IDs. |

**Backend dependency tags:** `[READY]` the endpoint exists. `[NEEDS BE]` the endpoint is missing; a fallback is given. Backend items are tracked separately (BE-1 to BE-9 in `requirements.md`).

---

## 1. Goals and Success Criteria

The frontend is done when:

1. A customer can register, log in, browse deals with accurate go-live countdowns, reserve, watch a hold countdown, pay with each of the four test cards, cancel, and review reservations with status history.
2. A deal manager can create, edit, schedule, unschedule, end and delete their own deals, view reservations on their deals, and view the ledger and reconciliation for their deals.
3. An admin can do everything a manager can on any deal, adjust stock, view all reservations, and manage users (create staff, change role, deactivate).
4. Every role sees only what it may do, and the UI degrades gracefully when the server says no.
5. The UI never causes duplicate requests, never shows a false "payment failed" while a payment is pending, and never trusts its own clock over the server's.
6. The seven-item demo checklist can be performed from the UI alone (plus the load script in a terminal).
7. It looks modern, is responsive, and handles loading, empty and error states on every screen.

---

## 2. Technical Constraints

| ID | Requirement |
|---|---|
| FE-TECH-1 | React 18+ with TypeScript (strict mode), built with Vite. |
| FE-TECH-2 | All API calls go to a relative `/api` base. Vite dev server proxies `/api` to the API (`http://localhost:3000`) and strips the prefix. The `web` container uses the same proxy to `api:3000`. This replaces CORS, which the backend does not have. |
| FE-TECH-3 | The app is served at `http://localhost:5173` so the browser's `Origin` header equals the backend `APP_ORIGIN`. All POST, PATCH and DELETE requests must carry it (browsers do this automatically; never set it manually in app code). |
| FE-TECH-4 | Requests use `credentials: 'include'`. Auth is the HttpOnly `session` cookie. No token is ever stored in `localStorage` or JS memory. |
| FE-TECH-5 | API types are generated from `/openapi.json` (no hand-written DTOs). A script `npm run gen:api` regenerates them. |
| FE-TECH-6 | Server state uses TanStack Query. Client-only UI state uses component state or a tiny store. |
| FE-TECH-7 | Forms use react-hook-form with zod schemas that mirror backend validation (section 10). |
| FE-TECH-8 | Styling with Tailwind and an accessible component set (shadcn/ui or equivalent). Design tokens in CSS variables. |
| FE-TECH-9 | Environment variables: `VITE_API_BASE` (default `/api`), `VITE_CURRENCY` (ISO code, default set by owner), `VITE_SHOW_TEST_CARDS` (default `true` in dev/demo). `.env.example` committed, no secrets. |
| FE-TECH-10 | `docker compose up` must start the `web` service and it must work end to end through the proxy. |
| FE-TECH-11 | No `any` types in application code; lint and type-check pass with zero errors. |

---

## 3. Backend Dependencies and Fallbacks

| Need | Endpoint | Status | Frontend behavior until available |
|---|---|---|---|
| Current user | `GET /auth/me` | `[READY]` | Used for session bootstrap |
| Server time for countdowns | `GET /time` | `[NEEDS BE]` | Fall back to the `Date` response header of any recent response; compute offset from it |
| Reservation status history | `GET /reservations/:id/history` | `[NEEDS BE]` | Show current status plus created/updated times only; timeline component built and feature-flagged until endpoint ships |
| Ledger pagination | `GET /deals/:id/ledger?limit&cursor` | `[NEEDS BE]` | Render the full list with client-side "show more" (slice) |
| Login rate limit headers | `Retry-After` on 429 | `[NEEDS BE]` | Show generic "try again in a few minutes" if the header is absent |
| Everything else in the API inventory | see backend handoff | `[READY]` | n/a |

**Rule:** the UI must work without the `[NEEDS BE]` items (using fallbacks) and improve automatically once they land.

---

## 4. Roles, Routes and Guards

### 4.1 Route map

| Path | Access | Screen |
|---|---|---|
| `/login` | public (redirect away if signed in) | Login |
| `/register` | public (redirect away if signed in) | Register |
| `/` | customer | Deal list |
| `/deals/:id` | customer | Deal detail and reserve |
| `/checkout/:reservationId` | customer | Checkout |
| `/my-reservations` | customer | My reservations |
| `/staff` | admin, manager | Redirects to `/staff/deals` |
| `/staff/deals` | admin, manager | Staff deal list |
| `/staff/deals/new` | admin, manager | Create deal |
| `/staff/deals/:id` | admin, manager | Staff deal detail and actions |
| `/staff/deals/:id/edit` | admin, manager (own, DRAFT) | Edit deal |
| `/staff/deals/:id/ledger` | admin, manager (own) | Ledger and reconciliation |
| `/staff/reservations` | admin, manager | Reservations list |
| `/staff/users` | admin | User management |
| `/forbidden`, `*` | any | 403 and 404 pages |

### 4.2 Guard requirements

| ID | Requirement |
|---|---|
| FE-GUARD-1 | On app start, call `GET /auth/me`. While pending show a full-page loading state (no flash of login page). |
| FE-GUARD-2 | Unauthenticated users hitting a protected route are redirected to `/login` with a `returnTo` param; after login they return there if their role allows it. |
| FE-GUARD-3 | After login, land by role: customer to `/`, admin and manager to `/staff/deals`. |
| FE-GUARD-4 | A signed-in user opening a route their role cannot access goes to `/forbidden`. Customers can never render a staff layout. |
| FE-GUARD-5 | Guards are UX only. Every mutation must still handle server 401/403/404 (section 11). |
| FE-GUARD-6 | Admin staff area shows the Users link; managers do not. |

---

## 5. Cross-Cutting Foundations

### 5.1 API client and session

| ID | Requirement |
|---|---|
| FE-API-1 | One HTTP wrapper: base `/api`, JSON in/out, `credentials: 'include'`, attaches `Idempotency-Key` when provided, parses errors into `ApiError { status, code, message, retryAfter? }`. |
| FE-API-2 | A global 401 handler clears the query cache and session state and redirects to `/login` (except on the login call itself, where 401 means bad credentials). Covers expired sessions and deactivated accounts. |
| FE-API-3 | One resource module per area (auth, deals, reservations, payments, users, ledger) exposing typed functions and TanStack Query hooks. No component calls `fetch` directly. |
| FE-API-4 | Mutations invalidate exactly the affected queries (for example reserve invalidates deal, deals list and reservations list). |
| FE-API-5 | Network failure shows a retryable error state, never a blank page. |

### 5.2 Money

| ID | Requirement |
|---|---|
| FE-MONEY-1 | All prices from the API are integers in Pakistani Rupees (PKR). One `formatMoney(amount)` helper formats using `Intl.NumberFormat` and `VITE_CURRENCY`. No component applies any division. |
| FE-MONEY-2 | Form inputs take whole rupee values (for example `1499`); values are sent as-is to the API as integers. |
| FE-MONEY-3 | Discount percent is computed from original and deal price: `round((original - deal) / original * 100)`. |
| FE-MONEY-4 | Line total = `quantity * unitPrice`. |

### 5.3 Time and countdowns

| ID | Requirement |
|---|---|
| FE-TIME-1 | A `useServerTime` hook computes `offset = serverNow - clientNow` at startup (from `GET /time`, else the `Date` header) and refreshes it every few minutes and on window focus. |
| FE-TIME-2 | A `useCountdown(targetIso)` hook returns `{ remainingMs, days, hours, minutes, seconds, isDone }` using `Date.now() + offset`. It ticks every second and stops at zero. |
| FE-TIME-3 | Hold countdown targets `reservation.expiresAt`. Go-live countdown targets `deal.goLiveAt`. End countdown targets `deal.endAt`. |
| FE-TIME-4 | When a countdown reaches zero the UI **refetches** the underlying resource and renders whatever the server says. It never assumes "expired" or "live" on its own. This matters because the expiry worker runs every 30 seconds, so a hold can still read `HELD` briefly after its timer ends. |
| FE-TIME-5 | While a hold timer has reached zero but the server still says `HELD`, show "Finalizing..." and keep refetching every 2 seconds, disabling Pay. |
| FE-TIME-6 | Timestamps shown to humans use the browser locale/timezone. Staff schedule inputs use `datetime-local` and convert to ISO UTC. |

### 5.4 Idempotency keys

| ID | Requirement |
|---|---|
| FE-IDEM-1 | A `useIdempotentAction` helper generates `crypto.randomUUID()` once per user **intent** and reuses the same key for network retries and double-clicks of that intent. |
| FE-IDEM-2 | Reserve: new key per Reserve click on a given deal and quantity; reuse while the request is in flight or retried after network error. |
| FE-IDEM-3 | Pay: new key per Pay attempt. After any `402` (declined or invalid card) the next attempt **must** use a new key because the old one is consumed. After a `202` or a network error, retrying the same intent reuses the same key. |
| FE-IDEM-4 | The submit button is disabled while its request is in flight (prevents double-submit at the source). |
| FE-IDEM-5 | Handling `422 DUPLICATE_REQUEST` (same key, different body): generate a new key and tell the user to retry. Handling `202 CONFLICT` (original still processing): poll the reservation rather than resubmitting. |

### 5.5 Feedback and states

| ID | Requirement |
|---|---|
| FE-STATE-1 | Every data screen implements four states: loading (skeletons), empty (message plus next action), error (message plus Retry), and success. |
| FE-STATE-2 | Mutations show a toast for success and failure; destructive or irreversible actions (cancel reservation, end deal, delete deal, deactivate user) require a confirm dialog. |
| FE-STATE-3 | Form errors are shown per field from client validation and from server `VALIDATION_ERROR`. |
| FE-STATE-4 | No raw error codes or stack traces are ever shown to users; use the message map (section 11). |

### 5.6 Live data without push (Must fallback)

| ID | Requirement |
|---|---|
| FE-POLL-1 | Deal list and deal detail poll every ~3 seconds while any visible deal is `LIVE` or `SOLD_OUT`, and every ~15 seconds otherwise. |
| FE-POLL-2 | Polling pauses when the tab is hidden and resumes with an immediate refetch on focus. |
| FE-POLL-3 | Polling is implemented behind one hook (`useLiveDeal`, `useLiveDeals`) so a future SSE stream replaces it without touching screens. |
| FE-POLL-4 | Checkout and pending-payment screens poll the reservation every ~2 seconds (section 7.3). |
| FE-POLL-5 | When `GET /deals/:id/events` (SSE) is available, `useLiveDeal` and `useLiveDeals` open an `EventSource` connection instead of polling. Polling remains as the automatic fallback when SSE is unavailable or the connection drops. The swap is transparent to all screens — no screen references the transport mechanism directly. |

---

## 6. Design System and Visual Requirements

| ID | Requirement |
|---|---|
| FE-UI-1 | Modern, clean, card-based design. Consistent spacing scale, radius, shadow and type scale defined as tokens. |
| FE-UI-2 | Light and dark themes via CSS variables, respecting `prefers-color-scheme` with a manual toggle persisted in `localStorage`. |
| FE-UI-3 | Two layouts: **Customer** (spacious, top navigation, consumer feel) and **Staff** (dense, left sidebar, table-first). |
| FE-UI-4 | Urgency cues on deals: stock progress bar (green, amber below 30 percent, red below 10 percent), large tabular-number countdown, "Only N left" label, subtle pulse on LIVE badge. |
| FE-UI-5 | Status badges are distinct and consistent everywhere (tables in section 9). Color is never the only signal; each badge carries text. |
| FE-UI-6 | Numbers in countdowns and money use tabular figures so layouts do not jitter. |
| FE-UI-7 | Product imagery uses `imageUrl` with a graceful placeholder on load failure. |
| FE-UI-8 | Motion is minimal and respects `prefers-reduced-motion`. |
| FE-UI-9 | Navigation shows the signed-in user name, role badge and a logout action. |
| FE-UI-10 | Brand name "DealDrop" and a simple wordmark in the header. |

---

## 7. Screen Requirements

Each screen lists purpose, data, UI, actions, states, errors and acceptance criteria.

### 7.1 Login (`/login`)

- **Data/API:** `POST /auth/login`. `[READY]`
- **UI:** email, password (show/hide), submit, link to register. A "Demo accounts" helper (admin, manager, customer, password `password123`) shown when `VITE_SHOW_TEST_CARDS` is true, with click-to-fill.
- **Validation:** email format, password required.
- **States/errors:**
  - `401 INVALID_CREDENTIALS`: "Email or password is incorrect."
  - `403` (deactivated account or origin issue): "This account is deactivated or access is blocked."
  - `429 RATE_LIMITED`: show message and disable submit; if `Retry-After` exists show a live countdown.
  - Network error: retry message.
- **Acceptance:** each seeded role logs in and lands on the right area; logging in while already signed in redirects away; `returnTo` honored.

### 7.2 Register (`/register`)

- **API:** `POST /auth/register`, then login automatically (or redirect to login). `[READY]`
- **UI:** name, email, password, confirm password.
- **Validation:** name 1-100, valid email, password 8-72 chars, confirmation matches.
- **Errors:** `409 CONFLICT` shows "That email is already registered."
- **Acceptance:** new account is a customer and lands on `/`.

### 7.3 Customer: Deal List (`/`)

- **API:** `GET /deals` (customers never receive drafts). `[READY]`
- **UI:** page header, filter chips (All, Live, Upcoming, Sold out, Ended), responsive card grid.
- **Card content:** image, title, original price struck through, deal price, discount percent, status badge, per-customer limit, stock bar with "N left" (live), go-live countdown (scheduled), "Sold out" or "Ended" treatment, CTA (View deal).
- **Sorting:** Live first, then Scheduled by soonest go-live, then Sold out, then Ended.
- **Behavior:** polling per FE-POLL-1; when a scheduled deal's countdown hits zero, refetch and show whatever status the server returns.
- **States:** skeleton cards, empty ("No deals right now"), error with retry.
- **Acceptance:** countdowns match the server clock; a deal going live from the worker updates without manual reload; sold-out deals cannot be reserved from the card.

### 7.4 Customer: Deal Detail (`/deals/:id`)

- **API:** `GET /deals/:id`, `GET /reservations?dealId=` (to compute the customer's current usage), `POST /deals/:dealId/reservations`. `[READY]`
- **UI:** large image, title, description, prices and discount, status badge, stock bar, per-customer limit, hold duration ("You'll have 10 minutes to pay"), start and end times, countdown (go-live if scheduled, end if live).
- **Reserve panel:** quantity stepper bounded by `min(perCustomerLimit - alreadyUsed, availableStock)`; shows line total; Reserve button.
- **Customer usage:** show "You hold/own N of M allowed" derived from own reservations in `HELD`, `PAYMENT_PENDING`, `CONFIRMED`.
- **Button states:** disabled with explanation when not live, sold out, limit reached, or request in flight.
- **After success (`201`):** navigate to `/checkout/:reservationId`.
- **Errors:** map `SOLD_OUT`, `DEAL_NOT_LIVE`, `INSUFFICIENT_STOCK`, `LIMIT_REACHED` to inline messages and refresh the deal; `422`/`202` per FE-IDEM-5.
- **Acceptance:** double-clicking Reserve creates exactly one reservation; limit and stock bounds enforced in UI and still handled when the server disagrees.

### 7.5 Customer: Checkout (`/checkout/:reservationId`)

- **API:** `GET /reservations/:id` (poll), `POST /reservations/:id/pay`, `POST /reservations/:id/cancel`. `[READY]`
- **UI:** order summary (image, title, quantity, unit price, total), **hold countdown** (prominent), card number input, Pay button, Cancel button, and (when `VITE_SHOW_TEST_CARDS`) a "Test cards" helper with click-to-fill for the four outcomes.
- **Card input:** formats as `#### #### #### ####`, digits only, sends digits without spaces or with spaces (backend strips them). Full card number is never logged, stored or kept in state after submit.
- **Guards:** only the reservation owner can view (server returns 404 otherwise; show not-found). Redirect to the deal or my reservations if status is not payable (`CONFIRMED`, `CANCELLED`, `EXPIRED`).
- **UI state machine (see 7.5.1):** idle, submitting, pending (202), confirmed, declined, expired.
- **Acceptance:** all four test cards behave per table in 7.5.1; Pay cannot be double-submitted; countdown uses server offset; refresh during pending resumes the processing view.

#### 7.5.1 Payment result handling (Must)

| Card | API result | UI result |
|---|---|---|
| `4242 4242 4242 4242` | `200`, reservation `CONFIRMED` | Success screen: order confirmed, summary, links to My reservations and Deals |
| `4000 0000 0000 0002` | `402 PAYMENT_FAILED`, reservation back to `HELD` | Inline error "Payment was declined", stay on checkout, enable retry with a **new key** while the hold lasts |
| `4000 0000 0000 0119` | `202`, reservation `PAYMENT_PENDING` | Processing view: spinner, "Do not pay again or close this page", poll `GET /reservations/:id` every ~2 s |
| any other number | `402 INVALID_CARD`, back to `HELD` | Inline field error "That card number isn't valid", retry allowed |
| decline while hold expired | `400 HOLD_EXPIRED`, reservation `EXPIRED` | "Your hold expired and the units were released" with link back to the deal |

**Processing view resolution (poll result):**

| Reservation status | UI |
|---|---|
| `PAYMENT_PENDING` | Keep waiting. Never display failure. Expect resolution within about 30 seconds (mock 15 s plus worker poll 15 s). After ~60 s show a reassurance note ("Still confirming with the payment provider"), still no failure message. |
| `CONFIRMED` | Success screen |
| `HELD` | "Payment didn't go through. You can try again." Reset to idle with a new key. |
| `EXPIRED` | Expired message |

**Pay request status mapping** also covers: `400 INVALID_STATE` (reservation not payable: refetch and redirect accordingly), `404` (not found), `422 DUPLICATE_REQUEST`, `401` (global handler).

### 7.6 Customer: My Reservations (`/my-reservations`)

- **API:** `GET /reservations` (own only), `GET /reservations/:id/history` `[NEEDS BE]`, `POST /reservations/:id/cancel`.
- **UI:** status filter tabs (All, Active, Confirmed, Cancelled/Expired), list of cards or table rows: deal image and title, quantity, total, status badge, created time.
- **Actions by status:**

| Status | Actions |
|---|---|
| `HELD` | Hold countdown, Pay (to checkout), Cancel (confirm dialog) |
| `PAYMENT_PENDING` | "Processing payment" indicator, link to processing view, **no cancel** |
| `CONFIRMED` | View only |
| `CANCELLED` | View only |
| `EXPIRED` | View only, link to the deal |

- **Status history:** expandable timeline per reservation showing each transition (from, to, time, actor "You" or "System"). Until the endpoint exists, show created and last updated times only.
- **Acceptance:** cancelling a hold updates the list and deal stock; the page never shows another user's reservation; empty state links to deals.

### 7.7 Staff: Layout and Deal List (`/staff/deals`)

- **API:** `GET /deals` (all statuses for staff), optional `?status=`. `[READY]`
- **UI:** sidebar (Deals, Reservations, Users for admin), table with title (thumbnail), status badge, stock (available / initial), prices, go-live, end, owner, actions.
- **Filters:** status tabs, "My deals" toggle (default on for managers; filters `ownerId === me.id`), search by title.
- **Row actions** (visible only where allowed, see 7.9 table): View, Edit, Schedule, Unschedule, End, Delete, Ledger.
- **Primary action:** "New deal".
- **Acceptance:** managers see other managers' deals read-only with no edit actions; admin sees all and can act on any.

### 7.8 Staff: Deal Form (`/staff/deals/new`, `/staff/deals/:id/edit`)

- **API:** `POST /deals`, `PATCH /deals/:id`. `[READY]`
- **Fields:** title, description, image URL (with preview), original price, deal price, initial stock, per-customer limit, hold duration (entered in minutes, sent as seconds).
- **Live helpers:** computed discount percent, warning if limit exceeds stock.
- **Edit mode:** loads the deal; only editable when `DRAFT` and the user owns it or is admin. Otherwise show read-only with explanation ("Deals can only be edited before scheduling").
- **Submit:** creates a DRAFT; then offer "Schedule now" shortcut.
- **Errors:** `VALIDATION_ERROR` per field, `400 INVALID_STATE`, `403`, `404`.
- **Acceptance:** `dealPrice >= originalPrice` blocked client-side and server-side messages displayed; prices round-trip correctly in cents.

### 7.9 Staff: Deal Detail and Lifecycle Actions (`/staff/deals/:id`)

- **API:** `GET /deals/:id`, `POST /deals/:id/schedule`, `/unschedule`, `/end`, `DELETE /deals/:id`, `POST /deals/:id/adjust-stock`, `GET /reservations?dealId=`. `[READY]`
- **UI:** summary header (status badge, lifecycle stepper Draft, Scheduled, Live, Sold out, Ended with the current step highlighted), key stats (stock, reserved, confirmed, sold), schedule info with live countdown, recent reservations table, link to Ledger.
- **Action availability (Must):**

| Status | Owner manager | Admin | Others |
|---|---|---|---|
| `DRAFT` | Edit, Schedule, Delete | Edit, Schedule, Delete | View only |
| `SCHEDULED` | Unschedule | Unschedule | View only |
| `LIVE` | End | End, Adjust stock | View only |
| `SOLD_OUT` | End | End, Adjust stock | View only |
| `ENDED` | none | none | View only |

- **Schedule dialog:** `goLiveAt` and `endAt` pickers; client rules: go-live in the future, end after go-live; shows both in local time and UTC.
- **Adjust stock dialog (admin):** signed integer delta (non-zero), required reason (1-500 chars), shows resulting stock preview; blocks result below zero; server `INSUFFICIENT_STOCK` handled.
- **Confirm dialogs:** End (explains held units will be released) and Delete.
- **Acceptance:** UI transitions mirror the server state machine; after each action the deal refetches; a Draft goes to Live to Ended entirely from the UI.

### 7.10 Staff: Reservations (`/staff/reservations`)

- **API:** `GET /reservations` with `?dealId`, `?status`. `[READY]` Server already scopes by role (admin all, manager own deals).
- **UI:** table with reservation id (short), customer name and email, deal, quantity, total, status badge, created, expires. Filters by deal and status.
- **Read-only:** staff cannot reserve, pay or cancel.
- **Acceptance:** manager sees only own-deal reservations; admin sees all.

### 7.11 Staff: Ledger and Reconciliation (`/staff/deals/:id/ledger`)

- **API:** `GET /deals/:id/ledger` (with `limit`/`cursor` once available), `GET /deals/:id/reconciliation`. `[READY]` / `[NEEDS BE]` for cursor.
- **Reconciliation card (top):** initial stock, current available stock, total delta, expected stock, **balanced indicator** (green check or red alert), and a breakdown table by entry type rendered generically (do not hard-code type names).
- **Ledger table:** time, type chip, quantity, signed delta (green positive, red negative, grey zero), reason, actor (name or "System"), reservation link (none for admin adjustments).
- **Type chips:** `RESERVE`, `RELEASE`, `EXPIRE`, `CONFIRM`, `ADMIN_ADJUSTMENT`, plus an "Unknown" fallback.
- **Behavior:** refresh button; optional auto-refresh while a load test runs; load-more.
- **Acceptance:** after a load test the card shows balanced; a deal with unbalanced data shows an obvious failure state.

### 7.12 Admin: Users (`/staff/users`)

- **API:** `GET /users`, `POST /users`, `PATCH /users/:id`. `[READY]`
- **UI:** table (name, email, role badge, active/deactivated, created), search, role filter.
- **Create staff dialog:** name, email, password (8-72), role `ADMIN` or `DEAL_MANAGER` only (no CUSTOMER).
- **Row actions:** Change role (select), Deactivate/Reactivate (confirm dialog explaining that all sessions end immediately), Edit name.
- **Self-protection:** the signed-in admin's row has role and activation controls disabled with a tooltip (server returns 403 for own account).
- **Errors:** `409 CONFLICT` email taken, `403`, `404`.
- **Acceptance:** after deactivation the affected user's next request returns 401 and they land on login; deactivated users are visually marked.

### 7.13 Shared pages

| Page | Requirement |
|---|---|
| 403 `/forbidden` | Explains lack of permission, link to the user's home area. |
| 404 `*` | Friendly not-found with link home. |
| Global error boundary | Catches render errors, shows reload option, never a blank page. |
| Session-expired state | Redirect to login with a toast "Your session ended. Please sign in again." |

---

### 7.14 Customer: Waitlist (`/deals/:id` — sold-out panel + `/my-reservations` — waitlist tab)

- **API:** `POST /deals/:id/waitlist`, `DELETE /deals/:id/waitlist`, `GET /deals/:id/waitlist/position`. `[NEEDS BE]`
- **Entry point — deal detail panel:** when the deal is `SOLD_OUT` and the customer has no active reservation, show a "Join waitlist" button in place of the Reserve panel. If already on the waitlist show position, total waiting, and a "Leave waitlist" link.
- **Offer state:** when `status === OFFERED`, show a prominent offer panel with a countdown to `offerExpiresAt` and a "Reserve now" primary button. Clicking Reserve runs the normal reserve flow — no special API path required.
- **My reservations — waitlist tab:** an additional "Waitlist" tab showing all deals the customer is waiting on (position, status, deal image and title). Active offers are highlighted with an urgent countdown.
- **Polling:** poll `GET /deals/:id/waitlist/position` every 10 s while the deal detail is open and the customer is `WAITING`. Switch to every 2 s when status is `OFFERED`. SSE event `waitlist.offered` replaces this poll when available (FE-POLL-5).
- **States:** not on waitlist → Join button; WAITING → position + Leave; OFFERED → offer panel with countdown; EXPIRED → "Your offer expired" with rejoin option; CONVERTED → hidden (they have a reservation).
- **Errors:** `400 INVALID_STATE` (deal not SOLD_OUT) → show deal status message; `400 LIMIT_REACHED` → "You already have units for this deal."
- **Acceptance:** joining shows position immediately; offer panel appears without reload when SSE delivers `waitlist.offered`; countdown uses server offset; Reserve from offer creates exactly one reservation.

---

### 7.15 Staff: Deal Analytics (`/staff/deals/:id/analytics`)

- **API:** `GET /deals/:id/analytics?from=&to=`. `[NEEDS BE]`
- **Access:** admin or owner manager. Link appears on the deal detail page alongside the Ledger link.
- **UI:** date-range picker (from / to in `datetime-local`, default to deal lifetime), then a stats grid:

| Metric | Display |
|---|---|
| Total reservations | Plain number |
| Confirmed | Number + conversion rate percent |
| Cancelled | Number |
| Expired holds | Number + expired-hold rate percent |
| Payment failures | Number + failure rate percent |
| Time to sell out | Duration string ("2 min 22 s") or "Not sold out" |
| Avg hold used | Duration string |
| Waitlist conversions | Number (hidden when 0 and waitlist not built) |
| Revenue confirmed | Formatted PKR |
| Revenue potential | Formatted PKR |

- **Date range:** changes trigger a refetch. Default shows the full deal lifetime. Presets: "Last hour", "Today", "All time".
- **States:** loading skeleton (grid of placeholder cards), empty (no reservations in range), error with retry.
- **Acceptance:** after the load test the numbers match the ledger count; changing the date range refetches without a full page reload; rates are shown as percentages (multiply by 100 before display).

---

## 8. Component Inventory (Must)

| Component | Purpose |
|---|---|
| `AppShell`, `CustomerLayout`, `StaffLayout` | Layouts with nav, user menu, theme toggle |
| `RouteGuard` (`RequireAuth`, `RequireRole`) | Guards |
| `DealCard`, `DealGrid`, `DealStatusBadge` | Customer deal display |
| `StockBar` | Remaining stock with color thresholds |
| `Countdown` | Server-synced countdown with size variants |
| `Money` | Formatted price with optional strike-through |
| `QuantityStepper` | Bounded quantity input |
| `ReservationCard`, `ReservationStatusBadge`, `StatusTimeline` | Reservation display and history |
| `CardNumberInput` | Formatted card input |
| `TestCardsHelper` | Click-to-fill test cards (gated by env flag) |
| `PaymentResult` (success, declined, processing, expired) | Checkout outcomes |
| `DataTable` (sortable, empty, loading) | Staff tables |
| `DealForm`, `ScheduleDialog`, `AdjustStockDialog` | Staff deal workflows |
| `LifecycleStepper` | Deal state visualization |
| `LedgerTable`, `LedgerTypeChip`, `ReconciliationCard` | Ledger views |
| `UserTable`, `CreateStaffDialog`, `RoleSelect` | Admin users |
| `ConfirmDialog`, `Toaster`, `EmptyState`, `ErrorState`, `Skeletons` | Feedback primitives |

---

## 9. Status Mapping Tables

### 9.1 Deal status

| Status | Badge | Customer sees | Customer can reserve |
|---|---|---|---|
| `DRAFT` | Gray | Never (staff only) | No |
| `SCHEDULED` | Blue | "Starts in ..." countdown | No |
| `LIVE` | Green, subtle pulse | Stock bar, end countdown | Yes |
| `SOLD_OUT` | Red | "Sold out" | No (may regain stock if holds release) |
| `ENDED` | Muted gray | "Ended" | No |

### 9.2 Reservation status

| Status | Badge | Meaning to the user |
|---|---|---|
| `HELD` | Amber | Units reserved for you until the timer ends |
| `PAYMENT_PENDING` | Blue with spinner | Payment is being confirmed |
| `CONFIRMED` | Green | Order confirmed |
| `CANCELLED` | Gray | You cancelled |
| `EXPIRED` | Muted red | Hold ran out; units released |

### 9.3 User role and active state

`ADMIN` (purple), `DEAL_MANAGER` (indigo), `CUSTOMER` (gray); deactivated users show a red "Deactivated" tag.

---

## 10. Client Validation Rules (mirror backend)

| Field | Rule |
|---|---|
| Email | Valid format, lowercased |
| Password (register, create staff) | 8-72 characters |
| Name | 1-100 characters |
| Deal title | 1-200 characters |
| Deal description | 1-2000 characters |
| Image URL | Valid URL |
| Original price, deal price | Positive; `dealPrice < originalPrice` |
| Initial stock, per-customer limit, hold duration | Positive integers |
| Reservation quantity | Positive integer within stock and remaining limit |
| Schedule `goLiveAt` | In the future |
| Schedule `endAt` | After `goLiveAt` |
| Stock adjust delta | Non-zero integer; resulting stock not below zero |
| Stock adjust reason | 1-500 characters |
| Card number | Digits (spaces allowed in display); outcome decided by backend, so UI does not pre-reject non-test cards |
| `:id` route params | Valid UUID, else show not-found without calling the API |

Server `VALIDATION_ERROR` messages are always displayed even if client validation passed.

---

## 11. Error Handling Matrix (Must)

| Code | HTTP | User message | Extra behavior |
|---|---|---|---|
| `INVALID_CREDENTIALS` | 401 | "Email or password is incorrect." | Stay on login |
| `UNAUTHORIZED` | 401 | "Please sign in again." | Global redirect to login |
| `FORBIDDEN` | 403 | "You don't have permission to do that." | Toast or `/forbidden` |
| `NOT_FOUND` | 404 | "We couldn't find that." | Not-found view |
| `RATE_LIMITED` | 429 | "Too many attempts. Try again in a few minutes." | Disable submit; countdown if `Retry-After` |
| `VALIDATION_ERROR` | 400 | Field-level messages | Map to form fields |
| `INVALID_STATE` | 400 | "That action isn't available for the current status." | Refetch resource |
| `SOLD_OUT` | 400 | "This deal is sold out." | Refetch deal |
| `DEAL_NOT_LIVE` | 400 | "This deal isn't live right now." | Refetch deal |
| `INSUFFICIENT_STOCK` | 400 | "Not enough units left. Try a smaller quantity." | Refetch deal |
| `LIMIT_REACHED` | 400 | "You've reached the per-customer limit for this deal." | Refetch reservations |
| `HOLD_EXPIRED` | 400 | "Your hold expired and the units were released." | Link to the deal |
| `PAYMENT_FAILED` | 402 | "Payment was declined. You can try again while your hold lasts." | New key for retry |
| `INVALID_CARD` | 402 | "That card number isn't valid." | New key for retry |
| `DUPLICATE_REQUEST` | 422 | "That request conflicts with an earlier one. Please try again." | New key |
| `CONFLICT` | 409 | "That already exists." (register) | Field error |
| `CONFLICT` / processing | 202 | "Your request is still being processed." | Poll |
| Pay timeout | 202 | "Payment is processing. Don't pay again." | Processing view |
| `INTERNAL_ERROR` / 5xx | 500+ | "Something went wrong on our side. Please try again." | Retry button |
| Network failure | n/a | "Can't reach the server. Check your connection." | Retry button |

---

## 12. Accessibility and Responsiveness

| ID | Requirement |
|---|---|
| FE-A11Y-1 | All inputs have labels; errors are associated via `aria-describedby`; focus moves to the first invalid field on submit. |
| FE-A11Y-2 | Fully keyboard operable, visible focus ring, dialogs trap focus and restore it on close. |
| FE-A11Y-3 | Countdowns expose an accessible text equivalent and do not announce every second (use periodic `aria-live` updates, for example at 60, 30, 10 seconds). |
| FE-A11Y-4 | Color contrast meets WCAG AA in both themes; status is never conveyed by color alone. |
| FE-A11Y-5 | Toasts use `role="status"`/`alert` appropriately. |
| FE-RESP-1 | Customer screens work from 360 px width; deal grid collapses to one column; checkout is single column on mobile. |
| FE-RESP-2 | Staff tables scroll horizontally or collapse to stacked rows on small screens; sidebar becomes a drawer. |
| FE-RESP-3 | No horizontal page scroll at any supported width. |

---

## 13. Testing Requirements

### 13.1 Unit tests (Vitest + Testing Library)

- `formatMoney`, major-to-minor conversion, discount calculation.
- `useCountdown` and `useServerTime` with a mocked offset and fake timers.
- Error mapper (every code in section 11).
- Idempotency helper: same key on retry, new key after 402, new key per new intent.
- Pay result component for each outcome (success, declined, processing, expired).
- Route guard behavior per role.
- Deal action availability matrix (section 7.9) as a pure function.

### 13.2 End-to-end tests (Playwright, against the running stack)

| Test | Verifies |
|---|---|
| Login as each seeded role | Landing area, guard behavior |
| Customer blocked from `/staff/*` | FE-GUARD-4 |
| Reserve then pay with `4242...` | Happy path, CONFIRMED |
| Reserve then pay with `4000...0002`, then retry with `4242...` | Decline then new-key retry |
| Reserve then pay with invalid card | `INVALID_CARD` handling |
| Reserve then pay with `4000...0119` | Processing view then CONFIRMED without showing failure |
| Double-click Reserve | Exactly one reservation |
| Cancel a hold | Stock returns, status `CANCELLED` |
| Hold expiry | Timer hits zero, UI refetches, shows `EXPIRED` |
| Manager creates, schedules and watches a deal go live | Staff lifecycle |
| Admin adjusts stock, deal flips status | Adjust dialog |
| Admin deactivates a user | That user is ejected on next action |
| Ledger reconciliation after actions | Balanced indicator |

### 13.3 Manual checklist

Responsive pass at 360, 768, 1280; dark mode pass; keyboard-only pass of login, reserve and pay.

---

## 14. Suggested Source Structure (informative)

```
apps/web/src/
  app/            router, providers, layouts, guards
  api/            http client, generated types, resource modules
  features/
    auth/         login, register, session
    deals/        customer list/detail, staff list/form/detail, hooks
    reservations/ reserve panel, my-reservations, timeline
    payments/     checkout, card input, result states, pending poller
    users/        admin users
    ledger/       ledger table, reconciliation card
  components/     ui primitives and shared components
  hooks/          useServerTime, useCountdown, useLiveDeals, useIdempotentAction
  lib/            money, time, errors, validation schemas, status maps
  styles/         tokens.css, tailwind config
```

---

## 15. Demo Checklist Traceability (frontend side)

| Demo item | Frontend requirements |
|---|---|
| Log in as each role; show what each can and cannot do | 7.1, FE-GUARD-1 to 6, 7.7, 7.9, 7.12, FE-ROLE visibility in 7.9 table |
| Create and schedule a deal and watch it go live | 7.8, 7.9, FE-POLL-1, FE-TIME-1 to 4, 7.3 |
| Load script then zero oversell | 7.11 reconciliation card, 7.10 reservations view |
| Reconciliation balances | 7.11 |
| A hold expires and units return | FE-TIME-4, FE-TIME-5, 7.5, 7.6, 7.3 stock update |
| Declines and timeouts without stock loss | 7.5.1, FE-IDEM-3 |
| Same reserve twice gives one reservation | FE-IDEM-1 to 4, 7.4 |
| Act on another customer's reservation | Server 404 handled by 7.13 and section 11 (demo by editing the URL id) |

---

## 16. Definition of Done (Frontend)

- [ ] All screens in section 7 implemented with the four states (loading, empty, error, success).
- [ ] All four test cards produce the exact UI outcomes in 7.5.1.
- [ ] Countdowns use the server offset and refetch at zero (FE-TIME-4).
- [ ] Idempotency rules (section 5.4) verified by unit and E2E tests.
- [ ] Role visibility matrix (7.9) and route guards (section 4) verified per role.
- [ ] Error handling matrix (section 11) fully covered by the mapper tests.
- [ ] Works through the Vite proxy in dev and in `docker compose up`.
- [ ] Type-check, lint, unit tests and Playwright suite all pass.
- [ ] Responsive and accessibility checks (section 12) pass.
- [ ] README section for the frontend: setup, env vars, proxy explanation, test card helper, how to run tests.

---

## 17. Out of Scope Now (Could items only)

Virtual waiting room page, abuse-protection messaging, image upload, payment webhook from mock, two API instances.

The following **Should** items are now in scope and specified in sections 7.14 and 7.15 above:
- Waitlist UI and offer notifications (7.14)
- Real-time SSE updates — `useLiveDeal` / `useLiveDeals` upgraded behind FE-POLL-5 (section 5.6)
- Staff analytics dashboard with date filter (7.15)

---

## 18. Assumptions and Open Questions

| # | Item | Assumption until confirmed |
|---|---|---|
| 1 | Currency | `VITE_CURRENCY=PKR` (Pakistani Rupees) |
| 2 | Registration flow | Auto-login after register |
| 3 | Test cards helper | Visible when `VITE_SHOW_TEST_CARDS=true`, enabled for demo |
| 4 | Manager "my deals" | Client-side filter by `ownerId`; server enforces ownership regardless |
| 5 | `PAYMENT_PENDING` cancel | Not offered (backend only cancels `HELD`) |
| 6 | Reconciliation entry types | Rendered generically (sample shows `CANCEL`, enum says `RELEASE`) |
| 7 | UI component library | shadcn/ui on Tailwind |
| 8 | Language | English only |
