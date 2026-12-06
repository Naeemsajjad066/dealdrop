import { Badge } from '@/components/ui/badge';
import {
  DEAL_STATUS_LABELS,
  DEAL_STATUS_BADGE,
  type DealStatus,
} from '@/lib/status';

interface DealStatusBadgeProps {
  status: DealStatus;
  className?: string;
}

function DealStatusBadge({ status, className }: DealStatusBadgeProps) {
  const label = DEAL_STATUS_LABELS[status];
  const variant = DEAL_STATUS_BADGE[status];
  const isLive = status === 'LIVE';

  return (
    <Badge variant={variant} dot={isLive} pulse={isLive} className={className}>
      {label}
    </Badge>
  );
}

export { DealStatusBadge };
