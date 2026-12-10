# DealDrop Frontend: Build and Integration Plan

| | |
|---|---|
| **Goal** | Deliver the complete Must-level frontend (`apps/web`), integrated with the running backend, modern and free of AI-template styling, ready for the demo checklist. |
| **Inputs** | `frontend-requirements.md` (what), `design.md` (how it looks), `requirements.md` (full Must scope), `backend-handoff.md` (API truth), Postman collection (contract examples) |
| **Output** | Working SPA behind the Vite proxy, running under `docker compose up`, with unit and end-to-end tests, README section and demo script |
| **Method** | Vertical slices in dependency order. Each phase ends in something runnable and checked against named requirement IDs. |

---

## 1. Plan at a Glance

| Phase | Name | Outcome | Est. effort |
|---|---|---|---|
| 0 | Prerequisites and decisions | Backend B0 items done, decisions locked | 0.5 day (mostly backend) |
| 1 | Foundation | Scaffolded app, tooling, proxy, tokens, theme, Docker service | 0.5 day |
| 2 | Core libraries and API layer | Typed client, session, money, time, idempotency, error mapper, all unit-tested | 1 day |
| 3 | Design system components | Primitives and shared components matching `design.md` | 1 day |
| 4 | Shell, routing, guards, auth | Login, register, role-based landing | 0.5 day |
| 5 | Customer browsing and reserving | Deal list, detail, reserve | 1 day |
| 6 | Checkout and payments | All four card outcomes, pending poller | 1 day |
| 7 | My reservations and history | List, cancel, timeline | 0.5 day |
| 8 | Staff deal management | Deal table, form, detail, lifecycle actions | 1.5 days |
| 9 | Staff reservations, ledger, reconciliation | Staff read views | 0.5 day |
| 10 | Admin users | Create staff, role, deactivate | 0.5 day |
| 11 | Resilience behaviors | Go-live lag, worker-offline banners, expiry race handling, SSE upgrade in `useLiveDeal` / `useLiveDeals` | 0.5 day |
| 12 | Integration and hardening | Compose run, Playwright suite, accessibility, responsive, design QA | 1.5 days |
| 13 | Documentation and demo | README, screenshots, AI usage note, demo script | 0.5 day |
| 14 | Waitlist (Should) | Customer waitlist join/leave/offer panel, My reservations waitlist tab | 1 day |
| 15 | Staff analytics (Should) | Analytics page with date-range filter and stats grid | 0.5 day |
| | **Total (Must)** | | **about 11 working days solo** |
| | **Total (Must + Should)** | | **about 12.5 working days solo** |

**Time cut line.** The assignment window is tight. If time is short, ship in this priority order and stop wherever you must:

1. Phases 0 to 7 (customer path, payments): this is the heart of the demo.
2. Phase 8 (staff deals) and phase 9 ledger: needed for "create and schedule a deal" and "reconciliation balances".
3. Phase 10 (admin users): needed for the role demo.
4. Phases 11 to 13: resilience, tests, docs. Never skip the E2E tests for payments and duplicate reserve.
5. Phases 14 to 15 (Should): waitlist and analytics. Build only after phases 0–13 are complete.

Items you may defer without failing a Must: theme toggle polish, advanced filters, history timeline if the backend endpoint is late (fallback exists). **Phases 14–15 (Should items) are built after phase 13 and only if all phases 0–13 are green.**

---

## 2. Critical Path and Dependencies

```
Phase 0 (backend B0, decisions)
   |
Phase 1 Foundation --> Phase 2 Core libs --> Phase 3 Design system
                                                 |
                                         Phase 4 Shell + Auth
                                                 |
                  +------------------------------+---------------------------+
                  |                                                          |
          Phase 5 Customer browse/reserve                           Phase 8 Staff deals
                  |                                                          |
          Phase 6 Checkout/payments                                 Phase 9 Reservations/ledger
                  |                                                          |
          Phase 7 My reservations                                   Phase 10 Admin users
                  |                                                          |
                  +------------------------ Phase 11 Resilience ---------------+
                                                 |
                                       Phase 12 Integration + hardening
                                                 |
                                       Phase 13 Docs + demo
```

Phases 5 to 7 (customer) and 8 to 10 (staff) are independent after phase 4, so they can be reordered or split between people.

---

## 3. Working Agreements

| Topic | Rule |
|---|---|
| Branching | `main` stays runnable. One branch per phase: `fe/phase-<n>-<slug>`. Merge with a normal merge commit (history must not be squashed). |
| Commits | Small and frequent, conventional style: `feat(checkout): handle pending payment polling`. At least one commit per task group. |
| Definition of done per task | Types pass, lint passes, unit tests for logic pass, the screen is exercised manually against the real API, states (loading, empty, error) exist. |
| Real API first | Develop against the real backend through the proxy. Avoid mocking except in unit tests, so contract drift is caught immediately. |
| Contract regeneration | Run `npm run gen:api` whenever the backend changes and commit the diff. |
| Design discipline | No raw hex values, no new icons, no gradients, no emojis, one primary button per section. Check `design.md` section 15 at the end of every phase. |
| Test accounts | Use `customer@dealdrop.com` for manual flows. Reserve `customer1` to `customer49` for E2E and load tests so limits do not collide. |
| Scope control | Anything tagged Should or Could in the brief is out of scope unless every phase through 12 is green. |

---

## 4. Phase 0: Prerequisites and Decisions

**Goal:** remove everything that would block or invalidate frontend work.

### 4.1 Backend items needed first (from `requirements.md` section 12)

| ID | Backend task | Blocks | Fallback if late |
|---|---|---|---|
| BE-1 | Configurable login rate limit and `Retry-After` | Manual and E2E login testing | Restart Redis to clear counters |
| BE-2 | `GET /reservations/:id/history` | History timeline (phase 7) | Show current status and times only |
| BE-3 | `GET /time` | Accurate countdowns (phase 2) | `Date` header offset |
| BE-4 | Seed fix (go-live and end jobs, long holds) | Demo of a deal going live | Create a new deal through the UI and schedule it |
| BE-5 | Ledger `limit`/`cursor` | Large ledger (phase 9) | Client-side slicing |
| BE-6 | Confirm reconciliation breakdown type names | Ledger UI | Render types generically |
| BE-7 | `deal.end` releases HELD reservations | Correct end-of-deal behavior (phase 8 and 12) | Document as known issue |
| BE-10 (new, optional) | `/health` reports worker heartbeat status | Worker-offline banner (phase 11) | Skip the banner or infer from stuck deals |

