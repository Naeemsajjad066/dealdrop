/**
 * Order summary panel — left column of the checkout page.
 * Shows: deal image, title, quantity × unit price, total, hold countdown.
 * design.md 10.4 · requirements.md 7.5
 */
import { HoldCountdown } from '@/features/reservations/components/HoldCountdown';
import { formatMoney } from '@/lib/money';
import type { components } from '@/api/schema';

type Reservation = components['schemas']['Reservation'];

interface CheckoutSummaryProps {
  reservation: Reservation;
}

export function CheckoutSummary({ reservation }: CheckoutSummaryProps) {
  const deal = reservation.deal;
  const total = reservation.unitPrice * reservation.quantity;

  // Don't show the countdown once the hold is no longer relevant
  const showCountdown =
    reservation.status === 'HELD' || reservation.status === 'PAYMENT_PENDING';

  return (
    <div className="flex flex-col gap-5">
      <h2 className="text-lg font-semibold text-text">Order summary</h2>

      {/* Deal image + title */}
      <div className="flex gap-3">
        {deal?.imageUrl ? (
          <img
            src={deal.imageUrl}
            alt={deal.title ?? 'Deal'}
            className="w-20 h-20 rounded-lg border border-border object-cover shrink-0 bg-surface-subtle"
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).style.display = 'none';
            }}
          />
        ) : (
          <div className="w-20 h-20 rounded-lg border border-border bg-surface-subtle shrink-0" />
        )}
        <div className="flex flex-col gap-1 justify-center min-w-0">
          <p className="text-sm font-medium text-text leading-snug line-clamp-2">
            {deal?.title ?? 'Deal'}
          </p>
          {deal?.id && (
            <p className="text-xs text-text-muted">Deal ID: {deal.id.slice(0, 8)}…</p>
          )}
        </div>
      </div>

      {/* Line items */}
      <div className="rounded-lg border border-border bg-surface-subtle p-4 flex flex-col gap-2">
        <div className="flex justify-between text-sm">
          <span className="text-text-muted">Unit price</span>
          <span className="tabular font-medium text-text">{formatMoney(reservation.unitPrice)}</span>
        </div>
        <div className="flex justify-between text-sm">
          <span className="text-text-muted">Quantity</span>
          <span className="tabular font-medium text-text">{reservation.quantity}</span>
        </div>
        <div className="border-t border-border pt-2 mt-1 flex justify-between text-sm font-semibold">
          <span className="text-text">Total</span>
          <span className="tabular text-text">{formatMoney(total)}</span>
        </div>
      </div>

      {/* Hold countdown — only while the hold is still active */}
      {showCountdown && (
        <div className="rounded-lg border border-border bg-surface p-4">
          <p className="text-xs font-medium text-text-muted mb-2 uppercase tracking-wide">
            Hold expires in
          </p>
          <HoldCountdown expiresAt={reservation.expiresAt} size="title" />
        </div>
      )}
    </div>
  );
}
