import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { BookOpen, LayoutList, LogOut, Menu, Users, X } from 'lucide-react';
import { useSession } from '@/features/auth/session';
import { useLogoutMutation } from '@/features/auth/hooks';
import { ThemeToggle } from '@/components/ui/theme-toggle';
import { Button } from '@/components/ui/button';
import { Logo } from '@/components/ui/logo';
import { ROLE_LABELS } from '@/lib/status';
import { cn } from '@/lib/cn';

interface StaffLayoutProps {
  children?: ReactNode;
}

interface NavItem {
  to: string;
  label: string;
  icon: React.ElementType;
  adminOnly?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { to: '/staff/deals',        label: 'Deals',        icon: LayoutList },
  { to: '/staff/reservations', label: 'Reservations', icon: BookOpen },
  { to: '/staff/users',        label: 'Users',        icon: Users, adminOnly: true },
];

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

  // Manage keyboard focus & Escape key for mobile drawer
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

  const visibleItems = NAV_ITEMS.filter(
    (item) => !item.adminOnly || user?.role === 'ADMIN',
  );

  function renderNavLinks(onNavigate?: () => void) {
    return visibleItems.map((item) => (
      <NavLink
        key={item.to}
        to={item.to}
        onClick={onNavigate}
        className={({ isActive }) =>
          cn(
            'flex items-center gap-2.5 px-3 py-2.5 rounded-md text-sm transition-colors border-l-2',
            'focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-2',
            isActive
              ? 'bg-surface-subtle text-text font-medium border-ink'
              : 'text-text-muted hover:bg-surface-subtle hover:text-text border-transparent',
          )
        }
      >
        <item.icon className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{item.label}</span>
      </NavLink>
    ));
  }

  function renderSidebarFooter() {
    return (
      <div className="shrink-0 border-t border-border p-3 flex items-center justify-between gap-2 bg-surface">
        {user && (
          <div className="min-w-0 flex flex-col">
            <span className="text-sm font-medium text-text truncate">{user.name}</span>
            <span className="text-xs text-text-subtle truncate">{ROLE_LABELS[user.role]}</span>
          </div>
        )}

        <div className="flex items-center gap-0.5 shrink-0">
          <ThemeToggle />
          <Button
            variant="ghost"
            size="sm"
            onClick={handleLogout}
            className="h-8 w-8 p-0 text-text-muted hover:text-text"
            aria-label="Sign out"
            title="Sign out"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen overflow-hidden bg-bg flex flex-col lg:flex-row">
      {/* Mobile / Tablet slim top bar (<1024px) */}
      <header className="lg:hidden sticky top-0 z-30 h-14 bg-surface border-b border-border px-4 flex items-center gap-3 shrink-0">
        <Button
          ref={menuButtonRef}
          variant="ghost"
          size="sm"
          className="h-9 w-9 p-0 shrink-0"
          onClick={() => setDrawerOpen(true)}
          aria-label="Open navigation menu"
          aria-expanded={drawerOpen}
          aria-controls="staff-mobile-drawer"
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
        </Button>

        <Link
          to="/staff/deals"
          className="shrink-0 hover:opacity-80 transition-opacity"
          aria-label="DealDrop portal home"
        >
          <Logo size="sm" />
        </Link>
      </header>

      {/* Desktop fixed full-height sidebar (1024px+) */}
      <aside
        className="hidden lg:flex flex-col w-[240px] shrink-0 h-screen border-r border-border bg-surface"
        aria-label="Portal sidebar"
      >
        {/* Top: Brand */}
        <div className="h-14 px-4 flex items-center border-b border-border shrink-0">
          <Link
            to="/staff/deals"
            className="shrink-0 hover:opacity-80 transition-opacity focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-2 rounded"
            aria-label="DealDrop portal home"
          >
            <Logo size="md" />
          </Link>
        </div>

        {/* Middle: Role-based navigation (scrolls independently on very short screens) */}
        <nav className="flex-1 overflow-y-auto p-3 flex flex-col gap-1" aria-label="Staff navigation">
          {renderNavLinks()}
        </nav>

        {/* Bottom: User, Role, Theme, Sign out */}
        {renderSidebarFooter()}
      </aside>

      {/* Mobile / Tablet drawer (<1024px) */}
      {drawerOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />
          <aside
            id="staff-mobile-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Staff navigation"
            className="fixed inset-y-0 left-0 z-50 w-[256px] max-w-[85vw] bg-surface border-r border-border flex flex-col shadow-[var(--shadow-float)]"
          >
            <div className="h-14 px-4 flex items-center justify-between border-b border-border shrink-0">
              <Link
                to="/staff/deals"
                onClick={() => setDrawerOpen(false)}
                className="shrink-0 hover:opacity-80 transition-opacity"
                aria-label="DealDrop portal home"
              >
                <Logo size="md" />
              </Link>
              <Button
                ref={closeButtonRef}
                variant="ghost"
                size="sm"
                className="h-9 w-9 p-0 text-text-muted hover:text-text"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close navigation menu"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>

            <nav className="flex-1 overflow-y-auto p-3 flex flex-col gap-1" aria-label="Staff navigation">
              {renderNavLinks(() => setDrawerOpen(false))}
            </nav>

            {renderSidebarFooter()}
          </aside>
        </div>
      )}

      {/* Main content — only this area scrolls */}
      <main className="flex-1 min-w-0 overflow-y-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="max-w-6xl mx-auto">
          {children ?? <Outlet />}
        </div>
      </main>
    </div>
  );
}
