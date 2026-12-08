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
  DRAFT: 'bg-text-subtle',
  SCHEDULED: 'bg-accent',
  LIVE: 'bg-success animate-pulse',
  SOLD_OUT: 'bg-danger',
  ENDED: 'bg-text-subtle',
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
        'group flex flex-col h-full rounded-xl border border-border bg-surface overflow-hidden',
        'transition-all duration-200 hover:border-border-strong hover:shadow-[0_6px_20px_rgb(0_0_0/0.06)]',
        'focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-2',
      )}
      aria-label={`${deal.title} — ${isLive ? `${deal.availableStock} left` : deal.status.toLowerCase()}`}
    >
      {/* Image + floating status pill */}
      <div className="relative">
        <DealHero
          src={deal.imageUrl}
          alt={deal.title}
          className="aspect-[16/10] rounded-none border-b border-border/60"
          imgClassName={cn(
            'object-center',
            isDimmed ? 'opacity-90' : 'group-hover:scale-[1.03]',
          )}
        />

        <span
          className={cn(
            'absolute top-3 left-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md',
            'bg-surface/95 border border-border/80 shadow-xs text-xs font-medium leading-none',
            isDimmed ? 'text-text-muted' : 'text-text',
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
        {/* Title */}
        <h3 className="text-[16px] font-semibold text-text leading-[22px] tracking-[-0.015em] line-clamp-2 group-hover:text-accent transition-colors duration-150">
          {deal.title}
        </h3>

        {/* Pricing */}
        <div className="flex items-baseline flex-wrap gap-x-2 gap-y-1 tabular">
          <span className="text-[19px] leading-none font-bold tracking-[-0.02em] text-text">
            {formatMoney(deal.dealPrice)}
          </span>

          {hasDiscount && (
            <span className="text-xs text-text-subtle line-through">
              {formatMoney(deal.originalPrice)}
            </span>
          )}

          {pct > 0 && (
            <span
              className={cn(
                'ml-auto inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold leading-none',
                isDimmed
                  ? 'bg-surface-subtle text-text-muted'
                  : 'bg-success-subtle text-success',
              )}
            >
              {pct}% off
            </span>
          )}
        </div>

        {/* Live stock or upcoming countdown */}
        {isLive && (
          <StockBar available={deal.availableStock} initial={deal.initialStock} />
        )}

        {isScheduled && deal.goLiveAt && (
          <div className="rounded-md bg-surface-subtle px-3 py-2 flex items-center justify-between gap-2">
            <span className="text-xs text-text-muted">Starts in</span>
            <Countdown target={deal.goLiveAt} size="inline" doneLabel="Starting..." />
          </div>
        )}

        {/* Footer */}
        <div className="mt-auto pt-3 border-t border-border/70 flex items-center justify-between gap-2 text-xs">
          <span className="text-text-muted">
            Limit {deal.perCustomerLimit} per customer
          </span>
          <span
            className={cn(
              'inline-flex items-center gap-1 font-medium transition-colors duration-150 shrink-0',
              isDimmed
                ? 'text-text-muted group-hover:text-text'
                : 'text-text group-hover:text-accent',
            )}
          >
            {actionLabel}
            <ArrowRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5" />
          </span>
        </div>
      </div>
    </Link>
  );
}
