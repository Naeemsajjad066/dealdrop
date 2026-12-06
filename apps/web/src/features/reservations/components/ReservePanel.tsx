/**
 * Reserve panel — plugged into the DealDetailPage sticky side card.
 * Handles quantity selection, usage display, and the reserve action.
 *
 * requirements.md 7.4 · modules.md 7.3 steps 4–6
 *
 * States:
 *   not live     → explanatory banner, no button
 *   sold out     → explanatory banner, no button
 *   limit reached → explanatory banner, no button
 *   live + quota > 0 → quantity stepper + line total + Reserve button
 *   in flight    → button loading
 */
import { useState } from 'react';
import { QuantityStepper } from '@/components/domain/QuantityStepper';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { formatMoney } from '@/lib/money';
import { getErrorMessage, isErrorCode } from '@/lib/errors';
import { useReserveMutation, useMyReservations } from '../hooks';
import { computeUsage, maxQuantity } from '../usage';
import type { components } from '@/api/schema';

type Deal = components['schemas']['Deal'];

interface ReservePanelProps {
  deal: Deal;
}

export function ReservePanel({ deal }: ReservePanelProps) {
  const [quantity, setQuantity] = useState(1);
  const [reserveError, setReserveError] = useState<string | null>(null);

  // Fetch the customer's own reservations so we can compute usage
  const { data: reservationsData } = useMyReservations({ dealId: deal.id });
  const reservations = reservationsData?.reservations ?? [];
  const usage = computeUsage(reservations, deal.id);
  const max = maxQuantity(deal, usage);

  const { mutate: reserve, isPending } = useReserveMutation({
    dealId: deal.id,
    onError: (err) => {
      setReserveError(getErrorMessage(err));
    },
  });

  // Keep quantity within new bounds when deal stock/usage changes
  const clampedQty = Math.min(quantity, Math.max(1, max));

  const isLive = deal.status === 'LIVE';
  const isSoldOut = deal.status === 'SOLD_OUT';
  const isLimitReached = isLive && max === 0 && usage >= deal.perCustomerLimit;
  const isStockExhausted = isLive && max === 0 && !isLimitReached;

  // ── Not live / sold out are handled by the parent with banners.
  // ── We render the panel only when LIVE; callers skip rendering when not live.
  if (!isLive) return null;

  function handleReserve() {
    setReserveError(null);
    reserve(clampedQty);
  }

  return (
    <div className="flex flex-col gap-4 pt-4 border-t border-border">
      {/* Usage display */}
      {usage > 0 && (
        <p className="text-xs text-text-muted">
          You hold{' '}
          <span className="font-medium text-text tabular">
            {usage}
          </span>{' '}
          of{' '}
          <span className="font-medium text-text tabular">
            {deal.perCustomerLimit}
          </span>{' '}
          allowed units.
        </p>
      )}

      {/* Limit reached */}
      {isLimitReached && (
        <p className="text-xs text-text-muted border border-border rounded-md px-3 py-2 bg-surface-subtle">
          You've reached the per-customer limit for this deal.
        </p>
      )}

      {/* Stock exhausted (not because of limit) */}
      {isStockExhausted && !isLimitReached && (
        <p className="text-xs text-text-muted border border-border rounded-md px-3 py-2 bg-surface-subtle">
          No units left to reserve. Cancellations may release stock.
        </p>
      )}

      {/* Active stepper */}
      {max > 0 && (
        <>
          <div className="flex items-center justify-between gap-3">
            <QuantityStepper
              value={clampedQty}
              min={1}
              max={max}
              onChange={(v) => {
                setQuantity(v);
                setReserveError(null);
              }}
              disabled={isPending}
            />
            <span className="text-sm font-medium text-text tabular">
              {formatMoney(deal.dealPrice * clampedQty)}
            </span>
          </div>

          <p className="text-xs text-text-subtle">
            You'll have{' '}
            <span className="font-medium text-text">
              {Math.round(deal.holdSeconds / 60)} minutes
            </span>{' '}
            to complete payment.
          </p>

          {/* Inline server error */}
          {reserveError && (
            <Alert variant="danger">
              <AlertDescription>{reserveError}</AlertDescription>
            </Alert>
          )}

          <Button
            variant="primary"
            size="lg"
            className="w-full"
            onClick={handleReserve}
            loading={isPending}
            disabled={isPending || clampedQty < 1}
          >
            Reserve
          </Button>
        </>
      )}
    </div>
  );
}