### 4.2 Decisions to lock before coding

| Decision | Default assumption |
|---|---|
| Currency code (`VITE_CURRENCY`) | PKR (Pakistani Rupees) |
| Auto-login after register | Yes |
| Test-card helper visible in demo | Yes, behind `VITE_SHOW_TEST_CARDS` |
| Component base | shadcn/ui primitives restyled to `design.md` |
| Font | Inter variable, self-hosted |

### 4.3 Environment check (run once)

- [ ] `docker compose up --build` starts API, worker, payment mock, Postgres, Redis.
- [ ] `npm run seed` succeeds; the three seeded users can log in via Swagger at `/docs`.
- [ ] `GET /openapi.json` returns a valid spec.
- [ ] Postman collection sections 1 to 7 pass against the running stack (this proves the backend contract before the UI depends on it).

**Exit criteria:** all boxes ticked, decisions recorded in `frontend-requirements.md` section 18.

---

## 5. Phase 1: Foundation

**Goal:** an empty but correctly configured app that already talks to the API through the proxy.

### Tasks

| # | Task | Notes |
|---|---|---|
| 1.1 | Scaffold `apps/web` with Vite, React 18, TypeScript strict | Keep inside the existing monorepo workspaces |
| 1.2 | Install dependencies (below) | Pin versions |
| 1.3 | Configure Vite dev server: port 5173, strict port, proxy `/api` to `http://localhost:3000` with prefix rewrite | Proxy target from env for Docker (`http://api:3000`) |
| 1.4 | Tailwind setup with the token mapping from `design.md` section 12 | Semantic classes only |
| 1.5 | `styles/tokens.css` with light and dark variables (copy block from `design.md`) | |
| 1.6 | Self-host Inter variable and a mono font | `@fontsource-variable/inter`, mono package; `font-display: swap` |
| 1.7 | Theme bootstrap script in `index.html` that sets `data-theme` before paint | Avoids flash |
| 1.8 | ESLint, Prettier, `tsc --noEmit` scripts; forbid `any` | Add a lint rule or CI grep that blocks `gradient`, `backdrop-filter` in source |
| 1.9 | `.env.example` with `VITE_API_BASE=/api`, `VITE_CURRENCY`, `VITE_SHOW_TEST_CARDS` | |
| 1.10 | Vitest + Testing Library + jsdom config | |
| 1.11 | Dockerfile for `web` and compose entry | Dev server with proxy to `api:3000`; production build option can come later |
| 1.12 | Proxy smoke test: page calls `GET /api/health` and prints the result | Remove after verification |

**Dependencies to install**

| Group | Packages |
|---|---|
| Core | `react`, `react-dom`, `react-router-dom` |
| Data | `@tanstack/react-query`, `openapi-typescript` (dev) |
| Forms | `react-hook-form`, `zod`, `@hookform/resolvers` |
| UI | `tailwindcss`, `class-variance-authority`, `clsx`, `tailwind-merge`, Radix primitives (via shadcn), `lucide-react`, `sonner` |
| Utils | `date-fns` |
| Test | `vitest`, `@testing-library/react`, `@testing-library/user-event`, `jsdom`, `@playwright/test` |

**Acceptance:** `npm run dev` serves on 5173, `GET /api/health` through the proxy returns `{ "status": "ok" }`, a POST from the browser carries the correct `Origin` (verify in the network tab with a throwaway call), lint, type-check and test commands all run.

**IDE prompt**

```text
In the monorepo, create apps/web as a Vite + React 18 + TypeScript (strict) app. Requirements:
- Vite dev server on port 5173 with strictPort; proxy /api to process.env.VITE_PROXY_TARGET (default http://localhost:3000) with the /api prefix removed.
- Tailwind configured with semantic color names mapped to CSS variables (bg, surface, surface-subtle, surface-inset, border, border-strong, text, text-muted, text-subtle, ink, ink-contrast, accent, accent-subtle, success, warning, danger and their -subtle variants). Create src/styles/tokens.css with the light and dark values from design.md section 12. No raw hex in components.
- Self-host Inter (variable) and a mono font via fontsource; enable tabular numerals globally on elements with class "tabular".
- index.html inline script sets data-theme from localStorage or prefers-color-scheme before first paint.
- ESLint + Prettier + tsc --noEmit scripts; add an ESLint rule or script that fails if source contains "gradient" or "backdrop-filter".
- Install: react-router-dom, @tanstack/react-query, react-hook-form, zod, @hookform/resolvers, date-fns, lucide-react, sonner, class-variance-authority, clsx, tailwind-merge, vitest, @testing-library/react, @testing-library/user-event, jsdom, @playwright/test, openapi-typescript.
- Add .env.example (VITE_API_BASE=/api, VITE_CURRENCY=PKR, VITE_SHOW_TEST_CARDS=true).
- Add a Dockerfile for web and a compose service on 5173 that proxies to api:3000.
- Temporary page that fetches /api/health and prints the JSON; confirm it works, then leave it for removal in the next phase.
Do not add any decorative UI. List the files created and the npm scripts at the end.
```

---

## 6. Phase 2: Core Libraries and API Layer

**Goal:** all non-visual logic exists, typed and tested, before any screen is built.

### Tasks

| # | Task | Files |
|---|---|---|
| 2.1 | `npm run gen:api` script generating `src/api/schema.d.ts` from `/openapi.json` | `api/schema.d.ts` |
| 2.2 | HTTP wrapper: base `/api`, `credentials: 'include'`, JSON, `Idempotency-Key` option, `ApiError` parsing (`status`, `code`, `message`, `retryAfter`) | `api/http.ts` |
| 2.3 | Global 401 handling hook into router and query cache | `api/http.ts`, `app/providers.tsx` |
| 2.4 | Resource modules and Query hooks: auth, deals, reservations, payments, users, ledger | `api/*.ts` |
| 2.5 | Query client defaults (retry rules: no retry on 4xx, 1 retry on network), invalidation helpers | `app/queryClient.ts` |
| 2.6 | `lib/money.ts`: `formatMoney`, `discountPercent`, `lineTotal` | |
| 2.7 | `lib/time.ts` and `hooks/useServerTime`: offset from `/time` or `Date` header, refresh on focus | |
| 2.8 | `hooks/useCountdown(target)`: server-synced, ticks each second, returns parts and `isDone` | |
| 2.9 | `hooks/useIdempotentAction`: key per intent, reuse on retry, regenerate on 402 or new intent | |
| 2.10 | `lib/errors.ts`: code to message map from `frontend-requirements.md` section 11 | |
| 2.11 | `lib/status.ts`: deal and reservation label, badge style key, and the staff action availability matrix as a pure function `getDealActions(deal, user)` | |
| 2.12 | Zod schemas mirroring backend validation | `lib/schemas.ts` |
| 2.13 | Live polling hooks `useLiveDeals`, `useLiveDeal` (3 s live, 15 s otherwise, pause when hidden) | `hooks/` |
| 2.14 | Unit tests for 2.6 to 2.13 | `*.test.ts` |

