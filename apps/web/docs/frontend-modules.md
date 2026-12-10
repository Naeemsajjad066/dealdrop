# DealDrop Frontend: Module-Level Workflow

| | |
|---|---|
| **Purpose** | Build each frontend module from start to finish in a fixed, repeatable order. One module is read, built, tested and closed before the next begins. |
| **Companion docs** | `frontend-plan.md` (phases and schedule), `frontend-requirements.md` (what to build), `design.md` (how it looks), `backend-handoff.md` (API truth) |
| **How this differs from the plan** | The plan is organized by phase and calendar. This file is organized by **module**: every module lists its files, endpoints, ordered build steps, tests and a done checklist in one place. |

---

## 1. How to Use This File

1. Build modules in the order of section 3. Do not start a module before its dependencies are closed.
2. Inside a module, do the steps in order. Each step is small enough for one commit and ends with something you can check.
3. Every module follows the same eight-step shape (section 2). Steps that do not apply are marked "n/a", never skipped silently.
4. Close a module only when its done checklist is fully ticked and its tests pass.
5. Update the tracker (section 14) when a module closes.

---

## 2. The Standard Module Workflow

Every module is built with this sequence. The numbers below match the step numbers inside each module.

| Step | Name | What happens | Output |
|---|---|---|---|
| 1 | Contract | Read the endpoints and error codes the module uses; regenerate API types if the backend changed | Types available, no hand-written DTOs |
| 2 | Schemas and constants | Zod schemas, enums, label maps, query keys | `schemas.ts`, `keys.ts`, `constants.ts` |
| 3 | API functions | One typed function per endpoint using the shared HTTP client | `api.ts` |
| 4 | Hooks | Query and mutation hooks, polling, invalidation rules | `hooks.ts` |
| 5 | Components | Presentational components using the design system only | `components/` |
| 6 | Pages | Route components wiring hooks and components, with all four states (loading, empty, error, success) | `pages/` |
| 7 | Tests | Unit and component tests, then the end-to-end spec | `*.test.ts(x)`, `e2e/*.spec.ts` |
| 8 | Manual check and close | Run against the real API in the browser, run the design checklist, tick the done list, commit | Module closed |

### 2.1 Conventions that apply to all modules

| Topic | Rule |
|---|---|
| Folder layout | `apps/web/src/features/<module>/` containing `api.ts`, `hooks.ts`, `keys.ts`, `schemas.ts`, `constants.ts`, `components/`, `pages/`, `index.ts`, and tests next to the code |
| Shared client | `src/api/http.ts` (HTTP wrapper) and `src/api/schema.d.ts` (generated types) are the only shared API files. Each feature owns its own `api.ts` and `hooks.ts`. |
| No direct `fetch` | Components never call `fetch`. They call hooks. |
| Query keys | Each module exports a key factory, for example `dealKeys.list(filters)`, `dealKeys.detail(id)`. No inline string keys. |
| Naming | Hooks `useXxx`, mutations `useXxxMutation`, pages `XxxPage`, components `PascalCase`, files match the exported name |
| Styling | Design tokens and the shared components only. No raw hex, no new icons, no gradients, no emojis. |
| Errors | All server errors go through `lib/errors.ts`. Components never print raw codes. |
| States | Every page renders loading skeleton, empty state, error state with retry, and success. |
| Commits | One commit per numbered step, message format `feat(<module>): <step summary>` (for example `feat(deals): add live deal polling hooks`) |
| Branches | `fe/module-<name>`, merged with a normal merge commit when the module closes |

---

## 3. Module Map and Build Order

| Order | Module | Depends on | Phase in `frontend-plan.md` |
|---|---|---|---|
| M0 | Core and design system | none | 1, 2, 3 |
| M1 | Auth, session and app shell | M0 | 4 |
| M2 | Deals (customer) | M0, M1 | 5 |
| M3 | Reservations (reserve, list, history, cancel) | M2 | 5, 7 |
| M4 | Payments and checkout | M3 | 6 |
| M5 | Staff deals | M0, M1 | 8 |
| M6 | Staff reservations and ledger | M5 | 9 |
| M7 | Admin users | M1 | 10 |
| M8 | Resilience and integration | M2 to M7 | 11, 12, 13 |
| M9 | Waitlist (Should) | M2, M3, M8 | 14 |
| M10 | Staff analytics (Should) | M5, M6, M8 | 15 |
| M9 | Waitlist (Should) | M2, M3, M8 | 14 |
| M10 | Staff analytics (Should) | M5, M6, M8 | 15 |

```
M0 --> M1 --> M2 --> M3 --> M4
        |
        +--> M5 --> M6
        |
        +--> M7
M2..M7 --> M8 --> M9 (Should)
                M5,M6 --> M10 (Should)
```

M2 to M4 (customer) and M5 to M7 (staff) are independent after M1.

---

## 4. Module M0: Core and Design System

**Purpose:** everything that other modules reuse, built once, tested once.
**Requirement IDs:** FE-TECH-1 to 11, FE-API-1 to 5, FE-MONEY-1 to 4, FE-TIME-1 to 6, FE-IDEM-1 to 5, FE-STATE-1 to 4, FE-POLL-1 to 4, FE-UI-1 to 10, FE-A11Y, FE-RESP.

### 4.1 Files

```
src/
  api/
    http.ts                 fetch wrapper, ApiError, onUnauthorized registry
    schema.d.ts             generated from /openapi.json
  app/
    providers.tsx           QueryClientProvider, Toaster, ThemeProvider
    queryClient.ts          defaults and retry rules
  lib/
    money.ts                formatMoney, discountPercent, lineTotal
    time.ts                 offset math helpers
    errors.ts               code to message map, isApiError
    status.ts               labels, badge keys, getDealActions(deal, user)
    uuid.ts                 isUuid
  hooks/
    useServerTime.ts
    useCountdown.ts
    useIdempotentAction.ts
    usePageVisibility.ts
  components/ui/            Button, Input, Select, Textarea, Label, Badge, Card,
                            DataTable, Dialog, ConfirmDialog, Menu, Tabs, FilterChips,
                            Alert, Skeleton, EmptyState, ErrorState, PageHeader,
                            KeyValueList, ThemeToggle
  components/domain/        DealStatusBadge, ReservationStatusBadge, Countdown,
                            StockBar, Money, QuantityStepper, CardNumberInput,
                            LifecycleStepper, StatusTimeline
  styles/tokens.css
  routes/dev/KitPage.tsx    dev-only component gallery
```

