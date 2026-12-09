import { ResourceStateView } from '@/components/common/ResourceStateView';
import { ROUTES } from '@/constants/routes.constants';
import { landingForRole } from '../guards';
import { useSession } from '../session';

export function ForbiddenPage() {
  const { user } = useSession();
  const home = user ? landingForRole(user.role) : ROUTES.LOGIN;

  return (
    <ResourceStateView
      fullPage
      code="403"
      title="Access denied"
      description="You don't have permission to view this page."
      actionLabel="Go to your home area"
      actionTo={home}
    />
  );
}