**Tests required:** money rounding edge cases (for example `19.99` to `1999`), countdown with fake timers and offset, key reuse and regeneration rules, every error code mapped, action matrix per role and status.

**Acceptance:** `npm test` green; a throwaway script or test logs in against the live API and fetches `/deals` using the typed client.

**IDE prompt**

```text
Build the non-visual core in apps/web/src:
1) api/http.ts: fetch wrapper (base from VITE_API_BASE, credentials include, JSON), optional idempotencyKey option sent as the Idempotency-Key header, throws ApiError {status, code, message, retryAfter?} parsed from {error:{code,message}}; reads Retry-After. Expose an onUnauthorized callback registry used for global 401 handling (not for the login call).
2) npm script gen:api using openapi-typescript against http://localhost:3000/openapi.json to src/api/schema.d.ts; use generated types in resource modules (auth, deals, reservations, payments, users, ledger) with TanStack Query hooks and targeted invalidation.
3) lib/money.ts (formatMoney using Intl and VITE_CURRENCY, discountPercent, lineTotal). Money values are whole PKR integers; no major/minor conversion needed.
4) hooks/useServerTime (offset from GET /time if available else the Date response header, refresh on window focus) and hooks/useCountdown(targetIso) using Date.now()+offset, returns {remainingMs, days, hours, minutes, seconds, isDone}.
5) hooks/useIdempotentAction: one crypto.randomUUID per intent, reused for retries/double submits, regenerated after a 402 or a new intent.
6) lib/errors.ts: map every code in frontend-requirements.md section 11 to a message.
7) lib/status.ts: labels, badge keys, and a pure getDealActions(deal, user) implementing the staff action matrix.
8) lib/schemas.ts: zod schemas mirroring backend validation (section 10).
9) hooks/useLiveDeals and useLiveDeal polling (3s when live or sold out, 15s otherwise, paused when document hidden, refetch on focus).
Write Vitest unit tests for money, countdown, idempotency, errors and the action matrix. No UI in this task.
```

---

## 7. Phase 3: Design System Components

**Goal:** every shared visual component exists once, matching `design.md`, before screens use them.

### Tasks (build in this order)

| # | Component | Spec reference |
|---|---|---|
| 3.1 | Base primitives restyled from shadcn: Button (5 variants, 3 sizes, loading), Input, Label, Select, Checkbox, Switch, Textarea | design 8.1, 8.2 |
| 3.2 | Badge and status badges (deal, reservation, role) with dot variants | design 8.3 |
| 3.3 | Countdown (sizes: hero, title, inline; color thresholds; "Finalizing...") | design 8.4 |
| 3.4 | StockBar | design 8.5 |
| 3.5 | Money (price, strike-through, discount) | design 5, 8.6 |
| 3.6 | Card, DealCard, DealCardSkeleton | design 8.6 |
| 3.7 | DataTable (sticky header, row hover, empty and loading states, row action menu) | design 8.7 |
| 3.8 | Dialog, ConfirmDialog, Popover and Menu | design 8.8 |
| 3.9 | Toaster (no icons, left border colors) and inline Alert banner | design 8.8 |
| 3.10 | Tabs (underline) and FilterChips | design 8.9 |
| 3.11 | QuantityStepper, CardNumberInput | design 8.2 |
| 3.12 | LifecycleStepper, StatusTimeline, KeyValueList | design 8.10 to 8.12 |
| 3.13 | EmptyState, ErrorState (left aligned, text only), PageHeader | design 10.11 |
| 3.14 | Theme toggle | design 12 |
| 3.15 | Internal `/_kit` route (dev only) showing every component in both themes | for visual QA |

**Acceptance:** the `/_kit` page shows all components in light and dark, focus rings visible, no gradient or shadow outside menus and dialogs, tab-key walkthrough works, contrast check passes (browser dev tools or axe).

**IDE prompt**

```text
Implement the design system in apps/web/src/components following design.md exactly. Constraints: no gradients, no blur, no emojis, no decorative icons, radii max 10px, borders 1px, shadows only on dialogs/menus, semantic Tailwind colors only. Build: Button (primary ink, secondary, ghost, danger, link; sizes 32/36/40; loading spinner that does not change width), Input/Select/Textarea/Label with error styling and aria-describedby, Badge + DealStatusBadge + ReservationStatusBadge (dot for Live and Payment pending), Countdown (hero/title/inline, warning under 2 min, danger under 30 s for holds, shows "Finalizing..." when done until told otherwise), StockBar (solid fill, thresholds), Money, DealCard + skeleton (badge in text area, not over the image), DataTable (sticky header, 44px rows, empty/loading), Dialog/ConfirmDialog, Menu, Toaster (sonner restyled, no icons), Alert banner, Tabs (underline), FilterChips (6px radius, ink when selected), QuantityStepper, CardNumberInput (mono, groups of four), LifecycleStepper, StatusTimeline, KeyValueList, EmptyState, ErrorState, PageHeader, ThemeToggle. Add a dev-only route /_kit that renders all of them in both themes. Skeletons use a static fill with opacity pulse, not a moving gradient. Honor prefers-reduced-motion.
```

---

## 8. Phase 4: Shell, Routing, Guards and Auth

**Goal:** a user can sign in and land in the correct area; guards and layouts exist.

### Tasks