### 4.2 Endpoints used

| Endpoint | Use |
|---|---|
| `GET /health` | Proxy smoke test only |
| `GET /time` (if available) | Server offset; fallback is the `Date` response header |
| `GET /openapi.json` | Type generation |

### 4.3 Build steps

1. **Scaffold and tooling.** Vite, TypeScript strict, Tailwind with semantic tokens, ESLint, Prettier, Vitest, Playwright, proxy `/api` to the API. Verify: `GET /api/health` returns ok in the browser.
2. **Tokens, fonts, theme.** `tokens.css` (light and dark from `design.md`), self-hosted Inter and mono, pre-paint theme script. Verify: toggling theme switches all tokens, no flash on reload.
3. **Type generation.** `npm run gen:api`; commit `schema.d.ts`. Verify: a typed call compiles against a generated type.
4. **HTTP wrapper.** `credentials: 'include'`, JSON, optional `Idempotency-Key`, `ApiError`, Retry-After parsing, `onUnauthorized` registry (skipped for login). Verify with a unit test using a mocked `fetch` for 200, 400, 401, 429.
5. **Pure libraries.** `money`, `time`, `errors`, `status`, `uuid`. Verify: unit tests for rounding (`19.99` becomes `1999`), every error code mapped, action matrix per role and status.
6. **Hooks.** `useServerTime`, `useCountdown`, `useIdempotentAction`, `usePageVisibility`. Verify: fake-timer tests for countdown with offset and for key reuse and regeneration.
7. **UI primitives.** Button, inputs, badge, card, table, dialogs, menu, tabs, alert, skeleton, empty and error states. Verify on `KitPage` in both themes.
8. **Domain components.** Countdown, StockBar, Money, status badges, QuantityStepper, CardNumberInput, LifecycleStepper, StatusTimeline, KeyValueList. Verify on `KitPage`.
9. **Providers and query client.** Retry rules (no retry on 4xx, one on network error), toaster, theme provider.
10. **Kit page review.** Run the design checklist (`design.md` section 15) and `check:design` script. Close M0.

### 4.4 Tests

Unit: money, countdown, idempotency, errors, status matrix, http wrapper. Component: Button loading width stability, ConfirmDialog focus trap, Countdown thresholds.

### 4.5 Done checklist

- [ ] Proxy and cookies work from the browser.
- [ ] All shared components visible and correct on `KitPage` in light and dark.
- [ ] `npm run lint`, `type-check`, `test` pass.
- [ ] `check:design` finds no gradients, blur, emojis or raw hex outside tokens.
- [ ] `KitPage` only available in development.

---

## 5. Module M1: Auth, Session and App Shell

**Purpose:** sign in, stay signed in, route by role, wrap pages in the right layout.
**Requirement IDs:** FE-GUARD-1 to 6, FE-API-2, 7.1, 7.2, 7.13, AUTH-11, AUTH-12, ROLE-3, ROLE-4.

### 5.1 Files

```
features/auth/
  api.ts            login, register, logout, me
  hooks.ts          useMe, useLoginMutation, useRegisterMutation, useLogoutMutation
  keys.ts           authKeys.me
  schemas.ts        loginSchema, registerSchema
  session.tsx       SessionProvider, useSession
  guards.tsx        RequireAuth, RequireRole, PublicOnly
  components/       LoginForm, RegisterForm, DemoAccounts, UserMenu
  pages/            LoginPage, RegisterPage, ForbiddenPage, NotFoundPage
app/
  router.tsx        full route map with placeholders
  layouts/          CustomerLayout, StaffLayout, AuthLayout
  ErrorBoundary.tsx
```

### 5.2 Endpoints

| Endpoint | Request | Success | Errors handled | Cache effect |
|---|---|---|---|---|
| `POST /auth/login` | `{ email, password }` | `200 { user }` | 400, 401 `INVALID_CREDENTIALS`, 403, 429 | Sets `authKeys.me`, redirect by role |
| `POST /auth/register` | `{ name, email, password }` | `201 { user }` | 400, 409 `CONFLICT` | Then login automatically |
| `POST /auth/logout` | none | `200` | 401 | Clear entire query cache |
| `GET /auth/me` | none | `200 { user }` | 401 | Source of session state |

### 5.3 Build steps

1. **Contract and schemas.** Confirm response types; `loginSchema` (email format, password required) and `registerSchema` (name 1 to 100, email, password 8 to 72, confirm matches).
2. **API and hooks.** Four API functions and hooks. Logout clears the cache; login primes `authKeys.me`.
3. **SessionProvider.** Bootstrap with `GET /auth/me`, full-page loading state, expose `{ user, status }`. Register the global 401 handler: clear cache, navigate to `/login`, toast "Your session ended. Please sign in again." (not on the login request).
4. **Guards.** `RequireAuth` (with `returnTo`), `RequireRole(roles)`, `PublicOnly` (redirect signed-in users away). Landing by role: customer `/`, admin and manager `/staff/deals`.
5. **Layouts.** `AuthLayout`, `CustomerLayout` (top bar, nav, user menu, theme toggle), `StaffLayout` (sidebar, drawer under 1024 px, Users link for admin only).
6. **Router.** Full route map from `frontend-requirements.md` 4.1, with placeholder pages for modules not built yet.
7. **Login page.** Form, demo-account helper behind `VITE_SHOW_TEST_CARDS`, handle 401, 403, 429 (with Retry-After countdown if present), network error.
8. **Register page.** Validation, 409 field error, auto-login on success.
9. **Shared pages.** Forbidden, not found, error boundary.
10. **Tests and close.** See 5.4.

