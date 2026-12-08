import { type ReactNode } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { ChevronDown, LogOut } from 'lucide-react';
import { useSession } from '@/features/auth/session';
import { useLogoutMutation } from '@/features/auth/hooks';
import { ThemeToggle } from '@/components/ui/theme-toggle';
import { Button } from '@/components/ui/button';
import { Logo } from '@/components/ui/logo';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuLabel,
} from '@/components/ui/dropdown-menu';
import { ROLE_LABELS } from '@/lib/status';
import { cn } from '@/lib/cn';

interface CustomerLayoutProps {
  children?: ReactNode;
}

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

export function CustomerLayout({ children }: CustomerLayoutProps) {
  const { user } = useSession();
  const logout = useLogoutMutation();

  function handleLogout() {
    logout.mutate(undefined);
  }

  return (
    <div className="min-h-screen bg-bg flex flex-col">
      {/* Top bar */}
      <header className="sticky top-0 z-30 bg-surface border-b border-border">
        <div className="w-full px-4 sm:px-6 lg:px-8 h-14 flex items-center gap-6">
          {/* Wordmark */}
          <Link
            to="/"
            className="shrink-0 hover:opacity-80 transition-opacity"
            aria-label="DealDrop home"
          >
            <Logo size="md" />
          </Link>

          {/* Desktop nav — hidden on mobile */}
          <nav className="hidden sm:flex items-center gap-0.5" aria-label="Main navigation">
            <NavLink to="/" end className={NAV_LINK_CLASS}>
              Deals
            </NavLink>
            <NavLink to="/my-reservations" className={NAV_LINK_CLASS}>
              My reservations
            </NavLink>
          </nav>

          {/* Right-side actions — pushed to the right */}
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

        {/* Mobile nav — full-width link row below the top bar */}
        <div className="sm:hidden border-t border-border">
          <nav
            className="w-full px-4 h-11 flex items-center gap-1"
            aria-label="Main navigation"
          >
            <NavLink to="/" end className={NAV_LINK_CLASS}>
              Deals
            </NavLink>
            <NavLink to="/my-reservations" className={NAV_LINK_CLASS}>
              My reservations
            </NavLink>
          </nav>
        </div>
      </header>

      {/* Page content */}
      <main className="flex-1 max-w-[1120px] mx-auto w-full px-4 py-8">
        {children ?? <Outlet />}
      </main>
    </div>
  );
}
