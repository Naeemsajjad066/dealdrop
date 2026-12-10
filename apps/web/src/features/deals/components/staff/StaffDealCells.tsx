import { StockBar } from '@/components/domain/StockBar';
import { discountPercent, formatMoney } from '@/lib/money';
import type { Deal } from '../../api';
import { formatDealSchedule } from '../../staffUtils';

export function StockCell({ deal }: { deal: Deal }) {
  const sold = deal.confirmedUnits ?? 0;
  const held = deal.heldUnits ?? 0;
  const totalCapacity = deal.availableStock + sold + held;

  return (
    <StockBar
      available={deal.availableStock}
      initial={deal.initialStock}
      total={totalCapacity}
      sold={sold}
      held={held}
      className="min-w-[128px]"
    />
  );
}

export function PriceCell({ deal }: { deal: Deal }) {
  const hasDiscount = deal.originalPrice > deal.dealPrice;
  const pct = hasDiscount ? discountPercent(deal.originalPrice, deal.dealPrice) : 0;

  return (
    <div className="flex flex-col gap-0.5 tabular whitespace-nowrap">
      <span className="text-sm font-semibold text-navy-900 leading-tight">
        {formatMoney(deal.dealPrice)}
      </span>
      {hasDiscount && (
        <div className="flex items-center gap-1.5 text-[11px] leading-tight">
          <span className="text-ink-muted line-through">
            {formatMoney(deal.originalPrice)}
          </span>
          {pct > 0 && (
            <span className="inline-flex items-center px-1.5 py-0.5 rounded-[var(--radius-full)] bg-success-subtle text-success text-[11px] font-semibold leading-none">
              -{pct}%
            </span>
          )}
        </div>
      )}
    </div>
  );
}

export function ScheduleCell({ deal }: { deal: Deal }) {
  const schedule = formatDealSchedule(deal.goLiveAt, deal.endAt);
  if (!schedule) {
    return <span className="text-xs text-ink-muted opacity-50">—</span>;
  }

  return (
    <div className="flex flex-col gap-0.5 tabular">
      <span className="text-xs font-medium text-navy-700 whitespace-nowrap leading-tight">
        {schedule.dateLine}
      </span>
      {schedule.timeLine && (
        <span className="text-[11px] text-ink-muted whitespace-nowrap leading-tight">
          {schedule.timeLine}
        </span>
      )}
    </div>
  );
}
