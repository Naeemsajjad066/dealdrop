import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { RequireAuth, RequireRole, PublicOnly } from '@/features/auth/guards';
import { SessionProvider } from '@/features/auth/session';
import { CustomerLayout } from './layouts/CustomerLayout';
import { StaffLayout } from './layouts/StaffLayout';
import { LoginPage } from '@/features/auth/pages/LoginPage';
import { RegisterPage } from '@/features/auth/pages/RegisterPage';
import { ForbiddenPage } from '@/features/auth/pages/ForbiddenPage';
import { NotFoundPage } from '@/features/auth/pages/NotFoundPage';
import { Skeleton } from '@/components/ui/skeleton';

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

// ─── Placeholder for unbuilt modules ─────────────────────────────────────────
function Placeholder({ name }: { name: string }) {
  return (
    <div className="p-8">
      <p className="text-sm text-text-muted">
        <span className="font-medium text-text">{name}</span> — coming soon
      </p>
    </div>
  );
}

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
      <Routes>
        {/* Dev */}
        {import.meta.env.DEV && KitPage && (
          <Route path="/_kit" element={<S><KitPage /></S>} />
        )}

        {/* Public */}
        <Route path="/login" element={<PublicOnly><LoginPage /></PublicOnly>} />
        <Route path="/register" element={<PublicOnly><RegisterPage /></PublicOnly>} />
        <Route path="/forbidden" element={<ForbiddenPage />} />

        {/* Customer */}
        <Route element={<RequireAuth><RequireRole roles={['CUSTOMER']}><CustomerLayout /></RequireRole></RequireAuth>}>
          <Route index element={<S><DealListPage /></S>} />
          <Route path="/deals/:id" element={<S><DealDetailPage /></S>} />
          <Route path="/checkout/:reservationId" element={<S><CheckoutPage /></S>} />
          <Route path="/my-reservations" element={<S><MyReservationsPage /></S>} />
        </Route>

        {/* Staff */}
        <Route element={<RequireAuth><RequireRole roles={['ADMIN', 'DEAL_MANAGER']}><StaffLayout /></RequireRole></RequireAuth>}>
          <Route path="/staff" element={<Navigate to="/staff/deals" replace />} />
          <Route path="/staff/deals" element={<S><StaffDealsPage /></S>} />
          <Route path="/staff/deals/new" element={<S><DealFormPage /></S>} />
          <Route path="/staff/deals/:id" element={<S><StaffDealDetailPage /></S>} />
          <Route path="/staff/deals/:id/edit" element={<S><DealFormPage /></S>} />
          <Route path="/staff/deals/:id/ledger" element={<S><DealLedgerPage /></S>} />
          <Route path="/staff/reservations" element={<S><StaffReservationsPage /></S>} />
          <Route
            path="/staff/users"
            element={
              <RequireRole roles={['ADMIN']}>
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
