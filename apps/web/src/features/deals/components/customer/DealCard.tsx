/**
 * DealCard — customer-facing deal card.
 */
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { cn } from '@/lib/cn';
import { formatMoney, discountPercent } from '@/lib/money';
import { DEAL_STATUS_LABELS, type DealStatus } from '@/lib/status';
import { DealHero } from './DealHero';
import { StockBar } from '@/components/domain/StockBar';
import { Countdown } from '@/components/domain/Countdown';
import type { Deal } from '../../api';

interface DealCardProps {
  deal: Deal;
}

const STATUS_DOT_CLASS: Record<DealStatus, string> = {
  DRAFT:     'bg-ink-muted opacity-50',
  SCHEDULED: 'bg-accent',
  LIVE:      'bg-success animate-pulse',
  SOLD_OUT:  'bg-danger',
  ENDED:     'bg-ink-muted opacity-50',
};

export function DealCard({ deal }: DealCardProps) {
  const isLive      = deal.status === 'LIVE';
  const isScheduled = deal.status === 'SCHEDULED';
  const isSoldOut   = deal.status === 'SOLD_OUT';
  const isEnded     = deal.status === 'ENDED';
  const isDimmed    = isSoldOut || isEnded;

  const hasDiscount = deal.originalPrice > deal.dealPrice;
  const pct = hasDiscount ? discountPercent(deal.originalPrice, deal.dealPrice) : 0;
  const actionLabel = isLive ? 'Reserve' : isScheduled ? 'Preview' : 'Details';

  return (
    <Link
      to={`/deals/${deal.id}`}
      className={cn(
        'group flex flex-col h-full rounded-[var(--radius-lg)] border border-divider bg-surface overflow-hidden no-underline hover:no-underline',
        // Hover: lift via navy-tinted shadow, border tightens to border-input weight
        'transition-all duration-[var(--duration-base)]',
        'hover:border-border-input hover:shadow-[var(--shadow-sm)]',
        'focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)]',
      )}
      aria-label={`${deal.title} — ${isLive ? `${deal.availableStock} left` : deal.status.toLowerCase()}`}
    >
      {/* Image + floating status pill */}
      <div className="relative">
        <DealHero
          src={deal.imageUrl}
          alt={deal.title}
          className="aspect-[16/10] rounded-none border-b border-divider"
          imgClassName={cn(
            'object-center',
            isDimmed ? 'opacity-80' : 'group-hover:scale-[1.03]',
          )}
        />

        <span
          className={cn(
            'absolute top-3 left-3 inline-flex items-center gap-1.5 px-2.5 py-1',
            'rounded-[var(--radius-md)] bg-surface/95 border border-divider',
            'shadow-[var(--shadow-xs)] text-xs font-medium leading-none',
            isDimmed ? 'text-ink-muted' : 'text-[var(--dialog-title)]',
          )}
        >
          <span
            className={cn('w-1.5 h-1.5 rounded-full shrink-0', STATUS_DOT_CLASS[deal.status])}
            aria-hidden="true"
          />
          {DEAL_STATUS_LABELS[deal.status]}
        </span>
      </div>

      {/* Content */}
      <div className="p-4 sm:p-5 flex-1 flex flex-col gap-3.5">
        {/* Title — hover tints to link */}
        <h3 className="text-base font-semibold text-[var(--dialog-title)] leading-snug tracking-[-0.015em] line-clamp-2 group-hover:text-link transition-colors duration-[var(--duration-fast)]">
          {deal.title}
        </h3>

        {/* Pricing */}
        <div className="flex items-baseline flex-wrap gap-x-2 gap-y-1 tabular">
          <span className="text-[19px] leading-none font-bold tracking-[-0.02em] text-navy-900">
            {formatMoney(deal.dealPrice)}
          </span>

          {hasDiscount && (
            <span className="text-xs text-ink-muted line-through">
              {formatMoney(deal.originalPrice)}
            </span>
          )}

          {pct > 0 && (
            <span
              className={cn(
                'ml-auto inline-flex items-center px-2 py-0.5 rounded-[var(--radius-sm)] text-[11px] font-semibold leading-none',
                isDimmed
                  ? 'bg-navy-100 text-ink-muted'
                  : 'bg-success-subtle text-success',
              )}
            >
              {pct}% off
            </span>
          )}
        </div>

        {/* Live stock bar */}
        {isLive && (
          <StockBar available={deal.availableStock} initial={deal.initialStock} />
        )}

        {/* Scheduled countdown */}
        {isScheduled && deal.goLiveAt && (
          <div className="rounded-[var(--radius-md)] bg-navy-100 px-3 py-2 flex items-center justify-between gap-2">
            <span className="text-xs text-ink-muted">Starts in</span>
            <Countdown target={deal.goLiveAt} size="inline" doneLabel="Starting..." />
          </div>
        )}

        {/* Footer */}
        <div className="mt-auto pt-3 border-t border-divider flex items-center justify-between gap-2 text-xs">
          <span className="text-ink-muted">
            Limit {deal.perCustomerLimit} per customer
          </span>
          <span
            className={cn(
              'inline-flex items-center gap-1 font-medium transition-colors duration-[var(--duration-fast)] shrink-0',
              isDimmed
                ? 'text-ink-muted group-hover:text-text-strong'
                : 'text-[var(--dialog-title)] group-hover:text-link',
            )}
          >
            {actionLabel}
            <ArrowRight className="h-3.5 w-3.5 transition-transform duration-[var(--duration-fast)] group-hover:translate-x-0.5" />
          </span>
        </div>
      </div>
    </Link>
  );
}