| # | Task |
|---|---|
| 4.1 | Router with the full route map (`frontend-requirements.md` 4.1); placeholder pages for unbuilt routes |
| 4.2 | `SessionProvider`: bootstrap with `GET /auth/me`, loading screen, `useSession` hook |
| 4.3 | `RequireAuth` and `RequireRole` guards with `returnTo` handling |
| 4.4 | `CustomerLayout` (top bar, nav, user menu, theme toggle) and `StaffLayout` (sidebar, drawer on small screens) |
| 4.5 | Login page with demo account helper, all error states (401, 403, 429, network) |
| 4.6 | Register page with auto-login |
| 4.7 | Logout action, 403 page, 404 page, global error boundary |
| 4.8 | Remove the phase 1 health page |

**Acceptance (FE-GUARD-1 to 6):** each of the three seeded roles lands correctly; a customer cannot open `/staff/*`; logging out then pressing Back does not show protected content; reload keeps the session; a deactivated session (simulate by deleting the session cookie) redirects to login with a toast.

**Tests:** guard unit tests per role; Playwright smoke: login as each role.

**IDE prompt**

```text
Implement routing, session and auth screens in apps/web. Use react-router-dom data router with the exact route map in frontend-requirements.md section 4.1 (placeholders for unbuilt pages). SessionProvider calls GET /auth/me on start with a full-page loading state; global 401 clears the query cache and redirects to /login with a toast "Your session ended. Please sign in again." (except for the login request). RequireAuth/RequireRole with returnTo; landing by role (customer "/", admin and manager "/staff/deals"). Build CustomerLayout and StaffLayout per design.md 6.3 and 10.6. Build Login (with the "Demo accounts" helper gated by VITE_SHOW_TEST_CARDS, handling 401, 403, 429 with Retry-After countdown, and network errors) and Register (client validation, 409 message, auto-login). Add logout, /forbidden, 404, and an error boundary. Remove the temporary health page. Add guard unit tests and a Playwright smoke test that logs in as admin, manager and customer.
```

---

## 9. Phase 5: Customer Browsing and Reserving

**Goal:** customers can browse deals and place a hold reliably.

### Tasks

| # | Task |
|---|---|
| 5.1 | Deal list page: filter tabs, sorting (Live, Scheduled, Sold out, Ended), polling via `useLiveDeals`, skeleton, empty, error |
| 5.2 | Scheduled card countdown to `goLiveAt`; at zero show "Starting..." and refetch every 2 s until the server returns `LIVE` (phase 11 adds worker-lag banner) |
| 5.3 | Deal detail page: image, description, price block, countdown (go-live or end), stock bar, details list, sticky reserve panel |
| 5.4 | Compute the customer's current usage from `GET /reservations?dealId=` and bound the stepper by `min(limit - used, stock)` |
| 5.5 | Reserve mutation with `useIdempotentAction`; disabled while in flight; navigate to checkout on `201` |
| 5.6 | Error handling for `SOLD_OUT`, `DEAL_NOT_LIVE`, `INSUFFICIENT_STOCK`, `LIMIT_REACHED`, `422`, `202`; refetch relevant data |
| 5.7 | Disabled-state banners ("This deal is sold out", "You reached the limit") instead of unexplained disabled buttons |
| 5.8 | UUID param validation before calling the API |

**Acceptance (FE-IDEM-1 to 4, 7.3, 7.4):** double-click Reserve produces exactly one reservation (verify through `GET /reservations` and the ledger); a deal flipping from `SCHEDULED` to `LIVE` updates the list within a few seconds; stock bar updates while another customer reserves in a second browser.

**Tests:** component test for Reserve panel bounds; Playwright: reserve with double-click then assert one reservation.

**IDE prompt**

```text
Build the customer deal list and deal detail pages per frontend-requirements.md 7.3 and 7.4 and design.md 10.2 and 10.3. Use useLiveDeals/useLiveDeal for polling. Scheduled deals show a go-live Countdown; at zero show "Starting..." and refetch every 2s until the server returns LIVE. On detail, fetch the customer's reservations for the deal and compute the maximum quantity as min(perCustomerLimit - (HELD+PAYMENT_PENDING+CONFIRMED quantity), availableStock). Reserve uses useIdempotentAction with the Idempotency-Key header, disables the button while in flight, navigates to /checkout/:id on 201, and maps SOLD_OUT, DEAL_NOT_LIVE, INSUFFICIENT_STOCK, LIMIT_REACHED, 422 and 202 per the error matrix, refetching affected queries. Show an explanatory banner instead of a bare disabled button. Validate :id as UUID before fetching. Add a component test for the quantity bounds and a Playwright test that double-clicks Reserve and asserts exactly one reservation exists.
```

---

## 10. Phase 6: Checkout and Payments

**Goal:** all four card outcomes behave exactly as specified; pending payment is never shown as failure.

### Tasks

| # | Task |
|---|---|
| 6.1 | Checkout page: order summary, hold countdown (hero), pay panel, cancel action, test-card helper |
| 6.2 | Reservation guard: redirect if status not payable (`CONFIRMED`, `CANCELLED`, `EXPIRED`) |
| 6.3 | Pay mutation: new key per attempt, new key after any 402, same key on network retry |
| 6.4 | UI state machine: `idle`, `submitting`, `pending`, `confirmed`, `declined`, `expired` |
| 6.5 | `200` result: success view (plain, no animation) |
| 6.6 | `402 PAYMENT_FAILED` and `402 INVALID_CARD`: inline banner, keep field value, allow retry |
| 6.7 | `202`: processing view; poll `GET /reservations/:id` every 2 s; resolve to confirmed, held (retry), or expired; reassurance text after 60 s; resume the processing view after page refresh when status is `PAYMENT_PENDING` |
| 6.8 | `400 HOLD_EXPIRED`, `400 INVALID_STATE`, `422`, `404` handling |
| 6.9 | Hold timer at zero: "Finalizing...", disable Pay, refetch every 2 s until the server reports `EXPIRED` |
| 6.10 | Pay click near expiry: server `HOLD_EXPIRED` takes precedence over the local timer (refetch, show expired) |
| 6.11 | `TestCardsHelper` with click-to-fill |
| 6.12 | Ensure card number is never logged, stored in query cache after submit, or kept in component state beyond the request |

**Acceptance (7.5.1 table):**

| Card | Verified outcome |
|---|---|
| `4242 4242 4242 4242` | Success view, reservation `CONFIRMED`, ledger has a `CONFIRM` entry |
| `4000 0000 0000 0002` | Inline decline, reservation back to `HELD`, retry with `4242...` succeeds with a different key |
| `4000 0000 0000 0119` | Processing view for up to about 30 s, then success; "failed" never appears while `PAYMENT_PENDING` |
| any other value | Invalid card message, retry allowed |

