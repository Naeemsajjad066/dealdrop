import { useEffect, useState } from 'react';
import { TIMING } from '@/constants/app.constants';
import { useCountdown } from '@/hooks/useCountdown';
import { cn } from '@/lib/cn';
import { serverNow } from '@/lib/time';
import type { Reservation } from '../api';
import { formatReservationDateTime } from '../utils';

function HeldCountdownText({ expiresAt }: { expiresAt: string }) {
  const { hours, minutes, seconds, isDone, remainingMs } = useCountdown(expiresAt);
  if (isDone) {
    return <span className="text-xs font-medium text-danger tabular">Expired</span>;
  }
  const hh = hours > 0 ? `${String(hours).padStart(2, '0')}:` : '';
  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');
  const isUrgent = remainingMs < TIMING.URGENT_HOLD_MS;

  return (
    <span
      className={cn(
        'text-xs font-medium tabular font-mono whitespace-nowrap',
        isUrgent ? 'text-danger' : 'text-warning',
      )}
      role="timer"
    >
      {hh}
      {mm}:{ss} left
    </span>
  );
}

function ProcessingElapsedText({ startedAt }: { startedAt: string | null | undefined }) {
  const [nowMs, setNowMs] = useState(() => serverNow());

  useEffect(() => {
    if (!startedAt) return;
    const id = setInterval(() => setNowMs(serverNow()), TIMING.ELAPSED_TICK_MS);
    return () => clearInterval(id);
  }, [startedAt]);

  if (!startedAt) {
    return <span className="text-xs text-text-subtle">—</span>;
  }

  const elapsedSec = Math.max(0, Math.floor((nowMs - new Date(startedAt).getTime()) / 1000));
  const m = Math.floor(elapsedSec / 60);
  const s = elapsedSec % 60;

  return (
    <span className="text-xs text-accent font-medium tabular font-mono whitespace-nowrap">
      {String(m).padStart(2, '0')}:{String(s).padStart(2, '0')} elapsed
    </span>
  );
}

export function ReservationActivityCell({ reservation }: { reservation: Reservation }) {
  switch (reservation.status) {
    case 'HELD':
      return <HeldCountdownText expiresAt={reservation.expiresAt} />;
    case 'PAYMENT_PENDING':
      return <ProcessingElapsedText startedAt={reservation.activityAt} />;
    case 'CONFIRMED':
    case 'CANCELLED':
    case 'EXPIRED':
      return reservation.activityAt ? (
        <span className="text-xs text-text-muted tabular whitespace-nowrap">
          {formatReservationDateTime(reservation.activityAt)}
        </span>
      ) : (
        <span className="text-xs text-text-subtle">—</span>
      );
    default:
      return <span className="text-xs text-text-subtle">—</span>;
  }
}
