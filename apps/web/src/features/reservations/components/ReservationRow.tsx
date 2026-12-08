import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Loader2,
  TimerOff,
  XCircle,
} from 'lucide-react';
import { cn } from '@/lib/cn';
import { formatMoney } from '@/lib/money';
import {
  RESERVATION_STATUS_BADGE,
  RESERVATION_STATUS_LABELS,
  type ReservationStatus,
} from '@/lib/status';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { useCountdown } from '@/hooks/useCountdown';
import { useCancelMutation } from '../hooks';
import { CancelReservationDialog } from './CancelReservationDialog';
import {
  canViewDeal,
  formatReservationDateTime,
  getReferenceCode,
  getStatusTimestamp,
} from '../utils';
import type { Reservation } from '../api';

interface ReservationRowProps {
  reservation: Reservation;
  onViewDetails: (reservation: Reservation) => void;
  onHoldExpired?: () => void;
}

const STATUS_ICONS: Record<ReservationStatus, typeof Clock> = {
  HELD: Clock,
  PAYMENT_PENDING: Loader2,
  CONFIRMED: CheckCircle2,
  CANCELLED: XCircle,
  EXPIRED: TimerOff,
};

export function ReservationRow({
  reservation,
  onViewDetails,
  onHoldExpired,
}: ReservationRowProps) {
  const [cancelOpen, setCancelOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [imgError, setImgError] = useState(false);

  const { mutate: cancel, isPending: cancelling } = useCancelMutation({
    reservationId: reservation.id,
    dealId: reservation.dealId,
    onSuccess: () => setCancelOpen(false),
  });

  const isHeld = reservation.status === 'HELD';
  const isPending = reservation.status === 'PAYMENT_PENDING';
  const isConfirmed = reservation.status === 'CONFIRMED';
  const isCancelled = reservation.status === 'CANCELLED';
  const isExpired = reservation.status === 'EXPIRED';
  const isMuted = isCancelled || isExpired;

  // Live server-synced countdown for HELD reservations
  const countdown = useCountdown(isHeld ? reservation.expiresAt : null);
  const wasActiveRef = useRef(!countdown.isDone);

  useEffect(() => {
    if (!isHeld) return;
    if (wasActiveRef.current && countdown.isDone) {
      wasActiveRef.current = false;
      onHoldExpired?.();
    } else if (!countdown.isDone) {
      wasActiveRef.current = true;
    }
  }, [isHeld, countdown.isDone, onHoldExpired]);

  const deal = reservation.deal;
  const dealTitle = deal?.title ?? 'Deal';
  const total = reservation.unitPrice * reservation.quantity;
  const refCode = getReferenceCode(reservation.id);
  const statusTime = getStatusTimestamp(reservation);
  const StatusIcon = STATUS_ICONS[reservation.status];
  const dealAvailable = canViewDeal(deal);

  async function handleCopyRef() {
    try {
      await navigator.clipboard.writeText(reservation.id);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard API unavailable; ignore silently
    }
  }

  const countdownLabel = (() => {
    if (countdown.isDone) return 'Hold expired';
    const hh = countdown.hours > 0 ? `${String(countdown.hours).padStart(2, '0')}:` : '';
    const mm = String(countdown.minutes).padStart(2, '0');
    const ss = String(countdown.seconds).padStart(2, '0');
    return `${hh}${mm}:${ss}`;
  })();

  const isUrgent = isHeld && !countdown.isDone && countdown.remainingMs < 60_000;

  return (
    <article
      className={cn(
        'rounded-xl border border-border bg-surface p-3.5 sm:p-4 transition-colors',
        isMuted ? 'bg-surface/70' : 'hover:border-border-strong',
      )}
    >
      <div className="flex flex-col sm:flex-row sm:items-center gap-3.5 sm:gap-4">
        {/* Top/Left: Thumbnail + Core Info */}
        <div className="flex items-start gap-3.5 flex-1 min-w-0">
          {/* 96-112px thumbnail */}
          <div className="w-24 sm:w-28 aspect-[4/3] rounded-lg border border-border/70 bg-surface-subtle overflow-hidden shrink-0">
            {deal?.imageUrl && !imgError ? (
              <img
                src={deal.imageUrl}
                alt={dealTitle}
                loading="lazy"
                className={cn(
                  'w-full h-full object-cover object-center',
                  isMuted && 'opacity-75',
                )}
                onError={() => setImgError(true)}
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center px-2 text-center">
                <span className="text-[11px] text-text-subtle">No image</span>
              </div>
            )}
          </div>

          {/* Title, Status, Reference, Timestamp */}
          <div className="flex-1 min-w-0 flex flex-col gap-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge
                variant={RESERVATION_STATUS_BADGE[reservation.status]}
                className="gap-1 px-2 py-0.5"
              >
                <StatusIcon
                  className={cn(
                    'h-3 w-3 shrink-0',
                    isPending && 'animate-spin',
                  )}
                  aria-hidden="true"
                />
                {RESERVATION_STATUS_LABELS[reservation.status]}
              </Badge>

              {/* Reference code + copy button */}
              <button
                type="button"
                onClick={() => void handleCopyRef()}
                className="inline-flex items-center gap-1 min-h-[28px] px-1.5 -mx-1.5 rounded text-xs font-mono text-text-muted hover:text-text hover:bg-surface-subtle transition-colors focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-2 cursor-pointer"
                aria-label={`Copy reservation reference ${refCode}`}
                title="Copy full reservation ID"
              >
                <span>#{refCode}</span>
                {copied ? (
                  <Check className="h-3 w-3 text-success" aria-hidden="true" />
                ) : (
                  <Copy className="h-3 w-3 opacity-60" aria-hidden="true" />
                )}
                {copied && (
                  <span className="font-sans text-[11px] text-success font-medium">
                    Copied
                  </span>
                )}
              </button>
            </div>

            <h3
              className={cn(
                'text-[15px] font-semibold leading-snug line-clamp-1',
                isMuted ? 'text-text-muted' : 'text-text',
              )}
            >
              {dealTitle}
            </h3>

            {/* Labelled date/time or live countdown */}
            {isHeld ? (
              <p
                className={cn(
                  'text-xs tabular flex items-center gap-1.5',
                  isUrgent ? 'text-danger font-medium' : 'text-warning font-medium',
                )}
                role="timer"
                aria-live="off"
              >
                <span>Expires in</span>
                <span className="font-mono">{countdownLabel}</span>
              </p>
            ) : isPending ? (
              <p className="text-xs text-text-muted tabular">
                {statusTime.label}: {formatReservationDateTime(statusTime.iso)} · Processing payment
              </p>
            ) : (
              <p className="text-xs text-text-muted tabular">
                {statusTime.label}: {formatReservationDateTime(statusTime.iso)}
              </p>
            )}
          </div>
        </div>

        {/* Bottom/Right: Price + Primary Action */}
        <div className="flex flex-col sm:items-end justify-between gap-2.5 pt-2.5 sm:pt-0 border-t sm:border-t-0 border-border/70 shrink-0">
          {/* Price */}
          <div className="flex sm:flex-col items-baseline sm:items-end justify-between gap-2 tabular">
            <span
              className={cn(
                'text-base font-semibold leading-none',
                isMuted ? 'text-text-muted' : 'text-text',
              )}
            >
              {formatMoney(total)}
            </span>
            {reservation.quantity > 1 && (
              <span className="text-xs text-text-muted">
                {reservation.quantity} × {formatMoney(reservation.unitPrice)}
              </span>
            )}
          </div>

          {/* Actions — >= 44px tap targets on mobile */}
          <div className="flex items-center gap-2 w-full sm:w-auto">
            {isHeld && (
              <>
                <Link
                  to={`/checkout/${reservation.id}`}
                  className={cn(
                    buttonVariants({ variant: 'primary', size: 'sm' }),
                    'flex-1 sm:flex-initial min-h-[44px] sm:min-h-[34px]',
                  )}
                >
                  Complete reservation
                </Link>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setCancelOpen(true)}
                  className="min-h-[44px] sm:min-h-[34px]"
                >
                  Cancel
                </Button>
              </>
            )}

            {isPending && (
              <Link
                to={`/checkout/${reservation.id}`}
                className={cn(
                  buttonVariants({ variant: 'secondary', size: 'sm' }),
                  'w-full sm:w-auto min-h-[44px] sm:min-h-[34px]',
                )}
              >
                View status
              </Link>
            )}

            {isConfirmed && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => onViewDetails(reservation)}
                className="w-full sm:w-auto min-h-[44px] sm:min-h-[34px]"
              >
                View details
              </Button>
            )}

            {isMuted && dealAvailable && (
              <Link
                to={`/deals/${deal!.id}`}
                className={cn(
                  buttonVariants({ variant: 'secondary', size: 'sm' }),
                  'w-full sm:w-auto min-h-[44px] sm:min-h-[34px]',
                )}
              >
                View deal
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* Cancel confirmation dialog (only for HELD) */}
      {isHeld && (
        <CancelReservationDialog
          open={cancelOpen}
          onOpenChange={setCancelOpen}
          onConfirm={() => cancel(reservation.id)}
          loading={cancelling}
          quantity={reservation.quantity}
        />
      )}
    </article>
  );
}