### 5.4 Tests

| Level | Test |
|---|---|
| Unit | Guards: unauthenticated, wrong role, correct role, returnTo handling |
| Component | LoginForm error states for 401, 403, 429 |
| E2E | Login as each seeded role lands on the right area; customer visiting `/staff/deals` goes to forbidden; logout then Back does not reveal protected content; reload keeps the session; removing the cookie redirects to login |

### 5.5 Done checklist

- [ ] Three seeded roles log in and land correctly.
- [ ] Customer cannot render any staff layout or page.
- [ ] Global 401 redirect works from any page.
- [ ] Register creates a customer and signs in.
- [ ] Rate-limited login shows a clear message and disabled submit.

---

## 6. Module M2: Deals (Customer)

**Purpose:** let customers browse and inspect deals, with live stock and accurate countdowns. When the SSE endpoint is available, polling is replaced by an `EventSource` connection transparently inside `useLiveDeals` / `useLiveDeal` (FE-POLL-5).
**Requirement IDs:** 7.3, 7.4 (view portion), CX-1, CX-2, CX-7, FE-POLL-1 to 3, FE-POLL-5, FE-TIME-1 to 5, DEAL-5.

### 6.1 Files

```
features/deals/
  api.ts              listDeals, getDeal
  hooks.ts            useDeals, useDeal, useLiveDeals, useLiveDeal,
                      useDealEvents (SSE — M9 extension point)
  keys.ts             dealKeys.list(filters), dealKeys.detail(id)
  constants.ts        sort order, filter tabs
  components/customer/
                      DealCard, DealGrid, DealCardSkeleton, DealFilters,
                      DealHero, PriceBlock, DealMeta
  pages/customer/     DealListPage, DealDetailPage
```

### 6.2 Endpoints

| Endpoint | Notes | Cache |
|---|---|---|
| `GET /deals?status=` | Customers never receive drafts. Money in whole PKR. | `dealKeys.list({ status })` |
| `GET /deals/:id` | Invalid UUID returns 400, unknown 404 | `dealKeys.detail(id)` |

### 6.3 Build steps

1. **Contract.** Confirm `Deal` type fields: `status`, `availableStock`, `initialStock`, `goLiveAt`, `endAt`, `perCustomerLimit`, `holdSeconds`, prices.
2. **API and keys.** `listDeals`, `getDeal`, key factory.
3. **Polling hooks.** `useLiveDeals` and `useLiveDeal`: refetch every 3 s when any deal is `LIVE` or `SOLD_OUT`, 15 s otherwise, paused when the tab is hidden, immediate refetch on focus.
4. **Sort and filter logic.** Order Live, Scheduled (soonest first), Sold out, Ended. Tabs All, Live, Upcoming, Sold out, Ended.
5. **DealCard.** Image (4:3, placeholder on error), status badge in the text area, title, prices with discount, `StockBar` for live, `Countdown` for scheduled, "Sold out" and "Ended" treatments.
6. **DealListPage.** Header, filters, grid, skeleton, empty ("No deals right now"), error with retry.
7. **Detail components.** Hero image, price block, meta list (limit, hold time, start and end), countdown (go-live if scheduled, end if live), stock bar.
8. **DealDetailPage (read-only part).** UUID validation before fetching, 404 view, sticky side panel placeholder where M3 will add the reserve panel.
9. **Countdown completion.** At zero on a scheduled deal show "Starting..." and refetch every 2 s until the server returns `LIVE` (full resilience handling in M8).
10. **Tests and close.** See 6.4.

### 6.4 Tests

| Level | Test |
|---|---|
| Unit | Sort order function, discount and money display |
| Component | DealCard variants (live, scheduled, sold out, ended, missing image) |
| E2E | List shows seeded live and scheduled deals; a new live deal appears without reload; stock bar changes after a reservation in another session |

### 6.5 Done checklist

- [ ] Customers never see drafts.
- [ ] Countdowns use the server offset.
- [ ] Polling pauses on hidden tab and resumes on focus.
- [ ] All card variants match `design.md`.
- [ ] Loading, empty and error states exist on both pages.

---

## 7. Module M3: Reservations

**Purpose:** reserve units, manage holds, review reservation history.
**Requirement IDs:** RES-1 to 14 (UI side), 7.4 (reserve panel), 7.6, CX-3, CX-4, FE-IDEM-1 to 5.

### 7.1 Files

```
features/reservations/
  api.ts             createReservation, listReservations, getReservation,
                     cancelReservation, getReservationHistory
  hooks.ts           useReserveMutation, useMyReservations, useReservation,
                     useCancelMutation, useReservationHistory
  keys.ts            reservationKeys.list(filters), .detail(id), .history(id)
  schemas.ts         reserveSchema (quantity)
  usage.ts           computeUsage(reservations) and maxQuantity(deal, usage)
  components/
                     ReservePanel, ReservationRow, ReservationStatusBadge usage,
                     HoldCountdown, CancelReservationDialog, ReservationHistory
  pages/             MyReservationsPage
```

### 7.2 Endpoints

| Endpoint | Request | Success | Errors handled | Invalidates |
|---|---|---|---|---|
| `POST /deals/:dealId/reservations` (Idempotency-Key) | `{ quantity }` | `201 { reservation }` | `SOLD_OUT`, `DEAL_NOT_LIVE`, `INSUFFICIENT_STOCK`, `LIMIT_REACHED`, 422 `DUPLICATE_REQUEST`, 202 in-flight, 404 | deal detail, deals list, reservations list |
| `GET /reservations?dealId&status` | none | `200 { reservations }` | 400 | none |
| `GET /reservations/:id` | none | `200 { reservation }` | 404 | none |
| `POST /reservations/:id/cancel` | none | `200 { reservation }` | `INVALID_STATE`, 404 | reservations list and detail, deal detail, deals list |
| `GET /reservations/:id/history` (when available) | none | `200 { history[] }` | 404 | none |

