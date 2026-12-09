# Refactor Plan — DealDrop Frontend (`apps/web`)

Goal: Reusable, optimized, clean code with **zero change in behavior, UI, routes, or API contracts**.
Each step is small, reviewable, and verified with `type-check`, `lint`, `build`, and tests before moving on.

---

## 1. Proposed Target Folder Structure (`apps/web/src`)

```text
apps/web/src/
├── api/                  # Low-level HTTP client & generated OpenAPI schema
├── app/                  # App shell, providers, queryClient, router, layouts
├── components/
│   ├── ui/               # Radix/shadcn primitives (button.tsx, dialog.tsx, etc.)
│   ├── common/           # Shared reusable UI components (CopyButton, PaginationBar, SearchInput, ResourceStateView)
│   └── domain/           # Shared domain-specific widgets (DealStatusBadge, StockBar, Countdown, etc.)
├── constants/            # App-wide & feature constants (routes, roles, statuses, pagination, timing, messages)
├── hooks/                # Shared custom hooks (useIsDesktop, useCopyToClipboard, useDebouncedValue, useCountdown, etc.)
├── services/             # Shared API/service layer re-exports or feature service modules
├── types/                # Shared TypeScript types & helper type guards
├── utils/                # Shared pure utilities (date formatting, money, status, errors, uuid, cn)
└── features/             # Feature modules (pages, feature-specific components, hooks, api, schemas)
    ├── analytics/
    ├── auth/
    ├── deals/
    ├── ledger/
    ├── payments/
    ├── reservations/
    └── users/
```

> **Note:** Existing `lib/` helpers (`cn.ts`, `money.ts`, `status.ts`, `errors.ts`, `time.ts`, `uuid.ts`) will be consolidated or re-exported cleanly from `utils/` without breaking existing imports all at once—each step migrates only the files it touches.

---

## 2. Shared Pieces to Extract First (Step 1)

Before refactoring individual pages, extract the cross-cutting primitives duplicated across 3+ features:

1. **Constants (`src/constants/`)**
   - `routes.constants.ts` — `ROUTES` (`LOGIN`, `REGISTER`, `FORBIDDEN`, `HOME`, `DEAL_DETAIL`, `CHECKOUT`, `MY_RESERVATIONS`, `STAFF_DEALS`, `STAFF_DEAL_NEW`, `STAFF_DEAL_DETAIL`, `STAFF_DEAL_EDIT`, `STAFF_DEAL_LEDGER`, `STAFF_DEAL_ANALYTICS`, `STAFF_RESERVATIONS`, `STAFF_USERS`)
   - `app.constants.ts` — `ROLES` (`ADMIN`, `DEAL_MANAGER`, `CUSTOMER`), `PAGINATION` (`STAFF_PAGE_SIZE = 20`, `CUSTOMER_DEALS_PAGE_SIZE = 12`, `MY_RESERVATIONS_PAGE_SIZE = 15`), `TIMING` (`SEARCH_DEBOUNCE_MS = 300`, `COPY_FEEDBACK_MS = 1500`, `URGENT_HOLD_MS = 60_000`)
2. **Shared Utilities (`src/utils/`)**
   - `date.ts` — `formatShortDate`, `formatDateTime`, `formatTime` (consolidates duplicated `Intl.DateTimeFormat('en-GB'/'en-US')` calls)
3. **Shared Hooks (`src/hooks/`)**
   - `useCopyToClipboard.ts` — encapsulates `navigator.clipboard.writeText` + `copied` state + timeout cleanup
   - `useIsDesktop.ts` — extracted from `UsersTable.tsx` (`matchMedia('(min-width: 768px)')`)
   - `useDebouncedValue.ts` — replaces repeated `useEffect` + `setTimeout(..., 300)` search debounce
4. **Shared Common Components (`src/components/common/`)**
   - `CopyButton.tsx` — reusable copy-to-clipboard button with check feedback
   - `PaginationBar.tsx` — reusable `"Showing X–Y of Z"` + Prev/Next controls
   - `SearchInput.tsx` — reusable search input with clear (`X`) button
   - `ResourceStateView.tsx` — reusable `NotFoundView` / `ForbiddenView` block used by route pages
   - Fix `src/components/ui/Button.tsx` → `button.tsx` casing mismatch (if safe on git/Windows)

