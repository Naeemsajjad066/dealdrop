/**
 * Success view — shown when reservation reaches CONFIRMED.
 * requirements.md 7.5.1 (4242 card outcome)
 */
import { Link } from 'react-router-dom';
import { buttonVariants } from '@/components/ui/button';
import { formatMoney } from '@/lib/money';
import type { components } from '@/api/schema';

type Reservation = components['schemas']['Reservation'];

interface PaymentSuccessProps {
  reservation: Reservation;
}

export function PaymentSuccess({ reservation }: PaymentSuccessProps) {
  const deal = reservation.deal;
  const total = reservation.unitPrice * reservation.quantity;

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col gap-1">
        <p className="text-xs font-medium text-success uppercase tracking-wide">
          Order confirmed
        </p>
        <h1 className="text-2xl font-semibold text-text">
          Payment successful
        </h1>
        <p className="text-sm text-text-muted">
          Your reservation is confirmed.
        </p>
      </div>

      {/* Order reference */}
      <div className="rounded-lg border border-border bg-surface-subtle p-4 flex flex-col gap-2">
        <div className="flex justify-between text-sm">
          <span className="text-text-muted">Reference</span>
          <span className="font-mono text-text tabular text-xs">{reservation.id}</span>
        </div>
        {deal?.title && (
          <div className="flex justify-between text-sm">
            <span className="text-text-muted">Deal</span>
            <span className="font-medium text-text">{deal.title}</span>
          </div>
        )}
        <div className="flex justify-between text-sm">
          <span className="text-text-muted">Quantity</span>
          <span className="tabular text-text">{reservation.quantity}</span>
        </div>
        <div className="border-t border-border pt-2 mt-1 flex justify-between text-sm font-semibold">
          <span className="text-text">Total paid</span>
          <span className="tabular text-text">{formatMoney(total)}</span>
        </div>
      </div>

      {/* Actions */}
      <div className="flex flex-col gap-2 sm:flex-row">
        <Link
          to="/my-reservations"
          className={buttonVariants({ variant: 'primary', size: 'md' })}
        >
          My reservations
        </Link>
        <Link
          to="/"
          className={buttonVariants({ variant: 'secondary', size: 'md' })}
        >
          Browse deals
        </Link>
      </div>
    </div>
  );
}
