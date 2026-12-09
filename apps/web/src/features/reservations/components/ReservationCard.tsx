/**
 * A single reservation card for the My Reservations grid.
 * Anatomy mirrors DealCard: full-width image on top, structured content below.
 *
 * Action matrix (requirements.md 7.6):
 *   HELD             → Hold countdown · Pay · Cancel
 *   PAYMENT_PENDING  → Processing indicator · View payment status
 *   CONFIRMED        → View deal
 *   CANCELLED        → View deal (ghost)
 *   EXPIRED          → View deal
 */
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ReservationStatusBadge } from '@/components/domain/ReservationStatusBadge';
import { Button, buttonVariants } from '@/components/ui/button';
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

  const isHeld      = reservation.status === 'HELD';
  const isPending   = reservation.status === 'PAYMENT_PENDING';
  const isExpired   = reservation.status === 'EXPIRED';
  const isConfirmed = reservation.status === 'CONFIRMED';
  const isCancelled = reservation.status === 'CANCELLED';
  const isDimmed    = isExpired || isCancelled;

  return (
    <article className="rounded-[var(--radius-lg)] border border-divider bg-surface overflow-hidden flex flex-col">

      {/* ── Full-width image — 16:9, same pattern as DealCard ─────────── */}
      <div className="w-full aspect-video bg-bg-sunken overflow-hidden rounded-t-[var(--radius-lg)]">
        {deal?.imageUrl ? (
          <img
            src={deal.imageUrl}
            alt={deal?.title ?? 'Deal'}
            loading="lazy"
            className={`w-full h-full object-cover transition-opacity duration-200 ${isDimmed ? 'opacity-50' : ''}`}
            onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <span className="text-xs text-ink-muted">No image</span>
          </div>
        )}
      </div>

      {/* ── Content area ──────────────────────────────────────────────── */}
      <div className="flex flex-col flex-1 p-4 gap-3">

        {/* Status badge + title */}
        <div className="flex flex-col gap-1.5">
          <ReservationStatusBadge status={reservation.status} className="self-start" />
          <p className="text-sm font-semibold text-navy-700 leading-snug line-clamp-2">
            {deal?.title ?? 'Deal'}
          </p>
        </div>

        {/* Price block */}
        <div className="flex flex-col gap-0.5">
          <p className="text-base font-semibold text-navy-900 tabular">
            {formatMoney(total)}
          </p>
          <p className="text-xs text-ink-muted tabular">
            {reservation.quantity} {reservation.quantity === 1 ? 'unit' : 'units'} × {formatMoney(reservation.unitPrice)}
          </p>
        </div>

        {/* Hold countdown — urgent tinted panel */}
        {isHeld && (
          <div className="rounded-md bg-warning-subtle border border-warning/20 px-3 py-2">
            <p className="text-[11px] font-medium text-warning mb-0.5 uppercase tracking-wide">Time left to pay</p>
            <HoldCountdown expiresAt={reservation.expiresAt} size="inline" className="pl-0" />
          </div>
        )}

        {/* Processing indicator */}
        {isPending && (
          <div className="rounded-[var(--radius-md)] bg-accent-tint border border-accent/20 px-3 py-2 flex items-center gap-2">
            <span
              className="inline-block w-3 h-3 border-2 border-accent border-t-transparent rounded-full animate-spin shrink-0"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <p className="text-xs font-medium text-accent-ink">Processing payment</p>
              <p className="text-xs text-ink-muted">This can take up to a minute.</p>
            </div>
          </div>
        )}

        {/* Footer — pushes to bottom, separator, actions + meta */}
        <div className="mt-auto pt-3 border-t border-divider flex items-center justify-between gap-2">
          {/* Actions */}
          <div className="flex items-center gap-1.5">
            {isHeld && (
              <>
                <Link
                  to={`/checkout/${reservation.id}`}
                  className={buttonVariants({ variant: 'primary', size: 'sm' })}
                >
                  Pay now
                </Link>
                <Button variant="danger" size="sm" onClick={() => setCancelOpen(true)}>
                  Cancel
                </Button>
              </>
            )}
            {isPending && (
              <Link
                to={`/checkout/${reservation.id}`}
                className={buttonVariants({ variant: 'secondary', size: 'sm' })}
              >
                View status
              </Link>
            )}
            {(isConfirmed || isExpired) && deal?.id && (
              <Link
                to={`/deals/${deal.id}`}
                className={buttonVariants({ variant: 'secondary', size: 'sm' })}
              >
                View deal
              </Link>
            )}
            {isCancelled && deal?.id && (
              <Link
                to={`/deals/${deal.id}`}
                className={buttonVariants({ variant: 'ghost', size: 'sm' })}
              >
                View deal
              </Link>
            )}
          </div>

          {/* Ref + date meta — right side */}
          <div className="flex flex-col items-end gap-0.5 shrink-0">
            <span className="text-[11px] font-mono text-ink-muted">
              {reservation.id.slice(0, 8).toUpperCase()}
            </span>
            <span className="text-[11px] text-ink-muted opacity-70">
              {new Date(reservation.createdAt).toLocaleDateString()}
            </span>
          </div>
        </div>
      </div>

      {/* ── Expandable history — sits below content, uses its own border-t ── */}
      <div className="px-4 pb-3">
        <ReservationHistory reservation={reservation} />
      </div>

      {/* ── Cancel dialog ──────────────────────────────────────────────── */}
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