**Tests:** component tests for each result state; Playwright for all four cards; a test that Pay cannot be double-submitted.

**IDE prompt**

```text
Implement /checkout/:reservationId per frontend-requirements.md 7.5 and 7.5.1 and design.md 10.4. Poll GET /reservations/:id every 2s while status is PAYMENT_PENDING (and every 2s when the hold timer reaches zero but status is still HELD, showing "Finalizing..."). Pay uses useIdempotentAction: new key per attempt, new key after any 402, same key on network retries. Result handling: 200 success view; 402 PAYMENT_FAILED and INVALID_CARD inline banner with retry; 202 processing view (never show failure while PAYMENT_PENDING; after 60s add a reassurance line); resolution CONFIRMED, HELD (retry), EXPIRED. Handle 400 HOLD_EXPIRED, INVALID_STATE, 422 and 404. Redirect away when status is CONFIRMED, CANCELLED or EXPIRED. Include a Cancel reservation action with ConfirmDialog (only while HELD). Add TestCardsHelper gated by VITE_SHOW_TEST_CARDS. Never log or retain the card number after submit. Add component tests for each state and Playwright tests for the four cards and a double-click on Pay.
```

---

## 11. Phase 7: My Reservations and History

**Goal:** customers can review everything they hold or bought, cancel holds, and see how a reservation changed.

### Tasks

| # | Task |
|---|---|
| 7.1 | List page with status tabs (All, Active, Confirmed, Cancelled and expired) and bordered row container |
| 7.2 | Row content and actions by status (`HELD`: countdown, Pay, Cancel; `PAYMENT_PENDING`: processing note, no cancel; others view only) |
| 7.3 | Cancel flow with ConfirmDialog and cache invalidation of deals and reservations |
| 7.4 | History timeline: use `GET /reservations/:id/history` when available; otherwise render created and last-updated only behind a feature flag in code |
| 7.5 | Empty, loading and error states; link to deals |

**Acceptance (7.6):** cancelling a hold increases deal stock (check the deal page); another user's reservation URL shows not found; history shows each transition with actor.

**IDE prompt**

```text
Build /my-reservations per frontend-requirements.md 7.6 and design.md 10.5: tabs, a single bordered list container with rows (56px image, title, quantity and total, status badge, HELD countdown, Pay and Cancel actions; no cancel for PAYMENT_PENDING), ConfirmDialog for cancel, and an expandable History section using StatusTimeline fed by GET /reservations/:id/history. If that endpoint returns 404 or is not in the generated schema yet, fall back to showing created and updated times only (keep the code path behind a single constant). Invalidate deals and reservations queries after cancel. Add loading, empty and error states.
```

---

## 12. Phase 8: Staff Deal Management

**Goal:** a manager can take a deal from Draft to Live to Ended using only the UI; an admin can also adjust stock.

### Tasks

| # | Task |
|---|---|
| 8.1 | Staff deals table: status tabs, "My deals" toggle (default on for managers via `ownerId === me.id`), search, row actions from `getDealActions` |
| 8.2 | Deal form (create and edit) with zod, whole-PKR price inputs, hold minutes to seconds, image preview, discount preview, section layout per design 10.8 |
| 8.3 | Edit mode restricted to `DRAFT` and owner or admin; otherwise read-only with explanation |
| 8.4 | Deal detail page: header with valid actions, lifecycle stepper, key-value properties, stats, recent reservations table, ledger link |
| 8.5 | Schedule dialog (date-time inputs, future and ordering validation, local and UTC display) |
| 8.6 | Unschedule, End (confirm with the consequence), Delete (confirm) actions |
| 8.7 | Admin Adjust-stock dialog (delta, reason, result preview, block below zero) |
| 8.8 | Schedule deals roughly 60 to 90 seconds ahead in the manual test so go-live can be observed in the demo |

**Acceptance (7.7 to 7.9):** managers see other managers' deals read-only; the action matrix matches section 7.9 for each role and status; a deal goes Draft, Scheduled, Live (worker) and Ended (staff action) from the UI; ending a deal with HELD reservations behaves per backend BE-7.

**Tests:** matrix unit test already exists; add a Playwright flow for create, schedule, wait for live, end.

**IDE prompt**

```text
Build the staff deal screens per frontend-requirements.md 7.7 to 7.9 and design.md 10.6 to 10.8. Staff table with tabs, "My deals" toggle (ownerId === me.id, default on for managers), search and row actions from getDealActions. Deal form (create/edit) using react-hook-form + zod: price inputs in major units converted with toMinor, hold duration entered in minutes and sent as seconds, image URL preview, discount preview, validation dealPrice < originalPrice; edit only when DRAFT and owner or admin, otherwise read-only with an explanation. Deal detail page with LifecycleStepper, KeyValueList, stats, recent reservations table, link to ledger. ScheduleDialog (goLiveAt in the future, endAt after goLiveAt, converts local datetime-local input to ISO UTC), Unschedule, End and Delete with ConfirmDialog stating consequences, and an admin-only AdjustStockDialog (non-zero delta, reason 1-500 chars, resulting stock preview, block going below zero). Map all server errors with lib/errors. Add a Playwright flow: manager creates a deal, schedules it about 60 seconds ahead, waits for LIVE, then ends it.
```

---

## 13. Phase 9: Staff Reservations, Ledger and Reconciliation

### Tasks

| # | Task |
|---|---|
| 9.1 | Staff reservations table: filters by deal and status, customer name and email, totals, status badges (read-only) |
| 9.2 | Ledger page: reconciliation card (initial, current, net change, expected, balanced or unbalanced result) |
| 9.3 | Breakdown table rendered generically from the response (no hard-coded type list) |
| 9.4 | Ledger table: type chips (neutral), signed delta coloring, actor or "System", reservation link, load-more (cursor if available, else client slice) |
| 9.5 | Refresh control and optional auto-refresh toggle (10 s) for watching a load test |
| 9.6 | Access: managers only for their own deals (server 403 or 404 handled with the not-allowed page) |

**Acceptance (7.10, 7.11):** after performing reserve, cancel, pay and an admin adjustment, the card shows "Balanced"; if the data is unbalanced the failure state is obvious; manager opening another manager's deal ledger gets the not-allowed page.

**IDE prompt**

