import { cn } from '@/lib/cn';
import { formatMoney } from '@/lib/money';
import type { Deal, DealMetrics } from '../../api';

interface DealDetailMetricsProps {
  deal: Deal;
  metrics: DealMetrics;
}

export function DealDetailMetrics({ deal, metrics }: DealDetailMetricsProps) {
  const { unitsSold, heldUnits, confirmedValue, outcomes } = metrics;

  // Total capacity = available + confirmed (sold) + held.
  // Accurate regardless of admin stock adjustments — derived from actual unit states,
  // not from initialStock (which is the creation value and never changes).
  const totalCapacity = deal.availableStock + unitsSold + heldUnits;
  const remainingPct =
    totalCapacity > 0
      ? Math.max(0, Math.min(100, (deal.availableStock / totalCapacity) * 100))
      : 0;

  const remainingBarClass =
    remainingPct <= 10
      ? 'bg-danger'
      : remainingPct <= 30
        ? 'bg-warning'
        : 'bg-success';

  const totalOut = outcomes.totalReservations;
  const activeCount = outcomes.held + outcomes.processing;

  const segments = [
    { key: 'confirmed', label: 'Confirmed', count: outcomes.confirmed, color: 'bg-success' },
    { key: 'held', label: 'Held', count: activeCount, color: 'bg-warning' },
    { key: 'cancelled', label: 'Cancelled', count: outcomes.cancelled, color: 'bg-danger' },
    { key: 'expired', label: 'Expired', count: outcomes.expired, color: 'bg-text-subtle' },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {/* 1. Units sold */}
      <div className="rounded-xl border border-border bg-surface p-5 flex flex-col justify-between gap-3">
        <span className="text-xs font-medium text-text-muted">Units sold</span>
        <div className="flex flex-col gap-1">
          <span className="text-2xl sm:text-[26px] font-semibold text-text leading-none tabular">
            {unitsSold.toLocaleString()}
          </span>
          <span className="text-xs text-text-subtle tabular">
            {heldUnits > 0 ? `${heldUnits.toLocaleString()} currently held` : 'No active holds'}
          </span>
        </div>
      </div>

      {/* 2. Remaining */}
      <div className="rounded-xl border border-border bg-surface p-5 flex flex-col justify-between gap-3">
        <span className="text-xs font-medium text-text-muted">Remaining</span>
        <div className="flex flex-col gap-2">
          <div className="flex items-baseline gap-1.5 tabular">
            <span className="text-2xl sm:text-[26px] font-semibold text-text leading-none">
              {deal.availableStock.toLocaleString()}
            </span>
            <span className="text-xs text-text-subtle">
              / {totalCapacity.toLocaleString()}
            </span>
          </div>
          <div
            className="h-1.5 w-full bg-surface-inset rounded-[2px] overflow-hidden"
            role="presentation"
          >
            <div
              className={cn(
                'h-full transition-all duration-200 motion-reduce:transition-none',
                remainingBarClass,
              )}
              style={{ width: `${remainingPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* 3. Confirmed value */}
      <div className="rounded-xl border border-border bg-surface p-5 flex flex-col justify-between gap-3">
        <span className="text-xs font-medium text-text-muted">Confirmed value</span>
        <div className="flex flex-col gap-1">
          <span className="text-2xl sm:text-[26px] font-semibold text-text leading-none tabular">
            {formatMoney(confirmedValue)}
          </span>
          <span className="text-xs text-text-subtle">
            From confirmed reservations
          </span>
        </div>
      </div>

      {/* 4. Reservation outcomes */}
      <div className="rounded-xl border border-border bg-surface p-5 flex flex-col justify-between gap-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-text-muted">Reservation outcomes</span>
          <span className="text-xs font-medium text-text tabular">{totalOut}</span>
        </div>

        <div className="flex flex-col gap-2">
          {/* Stacked bar */}
          <div
            className="h-2 w-full bg-surface-inset rounded-[2px] overflow-hidden flex"
            role="img"
            aria-label={
              totalOut > 0
                ? `${outcomes.confirmed} confirmed, ${activeCount} held, ${outcomes.cancelled} cancelled, ${outcomes.expired} expired`
                : 'No reservations yet'
            }
          >
            {totalOut > 0 &&
              segments.map((seg) =>
                seg.count > 0 ? (
                  <div
                    key={seg.key}
                    className={cn('h-full', seg.color)}
                    style={{ width: `${(seg.count / totalOut) * 100}%` }}
                  />
                ) : null,
              )}
          </div>

          {/* Compact legend */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-text-muted tabular">
            {segments.map((seg) => (
              <span key={seg.key} className="inline-flex items-center gap-1">
                <span className={cn('w-1.5 h-1.5 rounded-full shrink-0', seg.color)} aria-hidden="true" />
                <span>{seg.label}</span>
                <span className="font-medium text-text">{seg.count}</span>
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
