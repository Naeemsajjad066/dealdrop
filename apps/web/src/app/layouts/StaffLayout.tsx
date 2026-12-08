import { useState, type ReactNode } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { LogOut, Menu, X, LayoutList, BookOpen, Users } from 'lucide-react';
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
  const [drawerOpen, setDrawerOpen] = useState(false);

  function handleLogout() {
    logout.mutate(undefined);
  }

  const visibleItems = NAV_ITEMS.filter(
    (item) => !item.adminOnly || user?.role === 'ADMIN',
  );

  const navLinks = (onClick?: () => void) =>
    visibleItems.map((item) => (
      <NavLink
        key={item.to}
        to={item.to}
        onClick={onClick}
        className={({ isActive }) =>
          cn(
            'flex items-center gap-2.5 px-3 py-2 rounded-md text-sm transition-colors border-l-2',
            isActive
              ? 'bg-surface-subtle text-text font-medium border-ink'
              : 'text-text-muted hover:bg-surface-subtle hover:text-text border-transparent',
          )
        }
      >
        <item.icon className="h-4 w-4 shrink-0" />
        {item.label}
      </NavLink>
    ));

  return (
    <div className="h-screen overflow-hidden bg-bg flex flex-col">
      {/* Top bar */}
      <header className="sticky top-0 z-30 bg-surface border-b border-border shrink-0">
        <div className="px-4 h-14 flex items-center gap-3">
          {/* Mobile drawer toggle */}
          <Button
            variant="ghost"
            size="sm"
            className="lg:hidden shrink-0"
            onClick={() => setDrawerOpen((o) => !o)}
            aria-label="Toggle navigation"
          >
            {drawerOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </Button>

          {/* Wordmark */}
          <Link
            to="/staff/deals"
            className="shrink-0 hover:opacity-80 transition-opacity"
            aria-label="DealDrop home"
          >
            <Logo size="sm" />
          </Link>

          {/* Right-side actions */}
          <div className="flex items-center gap-2 ml-auto">
            {user && (
              <span className="hidden sm:block text-sm text-text-muted leading-tight">
                {user.name}
                <span className="mx-1.5 text-border-strong">·</span>
                <span className="text-text-subtle">{ROLE_LABELS[user.role]}</span>
              </span>
            )}
            <ThemeToggle />
            <Button
              variant="ghost"
              size="sm"
              onClick={handleLogout}
              className="gap-1.5 text-text-muted hover:text-text"
              aria-label="Sign out"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline text-sm">Sign out</span>
            </Button>
          </div>
        </div>
      </header>

      {/* Body: sidebar + content */}
      <div className="flex flex-1 overflow-hidden">
        {/* Sidebar — desktop */}
        <aside className="hidden lg:flex flex-col w-[232px] shrink-0 border-r border-border bg-surface overflow-y-auto">
          {/* Nav links */}
          <nav className="flex flex-col gap-0.5 p-2 flex-1" aria-label="Staff navigation">
            {navLinks()}
          </nav>

          {/* User block — pinned to bottom */}
          <div className="border-t border-border p-3">
            <div className="flex flex-col gap-0.5 px-1 py-1">
              <span className="text-sm font-medium text-text truncate">{user?.name}</span>
              <span className="text-xs text-text-subtle">{user ? ROLE_LABELS[user.role] : ''}</span>
            </div>
          </div>
        </aside>

        {/* Drawer — mobile */}
        {drawerOpen && (
          <>
            <div
              className="fixed inset-0 z-20 bg-black/40 lg:hidden"
              onClick={() => setDrawerOpen(false)}
              aria-hidden="true"
            />
            <aside className="fixed left-0 top-14 bottom-0 z-30 w-[232px] bg-surface border-r border-border flex flex-col lg:hidden">
              <nav className="flex flex-col gap-0.5 p-2 flex-1" aria-label="Staff navigation">
                {navLinks(() => setDrawerOpen(false))}
              </nav>
              <div className="border-t border-border p-3">
                <div className="flex flex-col gap-0.5 px-1 py-1">
                  <span className="text-sm font-medium text-text truncate">{user?.name}</span>
                  <span className="text-xs text-text-subtle">{user ? ROLE_LABELS[user.role] : ''}</span>
                </div>
              </div>
            </aside>
          </>
        )}

        {/* Main content — only this area scrolls */}
        <main className="flex-1 overflow-y-auto px-6 py-6">
          <div className="max-w-6xl mx-auto">
            {children ?? <Outlet />}
          </div>
        </main>
      </div>
    </div>
  );
}
