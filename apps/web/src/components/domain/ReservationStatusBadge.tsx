import { Badge } from '@/components/ui/badge';
import { RESERVATION_STATUS_LABELS, RESERVATION_STATUS_BADGE, type ReservationStatus } from '@/lib/status';

interface ReservationStatusBadgeProps {
  status: ReservationStatus;
  className?: string;
}

export function ReservationStatusBadge({ status, className }: ReservationStatusBadgeProps) {
  const isPending = status === 'PAYMENT_PENDING';
  return (
    <Badge variant={RESERVATION_STATUS_BADGE[status]} dot={isPending} pulse={isPending} className={className}>
      {RESERVATION_STATUS_LABELS[status]}
    </Badge>
  );
}