```text
Build /staff/reservations and /staff/deals/:id/ledger per frontend-requirements.md 7.10 and 7.11 and design.md 10.9. Reservations table (filters: deal, status; columns: short id in mono, customer, deal, quantity, total, status badge, created, expires). Ledger page: ReconciliationCard (Initial, Current, Net change, Expected as large tabular figures with a "Balanced" success badge or "Does not balance, difference of N" danger text), a breakdown table rendered generically from the response, and a ledger table with neutral type chips, delta colored success/danger/subtle, actor or "System", reservation link, load-more using nextCursor if present otherwise client-side slicing, a Refresh button, and an auto-refresh toggle (10s). Handle 403/404 by showing the not-allowed page.
```

---

## 14. Phase 10: Admin Users

### Tasks

| # | Task |
|---|---|
| 10.1 | Users table: search, role filter, active state |
| 10.2 | Create staff dialog (`ADMIN` or `DEAL_MANAGER` only, password 8 to 72) with 409 handling |
| 10.3 | Role change via inline select with confirmation |
| 10.4 | Deactivate and reactivate with ConfirmDialog explaining immediate sign-out |
| 10.5 | Self-protection: current admin's controls disabled with a tooltip |
| 10.6 | Manager and customer cannot reach the page (guard plus server 403) |

**Acceptance (7.12):** deactivating a logged-in customer in another browser causes that browser to be redirected to login on its next request; role change reflects on the user's next session load.

**IDE prompt**

```text
Build /staff/users per frontend-requirements.md 7.12 and design.md 10.10: table with search and role filter, CreateStaffDialog (role limited to ADMIN or DEAL_MANAGER, password 8-72, handle 409 CONFLICT as a field error), inline role select with ConfirmDialog, Deactivate/Reactivate with a ConfirmDialog stating that all sessions end immediately, deactivated rows tagged "Deactivated", and disabled controls with a tooltip on the signed-in admin's own row. Invalidate the users query after each mutation. Admin-only route.
```

---

## 15. Phase 11: Resilience Behaviors (workers, BullMQ and Redis effects)

**Goal:** the UI stays honest when background jobs lag or stop.

### Tasks

| # | Task | Trigger |
|---|---|---|
| 11.1 | Go-live lag: scheduled countdown at zero shows "Starting..." and refetches every 1 to 2 s; a Reserve attempt returning `DEAL_NOT_LIVE` in this window shows "This deal hasn't started yet" and keeps polling | worker `deal.go-live` runs after the timestamp |
| 11.2 | Stuck go-live (staff): if `goLiveAt` passed by more than 30 s and status is still `SCHEDULED`, deal detail shows a banner "Go-live time has passed but the deal has not started. Check that the worker is running." | worker down or job not enqueued (seed issue) |
| 11.3 | Expiry lag: hold at zero shows "Finalizing..." until the server reports `EXPIRED`; Pay disabled meanwhile | expiry job runs every 30 s |
| 11.4 | Pay-versus-expiry race: honor `HOLD_EXPIRED` or `INVALID_STATE` from the server even if the local timer still shows time | server clock decides |
| 11.5 | Pending payment lag: poll for up to the grace window; if still pending after 90 s show "Still confirming. Check My reservations later." and stop aggressive polling (slow to every 10 s) | payment check every 15 s |
| 11.6 | Worker health banner (only if BE-10 exists): staff layout shows "Worker offline" when `/health` reports it | worker crash |
| 11.7 | Network offline and API unreachable banner with retry | any |
| 11.8 | Ended deal with leftover HELD (until BE-7 ships): treat `ENDED` deal plus `HELD` reservation as read-only and show "This deal has ended" | known backend gap |
| 11.9 | **SSE upgrade (Should):** replace polling in `useLiveDeal` and `useLiveDeals` with an `EventSource` connection to `GET /deals/:id/events`. Fall back to polling automatically when the connection fails or the endpoint is unavailable. No screen changes required — the hook interface is unchanged. | FE-POLL-5 |

**Acceptance:** stop the worker container during a scheduled go-live and verify the staff banner and the customer "Starting..." state; restart the worker and verify the state recovers without a page reload.

**IDE prompt**

```text
Implement the resilience behaviors in frontend-plan.md phase 11: (1) go-live lag: scheduled countdown at zero shows "Starting..." and refetches every 1-2s; DEAL_NOT_LIVE during that window shows "This deal hasn't started yet" and continues polling. (2) Staff deal detail shows an Alert banner when goLiveAt passed more than 30s ago and status is still SCHEDULED ("Go-live time has passed but the deal has not started. Check that the worker is running."). (3) Hold at zero shows "Finalizing..." and disables Pay until the server reports EXPIRED. (4) Pay responses HOLD_EXPIRED or INVALID_STATE override the local timer. (5) After 90s of PAYMENT_PENDING show "Still confirming. You can check My reservations later." and reduce polling to 10s. (6) If /health exposes worker status, show a "Worker offline" banner in StaffLayout. (7) Global offline/API-unreachable banner with Retry. (8) Treat an ENDED deal's HELD reservation as read-only with "This deal has ended". Add unit tests with fake timers for items 1, 3 and 5.
```

---

## 16. Phase 12: Integration and Hardening

**Goal:** the whole system works together exactly as the demo will run.

### 16.1 Environment integration

| Task | Detail |
|---|---|
| 12.1 | `docker compose up --build` from a clean clone: all 7 services healthy, `web` reachable at `http://localhost:5173`, proxy works inside Docker |
| 12.2 | Verify cookie behavior: `session` set on login, `HttpOnly` visible in dev tools, sent on every API call, `Secure` off in dev |
| 12.3 | Verify `Origin` check: all POST, PATCH and DELETE from the UI succeed; nothing sets `Origin` manually |
| 12.4 | Regenerate the API types and commit; fix any type drift |
| 12.5 | Reset script for tests: re-seed the database and re-enqueue jobs before the Playwright run |

### 16.2 Contract verification (UI against backend)

Cross-check each Postman scenario with the UI:

| Postman section | UI verification |
|---|---|
| 1 Auth | Login each role, logout, `me` after logout redirects to login, duplicate email on register |
| 2 Users | Create staff, deactivate, customer cannot reach users |
| 3 Deals lifecycle | Create, edit, schedule, edit blocked, unschedule, reschedule, go live, adjust stock |
| 4 Reservations | Reserve, idempotent double submit, limit reached, last unit sold out then cancel returns to live |
| 5 Payments happy path | Approved card, confirmed |
| 6 Card scenarios | Decline then retry, invalid card, timeout then confirmed |
| 7 Errors and auth | No session redirect, customer cannot create deals, manager cannot reserve, other customer's reservation URL not found, invalid UUID |