### 7.3 Build steps

1. **Contract.** Reservation fields (`status`, `quantity`, `unitPrice`, `expiresAt`, embedded `deal`), statuses `HELD`, `PAYMENT_PENDING`, `CONFIRMED`, `CANCELLED`, `EXPIRED`.
2. **Usage logic.** `computeUsage` sums quantity of `HELD`, `PAYMENT_PENDING`, `CONFIRMED` for a deal; `maxQuantity = max(0, min(perCustomerLimit - used, availableStock))`. Unit test it.
3. **API, keys, hooks.** Reserve mutation uses `useIdempotentAction`; button disabled while in flight; on `201` navigate to `/checkout/:id`.
4. **ReservePanel.** Quantity stepper bounded by `maxQuantity`, line total, hold note ("You will have N minutes to pay"), Reserve button, explanatory banner instead of a bare disabled button (not live, sold out, limit reached).
5. **Plug into DealDetailPage.** Replace the placeholder panel from M2.
6. **Error handling.** Map each code to its message; refetch the deal and the reservation list; for 422 generate a new key; for 202 poll the reservation.
7. **MyReservationsPage.** Tabs (All, Active, Confirmed, Cancelled and expired), bordered list container, rows with status badge, `HOLD` countdown for `HELD`, Pay link to `/checkout/:id`, Cancel for `HELD` only.
8. **Cancel flow.** `CancelReservationDialog` states the consequence; mutation then invalidation; toast.
9. **History timeline.** Expandable section using `GET /reservations/:id/history`; if the endpoint is missing, show created and updated times only (single constant switches the behavior).
10. **Tests and close.** See 7.4.

### 7.4 Tests

| Level | Test |
|---|---|
| Unit | `computeUsage` and `maxQuantity` edge cases (limit reached, stock lower than limit, zero) |
| Component | ReservePanel states (normal, limit reached, sold out, not live, in flight); no cancel action for `PAYMENT_PENDING` |
| E2E | Double-click Reserve creates exactly one reservation; limit reached message; cancel returns stock on the deal page; another user's reservation URL shows not found |

### 7.5 Done checklist

- [ ] One user intent equals one idempotency key; double-click is safe.
- [ ] Quantity bounds enforced client-side and server errors still handled.
- [ ] Cancel updates list and deal stock without reload.
- [ ] History or its fallback renders correctly.
- [ ] Customers can never see another user's reservation.

---

## 8. Module M4: Payments and Checkout

**Purpose:** pay for a hold, handle every outcome, never show failure for a pending payment.
**Requirement IDs:** PAY-9 to 12, 7.5, 7.5.1, FE-IDEM-3, FE-TIME-4, FE-TIME-5, CX-5.

### 8.1 Files

```
features/payments/
  api.ts              payReservation
  hooks.ts            usePayMutation, useCheckoutReservation (polling)
  keys.ts             (uses reservationKeys)
  schemas.ts          cardSchema
  checkoutMachine.ts  state reducer: idle, submitting, pending, confirmed, declined, expired
  cardFormat.ts       formatCardNumber, digitsOnly, last4 helper (display only)
  components/
                      CheckoutSummary, PaymentPanel, PaymentProcessing,
                      PaymentSuccess, PaymentDeclined, PaymentExpired,
                      TestCardsHelper
  pages/              CheckoutPage
```

### 8.2 Endpoint

| Endpoint | Request | Responses and UI mapping |
|---|---|---|
| `POST /reservations/:id/pay` (Idempotency-Key) | `{ cardNumber }` | `200` confirmed: success view. `202` payment in progress: processing view. `402 PAYMENT_FAILED`: inline decline, reservation back to `HELD`. `402 INVALID_CARD`: inline field error. `400 HOLD_EXPIRED`: expired view. `400 INVALID_STATE`: refetch and redirect. `422`: new key and retry message. `404`: not found. |

Invalidates: reservation detail and list, deal detail, deals list.

### 8.3 Build steps

1. **Contract.** Confirm pay responses and statuses; `PAYMENT_PENDING` exists on reservation.
2. **Card helpers.** Format to groups of four, digits only, max length; unit tests. Card value lives only in the form and is cleared after submit.
3. **Checkout state machine.** Pure reducer with states `idle`, `submitting`, `pending`, `confirmed`, `declined`, `expired`, and events from API results and poll results. Unit test every transition.
4. **Reservation polling hook.** `useCheckoutReservation(id)`: fetch once; poll every 2 s while status is `PAYMENT_PENDING` or while the hold timer is at zero and status is still `HELD`; after 90 s of pending reduce to 10 s.
5. **Pay mutation.** Uses `useIdempotentAction`: same key on network retry, new key after any 402 and for any new attempt. Button disabled while submitting.
6. **CheckoutPage layout.** Two columns per `design.md` 10.4: order summary left, payment panel right (single column on mobile, payment first). Hold countdown in hero size.
7. **Result views.** Processing ("Confirming your payment", warning not to pay again, reassurance line after 60 s), success (plain, with reference and links), declined banner (field value kept), expired (link back to the deal).
8. **Guards and edge cases.** Redirect when reservation is `CONFIRMED`, `CANCELLED` or `EXPIRED`; resume processing view if the page loads while `PAYMENT_PENDING`; hold timer at zero shows "Finalizing..." and disables Pay; server `HOLD_EXPIRED` overrides the local timer.
9. **TestCardsHelper.** Collapsible dashed block with four cards and a "Use" button, gated by `VITE_SHOW_TEST_CARDS`.
10. **Cancel from checkout.** Reuse `CancelReservationDialog` from M3 (only while `HELD`).
11. **Tests and close.** See 8.4.

### 8.4 Tests

