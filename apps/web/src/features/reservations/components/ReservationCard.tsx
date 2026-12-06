/**
 * A single reservation row for the My Reservations list.
 * Shows: deal image + title, quantity, total, status badge, hold countdown,
 *        and context-aware action buttons.
 *
 * Action matrix (requirements.md 7.6):
 *   HELD             → Hold countdown · Pay (→ /checkout/:id) · Cancel
 *   PAYMENT_PENDING  → "Processing payment" indicator · link to checkout (no cancel)
 *   CONFIRMED        → View only
 *   CANCELLED        → View only
 *   EXPIRED          → View only · link to the deal
 */
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ReservationStatusBadge } from '@/components/domain/ReservationStatusBadge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { formatMoney } from '@/lib/money';
import { HoldCountdown } from './HoldCountdown';
import { CancelReservationDialog } from './CancelReservationDialog';
import { ReservationHistory } from './ReservationHistory';
import { useCancelMutation } from '../hooks';
import type { Reservation } from '../api';

interface ReservationCardProps {
  reservation: Reservation;
}

export function ReservationCard({ reservation }: ReservationCardProps) {
  const [cancelOpen, setCancelOpen] = useState(false);
  const { mutate: cancel, isPending: cancelling } = useCancelMutation({
    reservationId: reservation.id,
    dealId: reservation.dealId,
    onSuccess: () => setCancelOpen(false),
  });

  const deal = reservation.deal;
  const total = reservation.unitPrice * reservation.quantity;

  const isHeld = reservation.status === 'HELD';
  const isPending = reservation.status === 'PAYMENT_PENDING';
  const isExpired = reservation.status === 'EXPIRED';

  return (
    <article className="rounded-lg border border-border bg-surface p-4 flex flex-col gap-3">
      {/* Top row: image + main info */}
      <div className="flex gap-3">
        {/* Deal image thumbnail */}
        {deal?.imageUrl ? (
          <img
            src={deal.imageUrl}
            alt={deal.title ?? 'Deal'}
            className="w-16 h-16 rounded-md border border-border object-cover shrink-0 bg-surface-subtle"
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).style.display = 'none';
            }}
          />
        ) : (
          <div className="w-16 h-16 rounded-md border border-border bg-surface-subtle shrink-0" />
        )}

        {/* Info */}
        <div className="flex-1 min-w-0 flex flex-col gap-1">
          <div className="flex items-start justify-between gap-2">
            <p className="text-sm font-medium text-text leading-snug line-clamp-2">
              {deal?.title ?? 'Deal'}
            </p>
            <ReservationStatusBadge status={reservation.status} />
          </div>

          <div className="flex items-center gap-3 text-xs text-text-muted tabular">
            <span>
              {reservation.quantity} {reservation.quantity === 1 ? 'unit' : 'units'} ×{' '}
              {formatMoney(reservation.unitPrice)}
            </span>
            <span className="text-text-subtle">·</span>
            <span className="font-medium text-text">{formatMoney(total)}</span>
          </div>

          <p className="text-xs text-text-subtle">
            Reserved {new Date(reservation.createdAt).toLocaleDateString()}
          </p>
        </div>
      </div>

      {/* Hold countdown */}
      {isHeld && (
        <HoldCountdown expiresAt={reservation.expiresAt} size="inline" className="pl-0" />
      )}

      {/* Processing indicator */}
      {isPending && (
        <div className="flex items-center gap-2">
          <span
            className="inline-block w-3.5 h-3.5 border-2 border-accent border-t-transparent rounded-full animate-spin shrink-0"
            aria-hidden="true"
          />
          <span className="text-xs text-text-muted">Processing payment…</span>
          <Badge variant="accent" dot pulse className="ml-auto">
            Processing
          </Badge>
        </div>
      )}

      {/* Action buttons */}
      {(isHeld || isPending || isExpired) && (
        <div className="flex items-center gap-2 pt-1 border-t border-border">
          {isHeld && (
            <>
              <Link
                to={`/checkout/${reservation.id}`}
                className={buttonVariants({ variant: 'primary', size: 'sm' })}
              >
                Pay now
              </Link>
              <Button
                variant="danger"
                size="sm"
                onClick={() => setCancelOpen(true)}
              >
                Cancel
              </Button>
            </>
          )}

          {isPending && (
            <Link
              to={`/checkout/${reservation.id}`}
              className={buttonVariants({ variant: 'secondary', size: 'sm' })}
            >
              View payment status
            </Link>
          )}

          {isExpired && deal?.id && (
            <Link
              to={`/deals/${deal.id}`}
              className={buttonVariants({ variant: 'secondary', size: 'sm' })}
            >
              View deal
            </Link>
          )}
        </div>
      )}

      {/* Expandable history */}
      <ReservationHistory reservation={reservation} />

      {/* Cancel dialog */}
      <CancelReservationDialog
        open={cancelOpen}
        onOpenChange={setCancelOpen}
        onConfirm={() => cancel(reservation.id)}
        loading={cancelling}
        quantity={reservation.quantity}
      />
    </article>
  );
}