### 16.3 End-to-end suite (Playwright)

| Spec | Scenario |
|---|---|
| `auth.spec` | Login per role, guards, logout, deactivated user ejected |
| `reserve.spec` | Double-click Reserve gives one reservation; limit reached message; sold-out flow |
| `payment.spec` | Approved; declined then retry with a new key; invalid card; timeout then confirmed with no failure message |
| `expiry.spec` | Short-hold deal: timer hits zero, UI finalizes, reservation `EXPIRED`, stock returns |
| `staff-deal.spec` | Create, schedule, observe live, adjust stock (admin), end |
| `ledger.spec` | After actions the reconciliation card says balanced |
| `security.spec` | Customer blocked from staff routes; other customer's reservation URL not found |

Notes: use dedicated seeded customers per spec; for hold-expiry create a deal with a short `holdSeconds` through the API in test setup; allow waits of up to 40 s for worker-driven outcomes and assert with polling, not fixed sleeps.

### 16.4 Load-test coexistence

- Run the backend load script (BE-8) while the UI is open on a live deal. The stock bar should drain via polling without errors.
- After it finishes open the ledger page: reconciliation shows Balanced, ledger pagination (or slicing) stays responsive with thousands of rows.

### 16.5 Quality passes

| Pass | Checks |
|---|---|
| Accessibility | Keyboard-only walkthrough of login, reserve, pay, staff create; axe scan on each route; focus management in dialogs; contrast in both themes |
| Responsive | 360, 768, 1280 widths on every screen; no horizontal page scroll; touch targets at least 40px |
| Performance | Production build size check, lazy-load staff routes, images lazy with fixed aspect ratio, no layout shift on fonts |
| Design QA | Run `design.md` section 15 checklist; grep source for `gradient`, `backdrop-filter`, emoji characters, raw hex outside tokens |
| Security | No secrets in repo, card number not logged or stored, no token in storage, error messages free of internals |
| Cleanup | Remove `/_kit` from production routes (or gate by `import.meta.env.DEV`), remove dead code and console logs |

**Exit criteria:** `docker compose up` from a clean clone, then `npm run seed`, then the Playwright suite passes; manual Postman parity table fully ticked.

**IDE prompt**

```text
Prepare integration and hardening for apps/web: (1) ensure the web service in docker-compose proxies /api to api:3000 and works with docker compose up --build from a clean clone; (2) add a test-setup script that resets and re-seeds the database and re-enqueues scheduled jobs; (3) write Playwright specs auth, reserve, payment, expiry, staff-deal, ledger and security as described in frontend-plan.md 16.3, using dedicated seeded customers per spec, polling assertions (no fixed sleeps) and up to 40s waits for worker outcomes; (4) gate the /_kit route behind import.meta.env.DEV; (5) lazy-load staff routes; (6) add an npm script "check:design" that fails on "gradient", "backdrop-filter", emoji characters, or raw hex values outside styles/tokens.css; (7) run an axe accessibility scan in Playwright on the main routes. Report any failures and fix them.
```

---

## 17. Phase 13: Documentation and Demo Readiness

### Tasks

| # | Task |
|---|---|
| 13.1 | Frontend README section: setup, env vars, proxy explanation (why there is no CORS), test-card helper, how to run unit and E2E tests, folder map |
| 13.2 | Architecture note for the design document: how the UI handles idempotency, server time, polling, pending payments, and role guards (these are likely review questions) |
| 13.3 | Screenshots for the README (light and dark; no emojis in data; real seed data) |
| 13.4 | AI usage note entry for the frontend: tools used, what was generated, what you changed and why |
| 13.5 | Demo script mapping to the 7-item checklist (below) with exact steps, accounts, cards and expected results |
| 13.6 | Pre-demo reset routine: re-seed, restart worker, confirm health, open three browser profiles (customer, manager, admin) |
| 13.7 | Known limitations list (polling instead of push, in-memory mock store, no pagination beyond ledger, worker timing) |
| 13.8 | Rehearsal run-through twice against a fresh stack |

### Demo script

| # | Checklist item | Steps |
|---|---|---|
| 1 | Roles and permissions | Log in as customer, manager, admin in separate profiles; show nav differences; open another customer's reservation URL (not found); customer opens `/staff/deals` (blocked) |
| 2 | Create, schedule, go live | Manager creates a deal, schedules 60 s ahead, customer profile watches the countdown then the deal goes live without reload |
| 3 | Load script | Run the load script on a 50-unit deal; show stock bar drain, then the script's summary |
| 4 | Reconciliation | Open ledger page, show "Balanced" with breakdown |
| 5 | Hold expiry | Reserve on a short-hold deal, show the timer, "Finalizing...", status Expired, stock returned |
| 6 | Payments | Pay with decline then retry, invalid card, timeout card showing the processing view then confirmed |
| 7 | Idempotency | Double-click Reserve, show one reservation in My reservations and one `RESERVE` ledger entry |

**Likely follow-up questions to prepare:** what happens if the worker stops (phase 11 banners), how the UI behaves with two API servers (stateless, same proxy, polling replaced by SSE when available), how you would extend the waitlist or add analytics filters.

---

## 18. Phase 14: Waitlist (Should)

**Goal:** customers can join a waitlist when a deal is sold out; offers arrive in real time (or via poll) with a countdown to reserve.
**Requirement IDs:** 7.14, FE-POLL-5 (offer delivery).
**Prerequisite:** backend §16 endpoints and `waitlist.offer` / `waitlist.expire` worker jobs must be deployed.

### Tasks