| Level | Test |
|---|---|
| Unit | Card formatting; checkout reducer transitions; key regeneration after 402 |
| Component | Each result view renders correct copy; Pay disabled while submitting and when finalizing |
| E2E | `4242...` confirmed; `4000...0002` decline then retry with `4242...` succeeds; invalid card message and retry; `4000...0119` shows processing for up to ~30 s, then success, and the word "failed" never appears; double-click Pay sends one request |

### 8.5 Done checklist

- [ ] All four card outcomes match the table in `frontend-requirements.md` 7.5.1.
- [ ] Pending payment is never shown as failure.
- [ ] Card number never logged, cached or kept after submit.
- [ ] Refreshing during pending resumes the processing view.
- [ ] Countdown uses server time and refetches at zero.

---

## 9. Module M5: Staff Deals

**Purpose:** managers and admins create and run deals through their whole lifecycle.
**Requirement IDs:** 7.7 to 7.9, DEAL-1 to 12, STAFF-1, STAFF-2, STAFF-6.

### 9.1 Files

```
features/deals/ (extends M2)
  api.ts              + createDeal, updateDeal, deleteDeal, scheduleDeal,
                        unscheduleDeal, endDeal, adjustStock
  hooks.ts            + useCreateDeal, useUpdateDeal, useDeleteDeal,
                        useScheduleDeal, useUnscheduleDeal, useEndDeal, useAdjustStock
  schemas.ts          dealFormSchema, scheduleSchema, adjustStockSchema
  components/staff/
                      StaffDealsTable, DealForm, ImagePreview, DiscountPreview,
                      ScheduleDialog, AdjustStockDialog, DealActionsMenu,
                      DealHeader, DealStats, RecentReservations
  pages/staff/        StaffDealsPage, DealFormPage (new and edit), StaffDealDetailPage
```

### 9.2 Endpoints

| Endpoint | Roles | Notes | Invalidates |
|---|---|---|---|
| `GET /deals` | admin, manager | All statuses; manager sees all, acts on own | list |
| `POST /deals` | admin, manager | Creates `DRAFT` | list |
| `PATCH /deals/:id` | admin, owner manager | `DRAFT` only | detail, list |
| `DELETE /deals/:id` | admin, owner manager | `DRAFT` only, `204` | list |
| `POST /deals/:id/schedule` | admin, owner manager | `{ goLiveAt, endAt }` ISO UTC | detail, list |
| `POST /deals/:id/unschedule` | admin, owner manager | back to `DRAFT` | detail, list |
| `POST /deals/:id/end` | admin, owner manager | `LIVE` or `SOLD_OUT` to `ENDED` | detail, list, reservations |
| `POST /deals/:id/adjust-stock` | admin | `{ delta, reason }` | detail, list, ledger, reconciliation |
| `GET /reservations?dealId=` | scoped | Recent reservations panel | none |

### 9.3 Build steps

1. **Contract and schemas.** Form schema with price rule `dealPrice < originalPrice`; hold minutes converted to seconds; schedule schema (go-live future, end after go-live); adjust schema (non-zero delta, reason 1 to 500).
2. **API and hooks.** All mutations with targeted invalidation as in 9.2.
3. **Action availability.** Use `getDealActions(deal, user)` from M0; add unit tests for each role and status combination.
4. **StaffDealsPage.** Table (title with thumbnail, status badge, stock, prices, times, owner), tabs, search, "My deals" toggle (default on for managers, filters by `ownerId`), row actions menu from the matrix.
5. **DealForm.** Sections Basics, Pricing, Inventory; price inputs as whole PKR integers; discount preview; image preview; edit mode only for `DRAFT` owned or admin, otherwise read-only with explanation.
6. **StaffDealDetailPage.** Header with valid action buttons, `LifecycleStepper`, key-value properties, stats, recent reservations table, ledger link (target built in M6).
7. **ScheduleDialog.** Two `datetime-local` inputs, validation, shows local and UTC, converts to ISO UTC.
8. **Lifecycle actions.** Unschedule, End (confirm states that held units are released), Delete (confirm). Toasts and invalidation.
9. **AdjustStockDialog (admin).** Delta, reason, resulting-stock preview, block below zero, handle `INSUFFICIENT_STOCK`.
10. **Tests and close.** See 9.4.

### 9.4 Tests

| Level | Test |
|---|---|
| Unit | `getDealActions` matrix; price conversion; schedule validation |
| Component | DealForm validation messages; read-only mode; AdjustStockDialog preview |
| E2E | Manager creates a draft, edits it, schedules about 60 s ahead, sees it go live, ends it; manager cannot edit another manager's deal; admin adjusts stock and status flips; delete only on draft |

### 9.5 Done checklist

- [ ] Draft to Scheduled to Live to Ended completes from the UI.
- [ ] Action availability matches `frontend-requirements.md` 7.9 for every role and status.
- [ ] Money round-trips exactly in cents.
- [ ] Server errors shown in a readable form for every action.
- [ ] Managers see other managers' deals read-only.

---

## 10. Module M6: Staff Reservations, Ledger and Reconciliation

**Purpose:** let staff see who reserved what and prove stock balances.
**Requirement IDs:** 7.10, 7.11, LED-7, LED-8, STAFF-3, STAFF-4.

### 10.1 Files

```
features/reservations/ (extends M3)
  components/staff/   StaffReservationsTable, ReservationFilters
  pages/staff/        StaffReservationsPage
features/ledger/
  api.ts              getLedger, getReconciliation
  hooks.ts            useLedger (cursor aware), useReconciliation
  keys.ts             ledgerKeys.list(dealId, cursor), ledgerKeys.reconciliation(dealId)
  components/         ReconciliationCard, BreakdownTable, LedgerTable,
                      LedgerTypeChip, RefreshControls
  pages/              DealLedgerPage
```

### 10.2 Endpoints