---

## 3. Step-by-Step Refactor Schedule

### Step 1: Shared Foundations (Constants, Utils, Hooks, Common UI)
- **Create:**
  - `apps/web/src/constants/routes.constants.ts`
  - `apps/web/src/constants/app.constants.ts`
  - `apps/web/src/utils/date.ts`
  - `apps/web/src/hooks/useCopyToClipboard.ts`
  - `apps/web/src/hooks/useIsDesktop.ts`
  - `apps/web/src/hooks/useDebouncedValue.ts`
  - `apps/web/src/components/common/CopyButton.tsx`
  - `apps/web/src/components/common/PaginationBar.tsx`
  - `apps/web/src/components/common/SearchInput.tsx`
  - `apps/web/src/components/common/ResourceStateView.tsx`
- **Touch:** `apps/web/src/components/ui/Button.tsx` (casing alignment if needed)

### Step 2: Auth Static Pages (`ForbiddenPage` & `NotFoundPage`) + Router Constants
- **Touch:**
  - `apps/web/src/features/auth/pages/ForbiddenPage.tsx`
  - `apps/web/src/features/auth/pages/NotFoundPage.tsx`
  - `apps/web/src/app/router.tsx` (use `ROUTES` & `ROLES` constants)
  - `apps/web/src/features/auth/guards.tsx` (use `ROUTES` constants)

### Step 3: Auth Forms (`RegisterPage` & `LoginPage`)
- **Create:**
  - `apps/web/src/constants/auth.constants.ts`
  - `apps/web/src/features/auth/hooks/useLoginForm.ts`
  - `apps/web/src/features/auth/hooks/useRegisterForm.ts`
  - `apps/web/src/features/auth/components/PasswordInput.tsx`
- **Touch:**
  - `apps/web/src/features/auth/pages/LoginPage.tsx`
  - `apps/web/src/features/auth/pages/RegisterPage.tsx`

### Step 4: Customer Deal List (`DealListPage`)
- **Create:**
  - `apps/web/src/features/deals/hooks/useDealList.ts`
- **Touch:**
  - `apps/web/src/features/deals/constants.ts`
  - `apps/web/src/features/deals/pages/DealListPage.tsx`
  - `apps/web/src/features/deals/components/customer/DealFilters.tsx`

### Step 5: Staff Deal Ledger (`DealLedgerPage`)
- **Touch:**
  - `apps/web/src/features/ledger/pages/DealLedgerPage.tsx`
  - `apps/web/src/features/ledger/components/RefreshControls.tsx` (use `utils/date.ts`)
  - `apps/web/src/features/ledger/components/LedgerTable.tsx`
  - `apps/web/src/features/ledger/components/ReconciliationCard.tsx`

### Step 6: Staff Deal Analytics (`DealAnalyticsPage`)
- **Create:**
  - `apps/web/src/features/analytics/hooks/useDealAnalyticsRange.ts`
- **Touch:**
  - `apps/web/src/features/analytics/pages/DealAnalyticsPage.tsx`
  - `apps/web/src/features/analytics/components/DateRangePicker.tsx` (split presets/custom inputs if >150 lines)
  - `apps/web/src/features/analytics/components/AnalyticsGrid.tsx`

### Step 7: Staff Deal Create / Edit (`DealFormPage` & `DealForm`)
- **Create:**
  - `apps/web/src/features/deals/components/staff/DealFormFields.tsx` (unify duplicated `two-column` and `stacked` field blocks)
  - `apps/web/src/features/deals/hooks/useDealFormSubmit.ts`
- **Touch:**
  - `apps/web/src/features/deals/pages/DealFormPage.tsx`
  - `apps/web/src/features/deals/components/staff/DealForm.tsx`

### Step 8: Customer Deal Detail (`DealDetailPage`)
- **Create:**
  - `apps/web/src/features/deals/hooks/useDealDetailLive.ts`
  - `apps/web/src/features/deals/components/customer/DealDetailSkeleton.tsx`
