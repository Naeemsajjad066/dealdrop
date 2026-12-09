import { Archive, CalendarClock, FileEdit, PackageX } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { DEAL_STATUS_LABELS, DEAL_STATUS_BADGE, type DealStatus } from '@/lib/status';

interface DealStatusBadgeProps {
  status: DealStatus;
  className?: string;
}

const STATUS_ICONS: Partial<Record<DealStatus, typeof FileEdit>> = {
  DRAFT: FileEdit,
  SCHEDULED: CalendarClock,
  SOLD_OUT: PackageX,
  ENDED: Archive,
};

export function DealStatusBadge({ status, className }: DealStatusBadgeProps) {
  const isLive = status === 'LIVE';
  const Icon = STATUS_ICONS[status];

  return (
    <Badge
      variant={DEAL_STATUS_BADGE[status]}
      dot={isLive}
      pulse={isLive}
      dashed={status === 'DRAFT'}
      className={className}
    >
      {Icon && <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />}
      {DEAL_STATUS_LABELS[status]}
    </Badge>
  );
}
