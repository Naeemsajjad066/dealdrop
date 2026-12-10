import { Navigate, useLocation } from 'react-router-dom';
import { ROLES } from '@/constants/app.constants';
import { ROUTES } from '@/constants/routes.constants';
import { useSession } from './session';
import type { UserRole } from '@/lib/status';

function landingForRole(role: UserRole): string {
  return role === ROLES.CUSTOMER ? ROUTES.HOME : ROUTES.STAFF_DEALS;
}

// ─── RequireAuth ─────────────────────────────────────────────────────────────

interface RequireAuthProps {
  children: React.ReactNode;
}

/** Redirects unauthenticated users to /login with a returnTo param. */
export function RequireAuth({ children }: RequireAuthProps) {
  const { user, status } = useSession();
  const location = useLocation();

  if (status === 'unauthenticated') {
    return (
      <Navigate
        to={`${ROUTES.LOGIN}?returnTo=${encodeURIComponent(location.pathname + location.search)}`}
        replace
      />
    );
  }

  // Still loading — SessionProvider shows the spinner; this never renders
  if (!user) return null;

  return <>{children}</>;
}

// ─── RequireRole ─────────────────────────────────────────────────────────────

interface RequireRoleProps {
  roles: UserRole[];
  children: React.ReactNode;
}

/** Redirects authenticated users whose role isn't in the allowed list to /forbidden. */
export function RequireRole({ roles, children }: RequireRoleProps) {
  const { user } = useSession();

  if (!user) return null; // RequireAuth always wraps this

  if (!roles.includes(user.role)) {
    return <Navigate to={ROUTES.FORBIDDEN} replace />;
  }

  return <>{children}</>;
}

// ─── PublicOnly ───────────────────────────────────────────────────────────────

interface PublicOnlyProps {
  children: React.ReactNode;
}

/** Redirects already-signed-in users away from public pages (login, register). */
export function PublicOnly({ children }: PublicOnlyProps) {
  const { user, status } = useSession();
  const location = useLocation();

  if (status === 'authenticated' && user) {
    // Honor returnTo if present
    const params = new URLSearchParams(location.search);
    const returnTo = params.get('returnTo');
    const target = returnTo && returnTo.startsWith('/') ? returnTo : landingForRole(user.role);
    return <Navigate to={target} replace />;
  }

  return <>{children}</>;
}

export { landingForRole };
