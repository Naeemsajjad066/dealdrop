import { Card } from '@/components/ui/card';
import { cn } from '@/lib/cn';
import { formatMoney } from '@/lib/money';
import type { Deal, DealMetrics } from '../../api';

interface DealDetailMetricsProps {
  deal: Deal;
  metrics: DealMetrics;
}

export function DealDetailMetrics({ deal, metrics }: DealDetailMetricsProps) {
  const { unitsSold, heldUnits, confirmedValue, outcomes } = metrics;

  const totalCapacity = deal.availableStock + unitsSold + heldUnits;
  const remainingPct =
    totalCapacity > 0
      ? Math.max(0, Math.min(100, (deal.availableStock / totalCapacity) * 100))
      : 0;

  const remainingBarClass =
    deal.availableStock <= 0
      ? 'bg-ink-muted'
      : remainingPct <= 20
        ? 'bg-accent'
        : 'bg-[var(--section-heading)]';

  const totalOut = outcomes.totalReservations;
  const activeCount = outcomes.held + outcomes.processing;

  const segments = [
    { key: 'confirmed', label: 'Confirmed', count: outcomes.confirmed, color: 'bg-success' },
    { key: 'held', label: 'Held', count: activeCount, color: 'bg-warning' },
    { key: 'cancelled', label: 'Cancelled', count: outcomes.cancelled, color: 'bg-danger' },
    { key: 'expired', label: 'Expired', count: outcomes.expired, color: 'bg-ink-muted/50' },
  ];

  const cardClass = 'p-5 flex flex-col justify-between gap-3';
  const metricLabel = 'text-xs font-medium text-ink-muted';
  const metricValue = 'text-[28px] font-bold text-text-strong leading-none tabular-nums';
  const metricSub = 'text-xs text-ink-muted tabular-nums';

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      {/* 1. Units sold */}
      <Card className={cardClass}>
        <span className={metricLabel}>Units sold</span>
        <div className="flex flex-col gap-1">
          <span className={metricValue}>{unitsSold.toLocaleString()}</span>
          <span className={metricSub}>
            {heldUnits > 0 ? `${heldUnits.toLocaleString()} currently held` : 'No active holds'}
          </span>
        </div>
      </Card>

      {/* 2. Remaining */}
      <Card className={cardClass}>
        <span className={metricLabel}>Remaining</span>
        <div className="flex flex-col gap-2">
          <div className="flex items-baseline gap-1.5 tabular-nums">
            <span className={metricValue}>{deal.availableStock.toLocaleString()}</span>
            <span className={metricSub}>/ {totalCapacity.toLocaleString()}</span>
          </div>
          <div
            className="h-1.5 w-full rounded-full bg-navy-100 overflow-hidden"
            role="presentation"
          >
            <div
              className={cn(
                'h-full rounded-full transition-all duration-200 motion-reduce:transition-none',
                remainingBarClass,
              )}
              style={{ width: `${remainingPct}%` }}
            />
          </div>
        </div>
      </Card>

      {/* 3. Confirmed value (key metric — 3px --accent top bar clipped to radius) */}
      <Card
        className={cn(
          cardClass,
          'relative overflow-hidden before:content-[""] before:absolute before:inset-x-0 before:top-0 before:h-[3px] before:bg-accent',
        )}
      >
        <span className={metricLabel}>Confirmed value</span>
        <div className="flex flex-col gap-1">
          <span className={metricValue}>{formatMoney(confirmedValue)}</span>
          <span className={metricSub}>From confirmed reservations</span>
        </div>
      </Card>

      {/* 4. Reservation outcomes */}
      <Card className={cardClass}>
        <div className="flex items-center justify-between gap-2">
          <span className={metricLabel}>Reservation outcomes</span>
          <span className="text-xs font-semibold text-text-strong tabular-nums">{totalOut}</span>
        </div>

        <div className="flex flex-col gap-2">
          {/* 8px rounded stacked bar */}
          <div
            className="h-2 w-full rounded-full bg-navy-100 overflow-hidden flex"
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

          {/* Legend */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-body tabular-nums">
            {segments.map((seg) => (
              <span key={seg.key} className="inline-flex items-center gap-1.5">
                <span className={cn('w-2 h-2 rounded-full shrink-0', seg.color)} aria-hidden="true" />
                <span className="text-ink-muted">{seg.label}</span>
                <span className="font-semibold text-ink-body">{seg.count}</span>
              </span>
            ))}
          </div>
        </div>
      </Card>
    </div>
  );
}