| Endpoint | Roles | Notes |
|---|---|---|
| `GET /reservations?dealId&status` | admin all, manager own deals | Server scoped |
| `GET /deals/:id/ledger?limit&cursor` | admin, owner manager | Cursor optional until backend adds it; response `{ ledger, nextCursor }` |
| `GET /deals/:id/reconciliation` | admin, owner manager | `{ report: { initialStock, availableStock, totalDelta, expectedStock, balanced, breakdown[] } }` |

### 10.3 Build steps

1. **Contract.** Confirm ledger entry shape (`type`, `quantity`, `delta`, `reason`, `actor` nullable, `reservation` nullable) and the reconciliation report. Render types generically.
2. **API and hooks.** Ledger hook supports cursor ("load more"); if the backend returns no `nextCursor`, fall back to client-side slicing. Reconciliation hook with a manual refresh.
3. **StaffReservationsPage.** Table with short id in mono, customer, deal, quantity, total, status badge, created, expires; filters by deal and status.
4. **ReconciliationCard.** Four figures (Initial, Current, Net change, Expected) and the result: "Balanced" success badge, or "Does not balance, difference of N" in danger text.
5. **BreakdownTable.** Generated from the response without a hard-coded type list.
6. **LedgerTable.** Time, neutral type chip, quantity, signed delta colored success, danger or subtle, reason, actor or "System", reservation link; load more.
7. **RefreshControls.** Refresh button and an auto-refresh toggle every 10 s for watching a load test.
8. **Access handling.** Manager opening another manager's deal ledger gets the not-allowed page from the server response.
9. **Tests and close.** See 10.4.

### 10.4 Tests

| Level | Test |
|---|---|
| Component | ReconciliationCard balanced and unbalanced states; ledger delta coloring; unknown type chip fallback |
| E2E | After reserve, cancel, pay and an admin adjustment the card reads "Balanced"; manager cannot open another manager's ledger |

### 10.5 Done checklist

- [ ] Balanced and unbalanced states are visually unmistakable.
- [ ] Large ledgers stay responsive.
- [ ] No hard-coded ledger type list.
- [ ] Role scoping behaves as the server dictates.

---

## 11. Module M7: Admin Users

**Purpose:** admins manage staff accounts and access.
**Requirement IDs:** 7.12, AUTH-7, STAFF-5.

### 11.1 Files

```
features/users/
  api.ts              listUsers, createUser, updateUser
  hooks.ts            useUsers, useCreateUser, useUpdateUser
  keys.ts             userKeys.list
  schemas.ts          createStaffSchema, updateUserSchema
  components/         UsersTable, CreateStaffDialog, RoleSelect, UserStatusTag,
                      DeactivateDialog
  pages/              UsersPage
```

### 11.2 Endpoints

| Endpoint | Request | Errors | Invalidates |
|---|---|---|---|
| `GET /users` | none | 403 | none |
| `POST /users` | `{ name, email, password, role }` role is `ADMIN` or `DEAL_MANAGER` | 400, 403, 409 | `userKeys.list` |
| `PATCH /users/:id` | any of `{ name, role, isActive }` | 400, 403 (including own account), 404 | `userKeys.list` |

### 11.3 Build steps

1. **Contract and schemas.** Staff form: password 8 to 72, role limited to the two staff roles.
2. **API and hooks.** Standard pattern with list invalidation.
3. **UsersTable.** Name, email, role badge (neutral), active or "Deactivated" tag, created; search and role filter.
4. **CreateStaffDialog.** Validation and 409 field error ("That email is already registered.").
5. **Role change.** Inline select with a confirm dialog.
6. **Deactivate and reactivate.** Confirm dialog stating that all sessions end immediately.
7. **Self-protection.** Signed-in admin's row has role and activation disabled with a tooltip.
8. **Route protection.** Admin only; managers and customers get the forbidden page.
9. **Tests and close.** See 11.4.

### 11.4 Tests

| Level | Test |
|---|---|
| Component | Create dialog validation; own row disabled |
| E2E | Admin creates a manager who can then log in; admin deactivates a logged-in customer in a second browser profile and that customer is redirected to login on their next action |

### 11.5 Done checklist

- [ ] Only admins reach the page.
- [ ] Deactivation visibly ejects the target user.
- [ ] Cannot lock out the current admin.

---

## 12. Module M8: Resilience and Integration

**Purpose:** make the UI honest when workers lag or stop, and prove the whole system works together.
**Requirement IDs:** FE-TIME-4, FE-TIME-5, CX-2, `frontend-plan.md` phases 11 to 13.

### 12.1 Files

```
src/components/feedback/   ConnectionBanner, WorkerOfflineBanner, StuckDealBanner
src/hooks/                 useHealth (optional), useOnlineStatus
e2e/                       auth, reserve, payment, expiry, staff-deal, ledger, security specs
e2e/support/               resetAndSeed, createShortHoldDeal, loginAs helpers
docs/                      frontend README section, demo script, AI usage note entry
```

### 12.2 Build steps

1. **Go-live lag.** "Starting..." state and `DEAL_NOT_LIVE` handling in the window after a go-live timestamp.
2. **Stuck deal banner (staff).** Shown when `goLiveAt` passed by more than 30 s and the deal is still `SCHEDULED`.
3. **Expiry lag.** "Finalizing..." on checkout and My reservations until the server reports `EXPIRED`.
4. **Pay and expiry race.** Server `HOLD_EXPIRED` or `INVALID_STATE` overrides the local timer everywhere.
5. **Pending payment long tail.** After 90 s show "Still confirming" and slow polling to 10 s.
6. **Worker and connection banners.** Worker offline banner (only if `/health` exposes it), offline and API-unreachable banner with retry.
7. **Ended deal with leftover holds.** Read-only treatment until the backend release fix ships.
8. **Test support.** Re-seed and re-enqueue helper; short-hold deal creator.
9. **Playwright suite.** Seven specs from `frontend-plan.md` 16.3, using dedicated seeded customers per spec and poll-based assertions.
10. **Integration run.** `docker compose up --build` from a clean clone, then seed, then full suite; Postman parity table in `frontend-plan.md` 16.2 verified.
11. **Quality passes.** Accessibility (axe, keyboard walkthrough), responsive (360, 768, 1280), performance (lazy staff routes), design QA (`check:design`).
12. **Docs.** README section, demo script, screenshots, AI usage note entry, rehearsal twice.

