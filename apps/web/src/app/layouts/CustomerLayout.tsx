import { type ReactNode } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { LogOut, User } from 'lucide-react';
import { toast } from 'sonner';
import { useSession } from '@/features/auth/session';
import { useLogoutMutation } from '@/features/auth/hooks';
import { ThemeToggle } from '@/components/ui/theme-toggle';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuLabel,
} from '@/components/ui/dropdown-menu';
import { ROLE_LABELS } from '@/lib/status';

interface CustomerLayoutProps {
  children?: ReactNode;
}

export function CustomerLayout({ children }: CustomerLayoutProps) {
  const { user } = useSession();
  const logout = useLogoutMutation();

  function handleLogout() {
    logout.mutate(undefined, {
      onSuccess: () => toast.success('Signed out.'),
    });
  }

  return (
    <div className="min-h-screen bg-bg flex flex-col">
      {/* Top navigation */}
      <header className="sticky top-0 z-30 bg-surface border-b border-border">
        <div className="max-w-[1120px] mx-auto px-4 h-14 flex items-center justify-between gap-4">
          <Link to="/" className="text-base font-semibold text-text tracking-tight hover:opacity-80 transition-opacity">
            DealDrop
          </Link>

          <nav className="hidden sm:flex items-center gap-1" aria-label="Main navigation">
            <NavLink
              to="/"
              end
              className={({ isActive }) =>
                `px-3 py-1.5 text-sm rounded-md transition-colors ${isActive ? 'text-text font-medium' : 'text-text-muted hover:text-text hover:bg-surface-subtle'}`
              }
            >
              Deals
            </NavLink>
            <NavLink
              to="/my-reservations"
              className={({ isActive }) =>
                `px-3 py-1.5 text-sm rounded-md transition-colors ${isActive ? 'text-text font-medium' : 'text-text-muted hover:text-text hover:bg-surface-subtle'}`
              }
            >
              My reservations
            </NavLink>
          </nav>

          <div className="flex items-center gap-1">
            <ThemeToggle />
            {user && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="sm" className="gap-2">
                    <User className="h-4 w-4" />
                    <span className="hidden sm:inline text-sm">{user.name}</span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48">
                  <DropdownMenuLabel>
                    <div className="text-sm font-medium">{user.name}</div>
                    <div className="text-xs text-text-muted font-normal">{ROLE_LABELS[user.role]}</div>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={handleLogout} className="text-danger focus:text-danger">
                    <LogOut className="h-4 w-4" />
                    Sign out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        </div>
      </header>

      {/* Page content */}
      <main className="flex-1 max-w-[1120px] mx-auto w-full px-4 py-6">
        {children ?? <Outlet />}
      </main>
    </div>
  );
}
