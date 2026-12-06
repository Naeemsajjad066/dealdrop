import { Link } from 'react-router-dom';
import { useSession } from '../session';
import { landingForRole } from '../guards';
import { buttonVariants } from '@/components/ui/button';

export function NotFoundPage() {
  const { user } = useSession();
  const home = user ? landingForRole(user.role) : '/';

  return (
    <div className="min-h-screen bg-bg flex flex-col items-start justify-center px-6 py-12 max-w-md mx-auto">
      <p className="text-xs font-medium text-text-muted uppercase tracking-wide mb-3">404</p>
      <h1 className="text-2xl font-semibold text-text mb-2">Page not found</h1>
      <p className="text-sm text-text-muted mb-6">
        The page you're looking for doesn't exist or has been moved.
      </p>
      <Link to={home} className={buttonVariants({ variant: 'secondary' })}>
        Go home
      </Link>
    </div>
  );
}