- **Touch:**
  - `apps/web/src/features/deals/pages/DealDetailPage.tsx`

### Step 9: Staff Deals List (`StaffDealsPage` & `StaffDealsTable`)
- **Create:**
  - `apps/web/src/features/deals/hooks/useStaffDealsParams.ts`
  - `apps/web/src/features/deals/components/staff/StaffDealMobileCard.tsx`
- **Touch:**
  - `apps/web/src/features/deals/pages/StaffDealsPage.tsx`
  - `apps/web/src/features/deals/components/staff/StaffDealsTable.tsx`
  - `apps/web/src/features/deals/staffUtils.ts` (delegate date formatting to `utils/date.ts`)

### Step 10: Admin Users Management (`UsersPage` & `UsersTable`)
- **Create:**
  - `apps/web/src/constants/users.constants.ts`
  - `apps/web/src/features/users/hooks/useUsersParams.ts`
  - `apps/web/src/features/users/components/UserRoleDialog.tsx`
  - `apps/web/src/features/users/components/UserMobileCard.tsx`
- **Touch:**
  - `apps/web/src/features/users/pages/UsersPage.tsx`
  - `apps/web/src/features/users/components/UsersTable.tsx`

### Step 11: Customer Checkout & Payment (`CheckoutPage` & `PaymentPanel`)
- **Create:**
  - `apps/web/src/constants/payments.constants.ts`
  - `apps/web/src/features/payments/hooks/useCheckoutFlow.ts`
  - `apps/web/src/features/payments/components/CheckoutSkeleton.tsx`
- **Touch:**
  - `apps/web/src/features/payments/pages/CheckoutPage.tsx`
  - `apps/web/src/features/payments/components/PaymentPanel.tsx`

### Step 12: Customer My Reservations (`MyReservationsPage`)
- **Create:**
  - `apps/web/src/constants/reservations.constants.ts`
  - `apps/web/src/features/reservations/hooks/useMyReservationsView.ts`
  - `apps/web/src/features/reservations/components/ReservationRowSkeleton.tsx`
- **Touch:**
  - `apps/web/src/features/reservations/pages/MyReservationsPage.tsx`
  - `apps/web/src/features/reservations/components/ReservationRow.tsx`
  - `apps/web/src/features/reservations/components/ReservationDetailDialog.tsx`
  - `apps/web/src/features/reservations/utils.ts`

### Step 13: Staff Deal Detail Dashboard (`StaffDealDetailPage`)
- **Create:**
  - `apps/web/src/features/deals/components/staff/detail/DealOverviewTab.tsx`
  - `apps/web/src/features/deals/components/staff/detail/DealReservationsTab.tsx`
  - `apps/web/src/features/deals/components/staff/detail/DealDetailSkeleton.tsx`
- **Touch:**
  - `apps/web/src/features/deals/pages/StaffDealDetailPage.tsx` (split 799-line monolith into focused tab components; avoid fetching reservations when unnecessary or keep behavior identical)

### Step 14: Staff Reservations Management (`StaffReservationsPage` & `StaffReservationDrawer`)
- **Create:**
  - `apps/web/src/features/reservations/hooks/useStaffReservationsParams.ts`
  - `apps/web/src/features/reservations/components/ReservationActivityCell.tsx`
  - `apps/web/src/features/reservations/components/StaffReservationMobileCard.tsx`
  - `apps/web/src/features/reservations/components/DealFilterPicker.tsx`
- **Touch:**
  - `apps/web/src/features/reservations/pages/StaffReservationsPage.tsx` (split 864-line monolith)
  - `apps/web/src/features/reservations/components/StaffReservationDrawer.tsx`

### Step 15: App Layouts & Final Cleanup (`StaffLayout` & `CustomerLayout`)
- **Touch:**
  - `apps/web/src/app/layouts/StaffLayout.tsx` (use `ROUTES` & `ROLES`, extract nav/footer if needed)
  - `apps/web/src/app/layouts/CustomerLayout.tsx`
  - Final full `type-check`, `lint`, `build`, and `test` verification.
