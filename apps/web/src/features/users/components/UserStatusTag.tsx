/**
 * Active / Deactivated tag for a user row.
 * requirements.md 7.12, 9.3
 */
import { Badge } from '@/components/ui/badge';

interface UserStatusTagProps {
  isActive: boolean;
}

export function UserStatusTag({ isActive }: UserStatusTagProps) {
  return isActive ? (
    <Badge variant="success">Active</Badge>
  ) : (
    <Badge variant="danger">Deactivated</Badge>
  );
}
