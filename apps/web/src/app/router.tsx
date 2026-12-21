import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { RequireAuth, RequireRole, PublicOnly } from '@/features/auth/guards';
import { SessionProvider, useSession } from '@/features/auth/session';
import { SSEBridge } from './SSEBridge';
import { ROLES, STAFF_ROLES } from '@/constants/app.constants';
import { ROUTES } from '@/constants/routes.constants';
import { CustomerLayout } from './layouts/CustomerLayout';
import { StaffLayout } from './layouts/StaffLayout';
import { LoginPage } from '@/features/auth/pages/LoginPage';
import { RegisterPage } from '@/features/auth/pages/RegisterPage';
import { ForbiddenPage } from '@/features/auth/pages/ForbiddenPage';
import { NotFoundPage } from '@/features/auth/pages/NotFoundPage';
import { Skeleton } from '@/components/ui/skeleton';

/** Sends staff (admin/manager) who land on "/" straight to /staff/deals.
    Waits for session to be fully resolved before acting — avoids stale-cache redirects. */
function StaffRedirect({ children }: { children: React.ReactNode }) {
  const { user, status } = useSession();
  // Don't act on stale data — wait for the session query to settle
  if (status === 'loading') return null;
  if (user && user.role !== ROLES.CUSTOMER) {
    return <Navigate to={ROUTES.STAFF_DEALS} replace />;
  }
  return <>{children}</>;
}

// ─── Lazy-loaded route modules ────────────────────────────────────────────────
// Customer routes
const DealListPage = lazy(() =>
  import('@/features/deals/pages/DealListPage').then((m) => ({ default: m.DealListPage }))
);
const DealDetailPage = lazy(() =>
  import('@/features/deals/pages/DealDetailPage').then((m) => ({ default: m.DealDetailPage }))
);
const CheckoutPage = lazy(() =>
  import('@/features/payments/pages/CheckoutPage').then((m) => ({ default: m.CheckoutPage }))
);
const MyReservationsPage = lazy(() =>
  import('@/features/reservations/pages/MyReservationsPage').then((m) => ({ default: m.MyReservationsPage }))
);

// Staff routes
const StaffDealsPage = lazy(() =>
  import('@/features/deals/pages/StaffDealsPage').then((m) => ({ default: m.StaffDealsPage }))
);
const DealFormPage = lazy(() =>
  import('@/features/deals/pages/DealFormPage').then((m) => ({ default: m.DealFormPage }))
);
const StaffDealDetailPage = lazy(() =>
  import('@/features/deals/pages/StaffDealDetailPage').then((m) => ({ default: m.StaffDealDetailPage }))
);
const DealLedgerPage = lazy(() =>
  import('@/features/ledger/pages/DealLedgerPage').then((m) => ({ default: m.DealLedgerPage }))
);
const DealAnalyticsPage = lazy(() =>
  import('@/features/analytics/pages/DealAnalyticsPage').then((m) => ({ default: m.DealAnalyticsPage }))
);
const StaffReservationsPage = lazy(() =>
  import('@/features/reservations/pages/StaffReservationsPage').then((m) => ({ default: m.StaffReservationsPage }))
);
const UsersPage = lazy(() =>
  import('@/features/users/pages/UsersPage').then((m) => ({ default: m.UsersPage }))
);

// Dev kit
const KitPage = import.meta.env.DEV
  ? lazy(() => import('@/routes/dev/KitPage').then((m) => ({ default: m.KitPage })))
  : null;

function PageLoader() {
  return (
    <div className="p-6 flex flex-col gap-3">
      <Skeleton className="h-6 w-48" />
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-4 w-3/4" />
    </div>
  );
}

function S({ children }: { children: React.ReactNode }) {
  return <Suspense fallback={<PageLoader />}>{children}</Suspense>;
}

// ─── Router ───────────────────────────────────────────────────────────────────
export function AppRouter() {
  return (
    <SessionProvider>
      <SSEBridge />
      <Routes>
        {/* Dev */}
        {import.meta.env.DEV && KitPage && (
          <Route path={ROUTES.DEV_KIT} element={<S><KitPage /></S>} />
        )}

        {/* Public */}
        <Route path={ROUTES.LOGIN} element={<PublicOnly><LoginPage /></PublicOnly>} />
        <Route path={ROUTES.REGISTER} element={<PublicOnly><RegisterPage /></PublicOnly>} />
        <Route path={ROUTES.FORBIDDEN} element={<ForbiddenPage />} />

        {/* Customer shell — all authenticated users can browse deals.
            Staff landing on "/" are redirected to /staff/deals. */}
        <Route element={<RequireAuth><CustomerLayout /></RequireAuth>}>
          <Route index element={<StaffRedirect><S><DealListPage /></S></StaffRedirect>} />
          <Route path={ROUTES.DEAL_DETAIL} element={<S><DealDetailPage /></S>} />
          <Route path={ROUTES.CHECKOUT} element={<RequireRole roles={[ROLES.CUSTOMER]}><S><CheckoutPage /></S></RequireRole>} />
          <Route path={ROUTES.MY_RESERVATIONS} element={<RequireRole roles={[ROLES.CUSTOMER]}><S><MyReservationsPage /></S></RequireRole>} />
        </Route>

        {/* Staff */}
        <Route element={<RequireAuth><RequireRole roles={[...STAFF_ROLES]}><StaffLayout /></RequireRole></RequireAuth>}>
          <Route path={ROUTES.STAFF_ROOT} element={<Navigate to={ROUTES.STAFF_DEALS} replace />} />
          <Route path={ROUTES.STAFF_DEALS} element={<S><StaffDealsPage /></S>} />
          <Route path={ROUTES.STAFF_DEAL_NEW} element={<S><DealFormPage /></S>} />
          <Route path={ROUTES.STAFF_DEAL_DETAIL} element={<S><StaffDealDetailPage /></S>} />
          <Route path={ROUTES.STAFF_DEAL_EDIT} element={<S><DealFormPage /></S>} />
          <Route path={ROUTES.STAFF_DEAL_LEDGER} element={<S><DealLedgerPage /></S>} />
          <Route path={ROUTES.STAFF_DEAL_ANALYTICS} element={<S><DealAnalyticsPage /></S>} />
          <Route path={ROUTES.STAFF_RESERVATIONS} element={<S><StaffReservationsPage /></S>} />
          <Route
            path={ROUTES.STAFF_USERS}
            element={
              <RequireRole roles={[ROLES.ADMIN]}>
                <S><UsersPage /></S>
              </RequireRole>
            }
          />
        </Route>

        {/* Catch-all */}
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </SessionProvider>
  );
}