### 12.3 Done checklist

- [ ] Stopping the worker during a scheduled go-live produces the documented banners, and recovery needs no reload.
- [ ] E2E suite passes from a clean stack.
- [ ] All seven demo checklist items run from the UI plus the load script.
- [ ] README, screenshots, AI usage note and demo script delivered.

---

## 13. Module M9: Waitlist (Should)

**Purpose:** let customers join a FIFO waitlist when a deal is sold out; deliver exclusive reserve offers in real time.
**Requirement IDs:** 7.14, FE-POLL-5.
**Prerequisite:** backend §16 (waitlist endpoints + worker jobs) deployed.

### 13.1 Files

```
features/waitlist/
  api.ts              joinWaitlist, leaveWaitlist, getWaitlistPosition,
                      getWaitlistStaff
  hooks.ts            useWaitlistPosition, useJoinWaitlistMutation,
                      useLeaveWaitlistMutation, useWaitlistStaff
  keys.ts             waitlistKeys.position(dealId), .staff(dealId)
  components/
                      WaitlistPanel        (sold-out deal detail panel)
                      WaitlistOfferPanel   (offer countdown + Reserve button)
                      WaitlistCard         (My reservations waitlist tab row)
                      WaitlistStaffTable   (staff view)
  pages/              (no new page — panels plug into existing pages)
```

### 13.2 Endpoints

| Endpoint | Request | Success | Errors | Invalidates |
|---|---|---|---|---|
| `POST /deals/:id/waitlist` | none | `201 { entry }` | `400 INVALID_STATE`, `400 LIMIT_REACHED`, `409` | `waitlistKeys.position` |
| `DELETE /deals/:id/waitlist` | none | `200` | `400 INVALID_STATE` | `waitlistKeys.position` |
| `GET /deals/:id/waitlist/position` | none | `200 { position, … }` | `404` | — |
| `GET /deals/:id/waitlist` (staff) | none | `200 { waitlist[] }` | `403` | — |

### 13.3 Build steps

1. **Contract.** `WaitlistEntry` fields (`position`, `status`, `offeredAt`, `offerExpiresAt`), status enum `WAITING | OFFERED | EXPIRED | CONVERTED | REMOVED`.
2. **API, keys, hooks.** `useWaitlistPosition` polls every 10 s while `WAITING`, every 2 s while `OFFERED`. Switches to SSE event `waitlist.offered` when `useDealEvents` is wired (step 5).
3. **`WaitlistPanel`.** Rendered on deal detail when `status === SOLD_OUT` and customer has no active reservation. States: not on list → Join button; `WAITING` → position + Leave; `OFFERED` → `WaitlistOfferPanel`; `CONVERTED` → hidden.
4. **`WaitlistOfferPanel`.** Prominent countdown (`offerExpiresAt`), danger color under 60 s, "Reserve now" primary button (calls existing reserve flow). Counts as one intent — idempotency key applies.
5. **SSE wiring.** Add `useDealEvents(dealId)` to `features/deals/hooks.ts`. Opens `EventSource` to `GET /deals/:id/events`. On `waitlist.offered` event: invalidate `waitlistKeys.position(dealId)`. Falls back to polling when connection fails. `useLiveDeals` / `useLiveDeal` consume `deal.updated` / `deal.live` / `deal.sold-out` / `deal.ended` events (replaces polling when SSE available).
6. **My reservations — Waitlist tab.** New tab alongside existing tabs. Fetches `GET /deals/:id/waitlist/position` per deal. Renders `WaitlistCard` rows with status and actions.
7. **Staff waitlist table.** On deal detail page (owner manager + admin only): collapsible "Waitlist" section using `useWaitlistStaff`.
8. **Tests.** Unit: polling interval switching (10 s / 2 s / SSE); Component: all panel states; Playwright: join → worker offers → offer panel appears → reserve → `CONVERTED`.

### 13.4 Tests

| Level | Test |
|---|---|
| Unit | `useWaitlistPosition` polling intervals; SSE event dispatch |
| Component | Panel states: not on list, waiting (position shown), offered (countdown), converted (hidden) |
| E2E | Join waitlist on SOLD_OUT deal; cancel another reservation; offer appears without reload; reserve from offer; entry becomes CONVERTED |

### 13.5 Done checklist

- [ ] Join and leave work correctly on a SOLD_OUT deal.
- [ ] Offer panel appears without page reload (via SSE or poll).
- [ ] Reserve from offer creates exactly one reservation; entry becomes CONVERTED.
- [ ] My reservations Waitlist tab shows all entries.
- [ ] Staff can view the waitlist on their own deals.

---

## 14. Module M10: Staff Analytics (Should)

**Purpose:** deal managers and admins review per-deal performance metrics with a date-range filter.
**Requirement IDs:** 7.15.
**Prerequisite:** backend §18 `GET /deals/:id/analytics` deployed.

### 14.1 Files

```
features/analytics/
  api.ts              getDealAnalytics(dealId, from, to)
  hooks.ts            useAnalytics(dealId, from, to)
  keys.ts             analyticsKeys.detail(dealId, from, to)
  components/
                      AnalyticsGrid        (12-metric responsive card grid)
                      MetricCard           (single stat: label, value, sub-label)
                      DateRangePicker      (from/to datetime-local + presets)
  pages/              DealAnalyticsPage    (/staff/deals/:id/analytics)
```

### 14.2 Endpoint

| Endpoint | Params | Success | Errors |
|---|---|---|---|
| `GET /deals/:id/analytics` | `?from=<ISO>&to=<ISO>` | `200 { analytics }` | `400`, `403`, `404` |

### 14.3 Build steps

