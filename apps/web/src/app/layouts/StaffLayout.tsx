import { useEffect, useMemo, useRef, useState, type ElementType, type ReactNode } from 'react';
import { BookOpen, LayoutList, LogOut, Menu, Users, X } from 'lucide-react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Logo } from '@/components/ui/logo';
import { ThemeToggle } from '@/components/ui/theme-toggle';
import { ROLES } from '@/constants/app.constants';
import { ROUTES } from '@/constants/routes.constants';
import type { User } from '@/features/auth/api';
import { useLogoutMutation } from '@/features/auth/hooks';
import { useSession } from '@/features/auth/session';
import { cn } from '@/lib/cn';
import { ROLE_LABELS } from '@/lib/status';

interface StaffLayoutProps {
  children?: ReactNode;
}

interface NavItem {
  to: string;
  label: string;
  icon: ElementType;
  adminOnly?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { to: ROUTES.STAFF_DEALS, label: 'Deals', icon: LayoutList },
  { to: ROUTES.STAFF_RESERVATIONS, label: 'Reservations', icon: BookOpen },
  { to: ROUTES.STAFF_USERS, label: 'Users', icon: Users, adminOnly: true },
];

function StaffNavLinks({
  items,
  onNavigate,
}: {
  items: NavItem[];
  onNavigate?: () => void;
}) {
  return (
    <nav
      className="flex-1 overflow-y-auto px-3 py-3 flex flex-col gap-0.5"
      aria-label="Staff navigation"
    >
      {items.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          onClick={onNavigate}
          className={({ isActive }) =>
            cn(
              'relative overflow-hidden flex items-center gap-2.5 px-3 py-2.5',
              'rounded-[var(--radius-md)] text-sm no-underline hover:no-underline',
              'transition-colors duration-[var(--duration-fast)]',
              'focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)]',
              isActive
                // Active — surface-raise/navy-600 bg, gypsum text & icon, weight 600, straight 3px orange left bar
                ? 'bg-sidebar-hover text-on-navy font-semibold before:content-[""] before:absolute before:left-0 before:top-0 before:bottom-0 before:w-[3px] before:bg-accent'
                : 'text-sidebar-muted hover:bg-sidebar-hover hover:text-on-navy',
            )
          }
        >
          <item.icon className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{item.label}</span>
        </NavLink>
      ))}
    </nav>
  );
}

