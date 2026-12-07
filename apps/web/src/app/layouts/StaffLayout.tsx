import { useState, type ReactNode } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { LogOut, Menu, X, LayoutList, BookOpen, Users } from 'lucide-react';
import { useSession } from '@/features/auth/session';
import { useLogoutMutation } from '@/features/auth/hooks';
import { ThemeToggle } from '@/components/ui/theme-toggle';
import { Button } from '@/components/ui/button';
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
  { to: '/staff/deals', label: 'Deals', icon: LayoutList },
  { to: '/staff/reservations', label: 'Reservations', icon: BookOpen },
  { to: '/staff/users', label: 'Users', icon: Users, adminOnly: true },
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
            'flex items-center gap-2.5 px-3 py-2 rounded-md text-sm transition-colors',
            isActive
              ? 'bg-surface-subtle text-text font-medium'
              : 'text-text-muted hover:bg-surface-subtle hover:text-text',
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
        <div className="px-4 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            {/* Mobile drawer toggle */}
            <Button
              variant="ghost"
              size="sm"
              className="lg:hidden"
              onClick={() => setDrawerOpen((o) => !o)}
              aria-label="Toggle navigation"
            >
              {drawerOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </Button>
            <Link to="/staff/deals" className="text-base font-semibold text-text tracking-tight hover:opacity-80 transition-opacity">
              DealDrop
            </Link>
          </div>
          <div className="flex items-center gap-2">
            {user && (
              <span className="hidden sm:block text-sm text-text-muted">
                {user.name} · <span className="text-text-subtle">{ROLE_LABELS[user.role]}</span>
              </span>
            )}
            <ThemeToggle />
            <Button variant="ghost" size="sm" onClick={handleLogout} aria-label="Sign out">
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </header>

      {/* Body: sidebar + content — fills remaining viewport height exactly */}
      <div className="flex flex-1 overflow-hidden">
        {/* Sidebar — desktop, stays fixed while main scrolls */}
        <aside className="hidden lg:flex flex-col w-[232px] shrink-0 border-r border-border bg-surface py-4 px-2 gap-1 overflow-y-auto">
          {navLinks()}
        </aside>

        {/* Drawer — mobile */}
        {drawerOpen && (
          <>
            <div
              className="fixed inset-0 z-20 bg-black/40 lg:hidden"
              onClick={() => setDrawerOpen(false)}
              aria-hidden="true"
            />
            <aside className="fixed left-0 top-14 bottom-0 z-30 w-[232px] bg-surface border-r border-border py-4 px-2 flex flex-col gap-1 lg:hidden">
              {navLinks(() => setDrawerOpen(false))}
            </aside>
          </>
        )}

        {/* Main content — only this area scrolls */}
        <main className="flex-1 overflow-y-auto px-6 py-6">
          <div className="max-w-6xl">
            {children ?? <Outlet />}
          </div>
        </main>
      </div>
    </div>
  );
}
