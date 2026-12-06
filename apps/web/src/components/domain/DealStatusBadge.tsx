import { Badge } from '@/components/ui/badge';
import { DEAL_STATUS_LABELS, DEAL_STATUS_BADGE, type DealStatus } from '@/lib/status';

interface DealStatusBadgeProps {
  status: DealStatus;
  className?: string;
}

export function DealStatusBadge({ status, className }: DealStatusBadgeProps) {
  const isLive = status === 'LIVE';
  return (
    <Badge variant={DEAL_STATUS_BADGE[status]} dot={isLive} pulse={isLive} className={className}>
      {DEAL_STATUS_LABELS[status]}
    </Badge>
  );
}