function StaffSidebarFooter({
  user,
  onLogout,
}: {
  user: User | null | undefined;
  onLogout: () => void;
}) {
  return (
    // Footer shares sidebar background with 1px divider top border
    <div className="shrink-0 border-t border-sidebar-border px-3 py-3 flex items-center justify-between gap-2">
      {user && (
        <div className="min-w-0 flex flex-col gap-0.5">
          <span className="text-sm font-medium text-on-navy truncate">{user.name}</span>
          <span className="text-xs text-sidebar-muted truncate">{ROLE_LABELS[user.role]}</span>
        </div>
      )}

      <div className="flex items-center gap-0.5 shrink-0">
        <ThemeToggle className="h-8 w-8 p-0 text-sidebar-muted hover:text-on-navy hover:bg-sidebar-hover border-transparent focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)]" />
        <Button
          variant="ghost"
          size="sm"
          onClick={onLogout}
          className="h-8 w-8 p-0 text-sidebar-muted hover:text-on-navy hover:bg-sidebar-hover border-transparent focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)]"
          aria-label="Sign out"
          title="Sign out"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}

export function StaffLayout({ children }: StaffLayoutProps) {
  const { user } = useSession();
  const logout = useLogoutMutation();
  const { pathname } = useLocation();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const wasOpenRef = useRef(false);

  function handleLogout() {
    logout.mutate(undefined);
  }

  // Close drawer on route change
  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  // Focus management and keyboard trap for mobile drawer
  useEffect(() => {
    if (drawerOpen) {
      wasOpenRef.current = true;
      closeButtonRef.current?.focus();

      function handleKeyDown(e: KeyboardEvent) {
        if (e.key === 'Escape') {
          e.preventDefault();
          setDrawerOpen(false);
        }
      }
      window.addEventListener('keydown', handleKeyDown);
      return () => window.removeEventListener('keydown', handleKeyDown);
    } else if (wasOpenRef.current) {
      wasOpenRef.current = false;
      menuButtonRef.current?.focus();
    }
  }, [drawerOpen]);

  const visibleItems = useMemo(
    () => NAV_ITEMS.filter((item) => !item.adminOnly || user?.role === ROLES.ADMIN),
    [user?.role],
  );

  return (
    <div className="h-screen overflow-hidden bg-bg flex flex-col lg:flex-row">

      {/* ── Mobile top bar ─────────────────────────────────────── */}
      <header className="lg:hidden sticky top-0 z-30 h-14 bg-sidebar-bg border-b border-sidebar-border px-4 flex items-center gap-3 shrink-0">
        <Button
          ref={menuButtonRef}
          variant="ghost"
          size="sm"
          className="h-9 w-9 p-0 shrink-0 text-sidebar-muted hover:text-on-navy hover:bg-sidebar-hover border-transparent"
          onClick={() => setDrawerOpen(true)}
          aria-label="Open navigation menu"
          aria-expanded={drawerOpen}
          aria-controls="staff-mobile-drawer"
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
        </Button>

        <Link
          to={ROUTES.STAFF_DEALS}
          className="shrink-0 no-underline hover:no-underline hover:opacity-80 transition-opacity duration-[var(--duration-fast)] focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)] rounded"
          aria-label="DealDrop portal home"
        >
          <Logo size="sm" onDark />
        </Link>
      </header>

      {/* ── Desktop sidebar ────────────────────────────────────── */}
      <aside
        className="hidden lg:flex flex-col w-[256px] shrink-0 h-screen bg-sidebar-bg border-r border-sidebar-border"
        aria-label="Portal sidebar"
      >
        {/* Sidebar header */}
        <div className="h-14 px-4 flex items-center border-b border-sidebar-border shrink-0">
          <Link
            to={ROUTES.STAFF_DEALS}
            className="shrink-0 no-underline hover:no-underline hover:opacity-80 transition-opacity duration-[var(--duration-fast)] focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)] rounded"
            aria-label="DealDrop portal home"
          >
            <Logo size="md" onDark />
          </Link>
        </div>

        <StaffNavLinks items={visibleItems} />
        <StaffSidebarFooter user={user} onLogout={handleLogout} />
      </aside>

      {/* ── Mobile drawer ──────────────────────────────────────── */}
      {drawerOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          {/* Navy scrim — not raw black */}
          <div
            className="fixed inset-0 bg-[var(--scrim)]"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />

          <aside
            id="staff-mobile-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Staff navigation"
            className="fixed inset-y-0 left-0 z-50 w-[256px] max-w-[85vw] bg-sidebar-bg border-r border-sidebar-border flex flex-col"
            style={{ boxShadow: 'var(--shadow-modal)' }}
          >
            <div className="h-14 px-4 flex items-center justify-between border-b border-sidebar-border shrink-0">
              <Link
                to={ROUTES.STAFF_DEALS}
                onClick={() => setDrawerOpen(false)}
                className="shrink-0 no-underline hover:no-underline hover:opacity-80 transition-opacity duration-[var(--duration-fast)] focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)] rounded"
                aria-label="DealDrop portal home"
              >
                <Logo size="md" onDark />
              </Link>
              <Button
                ref={closeButtonRef}
                variant="ghost"
                size="sm"
                className="h-9 w-9 p-0 text-sidebar-muted hover:text-on-navy hover:bg-sidebar-hover border-transparent"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close navigation menu"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>

            <StaffNavLinks items={visibleItems} onNavigate={() => setDrawerOpen(false)} />
            <StaffSidebarFooter user={user} onLogout={handleLogout} />
          </aside>
        </div>
      )}

      {/* ── Main content area ──────────────────────────────────── */}
      <main className="flex-1 min-w-0 overflow-y-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
        <div className="max-w-6xl mx-auto">{children ?? <Outlet />}</div>
      </main>
    </div>
  );
}
