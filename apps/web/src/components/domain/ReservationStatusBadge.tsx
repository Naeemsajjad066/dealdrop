import { Badge } from '@/components/ui/badge';
import {
  RESERVATION_STATUS_LABELS,
  RESERVATION_STATUS_BADGE,
  type ReservationStatus,
} from '@/lib/status';

interface ReservationStatusBadgeProps {
  status: ReservationStatus;
  className?: string;
}

function ReservationStatusBadge({ status, className }: ReservationStatusBadgeProps) {
  const label = RESERVATION_STATUS_LABELS[status];
  const variant = RESERVATION_STATUS_BADGE[status];
  const isPending = status === 'PAYMENT_PENDING';

  return (
    <Badge variant={variant} dot={isPending} pulse={isPending} className={className}>
      {label}
    </Badge>
  );
}

export { ReservationStatusBadge };
