/**
 * DealCard — customer-facing deal card.
 *
 * Design.md 8.6 anatomy:
 *   - 4:3 image, 1px border, radius 8
 *   - Status badge in the TEXT area, not over the image
 *   - Sold-out: image at 55% opacity
 *   - Scheduled: countdown to goLiveAt replaces stock bar
 *   - Ended: muted treatment
 *   - Hover: border becomes border-strong only (no lift, no shadow)
 */
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { cn } from '@/lib/cn';
import { DealStatusBadge } from '@/components/domain/DealStatusBadge';
import { Money } from '@/components/domain/Money';
import { StockBar } from '@/components/domain/StockBar';
import { Countdown } from '@/components/domain/Countdown';
import type { Deal } from '../../api';

interface DealCardProps {
  deal: Deal;
}

export function DealCard({ deal }: DealCardProps) {
  const [imgError, setImgError] = useState(false);
  const isSoldOut = deal.status === 'SOLD_OUT';
  const isEnded = deal.status === 'ENDED';
  const isLive = deal.status === 'LIVE';
  const isScheduled = deal.status === 'SCHEDULED';
  const isDimmed = isSoldOut || isEnded;

  return (
    <Link
      to={`/deals/${deal.id}`}
      className={cn(
        'group block rounded-lg border border-border bg-surface overflow-hidden',
        'transition-colors hover:border-border-strong',
        'focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-2',
      )}
      aria-label={`${deal.title} — ${deal.status === 'LIVE' ? `${deal.availableStock} left` : deal.status.toLowerCase()}`}
    >
      {/* 4:3 image */}
      <div className="relative w-full aspect-[4/3] bg-surface-subtle overflow-hidden">
        {!imgError && deal.imageUrl ? (
          <img
            src={deal.imageUrl}
            alt={deal.title}
            loading="lazy"
            className={cn(
              'w-full h-full object-cover',
              isDimmed && 'opacity-55',
            )}
            onError={() => setImgError(true)}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <span className="text-xs text-text-subtle">No image</span>
          </div>
        )}
      </div>

      {/* Text area */}
      <div className="p-4 flex flex-col gap-2">
        {/* Badge in text area, not on image */}
        <DealStatusBadge status={deal.status} className="self-start" />

        {/* Title */}
        <h3 className="text-sm font-medium text-text leading-snug line-clamp-2">
          {deal.title}
        </h3>

        {/* Price block */}
        <Money
          amount={deal.dealPrice}
          originalAmount={deal.originalPrice}
          size="md"
        />

        {/* Live: stock bar */}
        {isLive && (
          <StockBar
            available={deal.availableStock}
            initial={deal.initialStock}
            className="mt-1"
          />
        )}

        {/* Scheduled: go-live countdown */}
        {isScheduled && deal.goLiveAt && (
          <div className="mt-1">
            <Countdown
              target={deal.goLiveAt}
              size="inline"
              doneLabel="Starting..."
            />
            <p className="text-xs text-text-subtle mt-0.5">until it goes live</p>
          </div>
        )}

        {/* Sold out */}
        {isSoldOut && (
          <p className="text-xs text-danger font-medium mt-1">Sold out</p>
        )}

        {/* Ended */}
        {isEnded && (
          <p className="text-xs text-text-subtle mt-1">Ended</p>
        )}

        {/* Per-customer limit */}
        <p className="text-xs text-text-subtle">
          Limit {deal.perCustomerLimit} per customer
        </p>
      </div>
    </Link>
  );
}
