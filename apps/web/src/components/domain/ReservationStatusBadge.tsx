import { CheckCircle2, Clock, Loader2, TimerOff, XCircle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/cn';
import { RESERVATION_STATUS_LABELS, RESERVATION_STATUS_BADGE, type ReservationStatus } from '@/lib/status';

interface ReservationStatusBadgeProps {
  status: ReservationStatus;
  className?: string;
}

const STATUS_ICONS: Record<ReservationStatus, typeof Clock> = {
  HELD: Clock,
  PAYMENT_PENDING: Loader2,
  CONFIRMED: CheckCircle2,
  CANCELLED: XCircle,
  EXPIRED: TimerOff,
};

export function ReservationStatusBadge({ status, className }: ReservationStatusBadgeProps) {
  const isPending = status === 'PAYMENT_PENDING';
  const Icon = STATUS_ICONS[status];

  return (
    <Badge variant={RESERVATION_STATUS_BADGE[status]} className={cn('gap-1', className)}>
      <Icon
        className={cn('h-3 w-3 shrink-0', isPending && 'animate-spin')}
        aria-hidden="true"
      />
      {RESERVATION_STATUS_LABELS[status]}
    </Badge>
  );
}
