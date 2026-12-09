import { type ReactNode } from 'react';
import { ChevronDown, LogOut } from 'lucide-react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Logo } from '@/components/ui/logo';
import { ThemeToggle } from '@/components/ui/theme-toggle';
import { ROUTES } from '@/constants/routes.constants';
import { useLogoutMutation } from '@/features/auth/hooks';
import { useSession } from '@/features/auth/session';
import { cn } from '@/lib/cn';
import { ROLE_LABELS } from '@/lib/status';

interface CustomerLayoutProps {
  children?: ReactNode;
}

const CUSTOMER_NAV_ITEMS = [
  { to: ROUTES.HOME, label: 'Deals', end: true },
  { to: ROUTES.MY_RESERVATIONS, label: 'My reservations', end: false },
] as const;

const NAV_LINK_CLASS = ({ isActive }: { isActive: boolean }) =>
  cn(
    'inline-flex items-center h-9 px-3.5 rounded-md text-sm transition-colors duration-150',
    isActive
      ? 'bg-surface-subtle text-text font-medium'
      : 'text-text-muted hover:text-text hover:bg-surface-subtle/60',
  );

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 0 || !parts[0]) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function CustomerNavLinks({ className }: { className: string }) {
  return (
    <nav className={className} aria-label="Main navigation">
      {CUSTOMER_NAV_ITEMS.map((item) => (
        <NavLink key={item.to} to={item.to} end={item.end} className={NAV_LINK_CLASS}>
          {item.label}
        </NavLink>
      ))}
    </nav>
  );
}

export function CustomerLayout({ children }: CustomerLayoutProps) {
  const { user } = useSession();
  const logout = useLogoutMutation();

  function handleLogout() {
    logout.mutate(undefined);
  }

  return (
    <div className="min-h-screen bg-bg flex flex-col">
      <header className="sticky top-0 z-30 bg-surface border-b border-border">
        <div className="w-full px-4 sm:px-6 lg:px-8 h-14 flex items-center gap-6">
          <Link
            to={ROUTES.HOME}
            className="shrink-0 hover:opacity-80 transition-opacity"
            aria-label="DealDrop home"
          >
            <Logo size="md" />
          </Link>

          <CustomerNavLinks className="hidden sm:flex items-center gap-0.5" />

          <div className="flex items-center gap-1.5 ml-auto">
            <ThemeToggle />

            {user && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="gap-2 pl-1.5 pr-2.5 h-9 rounded-md text-text-muted hover:text-text"
                  >
                    <span
                      className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-surface-inset text-text text-xs font-semibold tracking-tight shrink-0"
                      aria-hidden="true"
                    >
                      {getInitials(user.name)}
                    </span>
                    <span className="hidden sm:inline text-sm font-medium text-text">
                      {user.name}
                    </span>
                    <ChevronDown className="h-3.5 w-3.5 opacity-60" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-52">
                  <DropdownMenuLabel>
                    <div className="text-sm font-medium text-text">{user.name}</div>
                    <div className="text-xs text-text-muted font-normal mt-0.5">
                      {ROLE_LABELS[user.role]}
                    </div>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={handleLogout}
                    className="text-danger focus:text-danger gap-2"
                  >
                    <LogOut className="h-4 w-4" />
                    Sign out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        </div>

        <div className="sm:hidden border-t border-border">
          <CustomerNavLinks className="w-full px-4 h-11 flex items-center gap-1" />
        </div>
      </header>

      <main className="flex-1 max-w-[1120px] mx-auto w-full px-4 py-8">
        {children ?? <Outlet />}
      </main>
    </div>
  );
}
