import { ResourceStateView } from '@/components/common/ResourceStateView';
import { ROUTES } from '@/constants/routes.constants';
import { landingForRole } from '../guards';
import { useSession } from '../session';

export function NotFoundPage() {
  const { user } = useSession();
  const home = user ? landingForRole(user.role) : ROUTES.HOME;

  return (
    <ResourceStateView
      fullPage
      code="404"
      title="Page not found"
      description="The page you're looking for doesn't exist or has been moved."
      actionLabel="Go home"
      actionTo={home}
    />
  );
}
