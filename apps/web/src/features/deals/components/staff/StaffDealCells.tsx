import { cn } from '@/lib/cn';
import { discountPercent, formatMoney } from '@/lib/money';
import type { Deal } from '../../api';
import { formatDealSchedule } from '../../staffUtils';

export function StockCell({ deal }: { deal: Deal }) {
  const sold = deal.confirmedUnits ?? 0;
  const held = deal.heldUnits ?? 0;
  const totalCapacity = deal.availableStock + sold + held;

  const pct =
    totalCapacity > 0
      ? Math.max(0, Math.min(100, (deal.availableStock / totalCapacity) * 100))
      : 0;

  const fillClass = pct <= 10 ? 'bg-danger' : pct <= 30 ? 'bg-warning' : 'bg-ink';

  return (
    <div className="flex flex-col gap-1.5 min-w-[128px] tabular">
      <div className="flex items-baseline justify-between gap-2 text-xs">
        <span className="font-medium text-text">{deal.availableStock} left</span>
        <span className="text-text-muted">
          {sold} sold{held > 0 ? ` · ${held} held` : ''}
        </span>
      </div>
      <div
        className="h-1 w-full bg-surface-inset overflow-hidden rounded-[2px]"
        role="presentation"
      >
        <div
          className={cn('h-full transition-all duration-300', fillClass)}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

export function PriceCell({ deal }: { deal: Deal }) {
  const hasDiscount = deal.originalPrice > deal.dealPrice;
  const pct = hasDiscount ? discountPercent(deal.originalPrice, deal.dealPrice) : 0;

  return (
    <div className="flex flex-col gap-0.5 tabular whitespace-nowrap">
      <span className="text-sm font-semibold text-text leading-tight">
        {formatMoney(deal.dealPrice)}
      </span>
      {hasDiscount && (
        <div className="flex items-center gap-1.5 text-[11px] leading-tight">
          <span className="text-text-subtle line-through">
            {formatMoney(deal.originalPrice)}
          </span>
          {pct > 0 && <span className="font-medium text-success">-{pct}%</span>}
        </div>
      )}
    </div>
  );
}

export function ScheduleCell({ deal }: { deal: Deal }) {
  const schedule = formatDealSchedule(deal.goLiveAt, deal.endAt);
  if (!schedule) {
    return <span className="text-xs text-text-subtle">—</span>;
  }

  return (
    <div className="flex flex-col gap-0.5 tabular">
      <span className="text-xs font-medium text-text whitespace-nowrap leading-tight">
        {schedule.dateLine}
      </span>
      {schedule.timeLine && (
        <span className="text-[11px] text-text-muted whitespace-nowrap leading-tight">
          {schedule.timeLine}
        </span>
      )}
    </div>
  );
}