1. **Contract.** Confirm analytics response shape (12 fields), rate fields are fractions (0–1) — multiply by 100 for display.
2. **API, keys, hook.** `useAnalytics(dealId, { from, to })` with `staleTime: 60s`. Refetches when `from` or `to` changes.
3. **Route and navigation.** Add `/staff/deals/:id/analytics` to router. Add "Analytics" link on deal detail page next to Ledger link — visible only when `actions.has('viewLedger')` (same access rule).
4. **`DateRangePicker`.** Two `datetime-local` inputs (from / to). Presets: "Last hour", "Today", "All time". Changing either calls `setFrom` / `setTo` which triggers hook refetch. Defaults: `from = deal.goLiveAt ?? deal.createdAt`, `to = now`.
5. **`MetricCard`.** Reusable component: large tabular number, label below, optional sub-label (e.g. percentage). Variants: neutral, success (conversion rate), danger (failure rate).
6. **`AnalyticsGrid`.** 3-column desktop, 2-column tablet, 1-column mobile. Cards: Total reservations, Confirmed + conversion %, Cancelled, Expired + expired-hold %, Payment failures + failure %, Time to sell out, Avg hold used, Waitlist conversions (hidden when 0), Revenue confirmed, Revenue potential.
7. **States.** Loading: grid of `MetricCard` skeletons. Empty ("No reservations in this period"): centered empty state inside the grid container. Error: `ErrorState` with retry.

### 14.4 Tests

| Level | Test |
|---|---|
| Unit | Rate display (fraction → percent); `timeToSellOutSeconds` → duration string; `null` → "Not sold out" |
| Component | Loading skeletons; populated grid; empty state; waitlist row hidden when 0 |
| E2E | Open analytics after reserve + pay; assert confirmed count ≥ 1; change date range to exclude the event; assert count = 0 |

### 14.5 Done checklist

- [ ] Analytics page accessible via deal detail link for owner manager and admin only.
- [ ] Date range change refetches without full page reload.
- [ ] All metrics match ledger and reservation counts after a load test.
- [ ] Waitlist conversions row hidden when count is 0.

---

## 15. Cross-Module Contracts

These are the shared touchpoints. Changing one requires updating every module that uses it.

| Contract | Owner | Consumers |
|---|---|---|
| `getDealActions(deal, user)` | M0 `lib/status.ts` | M5 table, detail and menus |
| `useIdempotentAction` | M0 | M3 reserve, M4 pay |
| `Countdown` and `useCountdown` | M0 | M2 cards and detail, M3 rows, M4 checkout, M5 detail |
| `useLiveDeal(s)` | M2 | M3 reserve panel, M5 detail, M9 waitlist panel (SSE upgrade) |
| `reservationKeys` | M3 | M4 polling and invalidation, M5 recent reservations, M6 staff list |
| `dealKeys` | M2 | M3 and M4 invalidation, M5 mutations, M9 waitlist position |
| `CancelReservationDialog` | M3 | M4 checkout |
| `lib/errors.ts` | M0 | Every module |
| Money helpers | M0 | M2, M3, M4, M5, M6, M10 |
| Session (`useSession`) | M1 | M5 (`ownerId` filter), M7 (own-row protection), guards everywhere |
| `waitlistKeys` | M9 | M9 position hook |
| `analyticsKeys` | M10 | M10 analytics hook |

### 13.1 Query invalidation summary

| Mutation | Invalidate |
|---|---|
| Reserve | deal detail, deals list, reservations list |
| Cancel reservation | reservations list and detail, deal detail, deals list |
| Pay (any result) | reservation detail and list, deal detail, deals list |
| Create, update, delete, schedule, unschedule deal | deals list, deal detail |
| End deal | deals list, deal detail, reservations, ledger, reconciliation |
| Adjust stock | deal detail, deals list, ledger, reconciliation |
| Create or update user | users list |
| Logout or global 401 | entire cache cleared |

---

## 16. Module Tracker

| Module | Branch | Steps done | Tests | Closed |
|---|---|---|---|---|
| M0 Core and design system | `fe/module-core` | 0 / 10 | | [ ] |
| M1 Auth and shell | `fe/module-auth` | 0 / 10 | | [ ] |
| M2 Deals (customer) | `fe/module-deals-customer` | 0 / 10 | | [ ] |
| M3 Reservations | `fe/module-reservations` | 0 / 10 | | [ ] |
| M4 Payments and checkout | `fe/module-payments` | 0 / 11 | | [ ] |
| M5 Staff deals | `fe/module-staff-deals` | 0 / 10 | | [ ] |
| M6 Staff reservations and ledger | `fe/module-ledger` | 0 / 9 | | [ ] |
| M7 Admin users | `fe/module-users` | 0 / 9 | | [ ] |
| M8 Resilience and integration | `fe/module-integration` | 0 / 12 | | [ ] |
| M9 Waitlist (Should) | `fe/module-waitlist` | 0 / 8 | | [ ] |
| M10 Staff analytics (Should) | `fe/module-analytics` | 0 / 7 | | [ ] |

---

## 15. Per-Module Prompt Template

Use this to start any module in your IDE assistant. Fill the bracketed parts from the module section above.

```text
Build module [MODULE NAME] in apps/web following frontend-modules.md section [N] and the standard module workflow (contract, schemas and keys, API functions, hooks, components, pages, tests, manual check).

Context documents: frontend-requirements.md ([requirement IDs]), design.md (no gradients, no emojis, no decorative icons, tokens only), backend-handoff.md ([endpoints]).

Rules:
- Folder: src/features/[module]/ with api.ts, hooks.ts, keys.ts, schemas.ts, components/, pages/.
- Use only the shared http client, shared UI components and lib helpers from M0. Do not call fetch in components.
- Implement the build steps in order; make one commit per step with message "feat([module]): <summary>".
- Every page needs loading, empty, error and success states.
- Map all server errors through lib/errors.ts.
- Write the tests listed for this module and make them pass.

Stop after each numbered step and tell me what to verify in the browser before continuing.
```