| # | Task |
|---|---|
| 14.1 | **API and keys.** `joinWaitlist`, `leaveWaitlist`, `getWaitlistPosition`; `waitlistKeys.position(dealId)` |
| 14.2 | **`useWaitlist` hook.** `useWaitlistPosition(dealId, { enabled })` — polls every 10 s while `WAITING`, every 2 s while `OFFERED`; switches to SSE event `waitlist.offered` when available (FE-POLL-5) |
| 14.3 | **Sold-out panel swap.** On deal detail when status is `SOLD_OUT` and no active reservation: render `WaitlistPanel` in place of `ReservePanel`. Shows position, total waiting, Leave link. |
| 14.4 | **Offer panel.** When `status === OFFERED`: prominent card with hold countdown (`offerExpiresAt`), "Reserve now" primary button (uses normal reserve flow), urgency color thresholds per design |
| 14.5 | **My reservations — Waitlist tab.** New tab alongside All / Active / Confirmed / Cancelled. Shows `WaitlistCard` per entry: deal image, title, position or "Offer — expires in N", Leave action for `WAITING` and Reserve action for `OFFERED` |
| 14.6 | **Error handling.** `400 INVALID_STATE` → "This deal is no longer sold out"; `400 LIMIT_REACHED` → "You already have units for this deal"; `404` → position not found, show Join button |
| 14.7 | **Route update.** Add `/deals/:id/waitlist` alias that scrolls to the waitlist panel (optional deep-link for notification tap) |
| 14.8 | **Tests.** Unit: `useWaitlist` polling intervals; Component: panel states (not on list, waiting, offered, converted); Playwright: join → receive offer → reserve |

### Done checklist

- [ ] Join and leave work on a SOLD_OUT deal.
- [ ] Offer panel appears without page reload when SSE delivers `waitlist.offered`.
- [ ] Reserve from offer creates exactly one reservation; waitlist entry becomes CONVERTED.
- [ ] My reservations Waitlist tab shows all entries with correct status.

---

## 19. Phase 15: Staff Analytics (Should)

**Goal:** deal managers and admins can review per-deal performance metrics with a date range filter.
**Requirement IDs:** 7.15.
**Prerequisite:** backend §18 `GET /deals/:id/analytics` endpoint must be deployed.

### Tasks

| # | Task |
|---|---|
| 15.1 | **API and keys.** `getDealAnalytics(dealId, { from, to })`; `analyticsKeys.detail(dealId, from, to)` |
| 15.2 | **`useAnalytics` hook.** Query with `from`/`to` params; `staleTime: 60s`; refetch on date-range change |
| 15.3 | **Route.** `/staff/deals/:id/analytics` — link appears on the deal detail page alongside the Ledger link (owner manager or admin only via `getDealActions`) |
| 15.4 | **Date range controls.** `from` / `to` datetime-local inputs (default to deal lifetime). Presets: "Last hour", "Today", "All time". Changing either triggers refetch. |
| 15.5 | **Stats grid.** Twelve metric cards in a responsive grid (3 columns desktop, 2 tablet, 1 mobile): Total reservations, Confirmed + conversion %, Cancelled, Expired + expired-hold %, Payment failures + failure %, Time to sell out, Avg hold used, Waitlist conversions (hidden when 0), Revenue confirmed, Revenue potential. Use tabular numerals; rates displayed as percentages. |
| 15.6 | **States.** Loading: grid of skeleton cards. Empty: "No reservations in this period." Error: retry. |
| 15.7 | **Tests.** Component: skeleton, empty, populated, rate display (multiply by 100); Playwright: open analytics after a reserve+pay flow and assert confirmed count ≥ 1 |

### Done checklist

- [ ] Analytics page accessible via deal detail link for owner manager and admin only.
- [ ] Date range change refetches without full page reload.
- [ ] All metrics match ledger and reservation counts after a load test.
- [ ] Waitlist conversions row hidden when count is 0 (or feature not built).

---

## 18. Risk Register

| Risk | Impact | Mitigation |
|---|---|---|
| Backend B0 items arrive late | Blocks history, accurate countdown, ledger scaling | Fallbacks in each phase; code paths isolated behind one constant each |
| Login rate limit blocks testing | Lost time | BE-1 first; otherwise restart Redis |
| Seeded SCHEDULED deal never goes live | Demo failure | BE-4, or create a fresh deal live during the demo |
| Worker timing makes tests flaky | Failing E2E | Poll-based assertions, generous waits, short-hold test deals |
| Proxy misconfigured in Docker | Login fails in compose | Verify in phase 1 and again in phase 12.1 |
| Design drifting to template look | Quality penalty | `check:design` script, design checklist at the end of each phase |
| Float money errors | Wrong totals | Minor-unit helpers with tests (phase 2) |
| Scope creep to Should items | Missed Must items | Time cut line in section 1 |
| Reconciliation sample mismatch (`CANCEL` vs `RELEASE`) | Broken chips | Render types generically |
| Mock payment store resets on restart | Pending payments marked failed | Avoid restarting the mock during demo; document |

---

## 19. Requirement Coverage Matrix

| Requirement area (`frontend-requirements.md`) | Phase |
|---|---|
| Technical constraints (FE-TECH) | 1, 2, 12 |
| Guards and routes (FE-GUARD) | 4 |
| API client and session (FE-API) | 2, 4 |
| Money, time, idempotency (FE-MONEY, FE-TIME, FE-IDEM) | 2, 5, 6, 11 |
| States and polling (FE-STATE, FE-POLL) | 2, 3, 5 |
| Design system (FE-UI, `design.md`) | 3 and every phase check |
| Login and register (7.1, 7.2) | 4 |
| Deal list and detail (7.3, 7.4) | 5 |
| Checkout (7.5) | 6 |
| My reservations (7.6) | 7 |
| Staff deals (7.7 to 7.9) | 8 |
| Staff reservations and ledger (7.10, 7.11) | 9 |
| Admin users (7.12) | 10 |
| Shared pages (7.13) | 4 |
| Waitlist customer UI (7.14) | 14 |
| Staff analytics (7.15) | 15 |
| SSE upgrade FE-POLL-5 | 11 |
| Error matrix (section 11) | 2 and every phase |
| Accessibility and responsive (section 12) | 3 and 12 |
| Testing (section 13) | 2 to 12 |
| Demo traceability (section 15) | 13 |

---

## 20. Definition of Done (Frontend Delivery)

- [ ] All phases 0 to 13 exit criteria met (Must items).
- [ ] Phases 14 to 15 exit criteria met if Should items are built.
- [ ] Every requirement ID in `frontend-requirements.md` is implemented or explicitly listed as a known limitation.
- [ ] `docker compose up --build` from a clean clone, then seed, then the full UI works.
- [ ] Unit tests and the Playwright suite pass in one run.
- [ ] `check:design` passes: no gradients, blur, emojis or raw hex.
- [ ] Postman parity table (16.2) fully verified through the UI.
- [ ] README, screenshots, AI usage note and demo script delivered.
- [ ] Demo rehearsed twice end to end.
