/**
 * DealCard — customer-facing deal card.
 * design.md 8.6: badge in text area, hover border only, no lift/shadow.
 */
import { Link } from 'react-router-dom';
import { cn } from '@/lib/cn';
import { DealHero } from './DealHero';
import { DealStatusBadge } from '@/components/domain/DealStatusBadge';
import { Money } from '@/components/domain/Money';
import { StockBar } from '@/components/domain/StockBar';
import { Countdown } from '@/components/domain/Countdown';
import type { Deal } from '../../api';

interface DealCardProps {
  deal: Deal;
}

export function DealCard({ deal }: DealCardProps) {
  const isLive      = deal.status === 'LIVE';
  const isScheduled = deal.status === 'SCHEDULED';
  const isSoldOut   = deal.status === 'SOLD_OUT';
  const isEnded     = deal.status === 'ENDED';
  const isDimmed    = isSoldOut || isEnded;

  return (
    <Link
      to={`/deals/${deal.id}`}
      className={cn(
        'block rounded-lg border border-border bg-surface overflow-hidden',
        'transition-colors hover:border-border-strong',
        'focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-2',
      )}
      aria-label={`${deal.title} — ${isLive ? `${deal.availableStock} left` : deal.status.toLowerCase()}`}
    >
      <DealHero
        src={deal.imageUrl}
        alt={deal.title}
        imgClassName={isDimmed ? 'opacity-55' : undefined}
      />

      <div className="p-4 flex flex-col gap-2">
        <DealStatusBadge status={deal.status} className="self-start" />

        <h3 className="text-sm font-medium text-text leading-snug line-clamp-2">
          {deal.title}
        </h3>

        <Money amount={deal.dealPrice} originalAmount={deal.originalPrice} />

        {isLive && (
          <StockBar available={deal.availableStock} initial={deal.initialStock} className="mt-1" />
        )}

        {isScheduled && deal.goLiveAt && (
          <div className="mt-1">
            <Countdown target={deal.goLiveAt} size="inline" doneLabel="Starting..." />
            <p className="text-xs text-text-subtle mt-0.5">until it goes live</p>
          </div>
        )}

        {isSoldOut && <p className="text-xs text-danger font-medium mt-1">Sold out</p>}
        {isEnded   && <p className="text-xs text-text-subtle mt-1">Ended</p>}

        <p className="text-xs text-text-subtle">
          Limit {deal.perCustomerLimit} per customer
        </p>
      </div>
    </Link>
  );
}
