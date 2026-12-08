/**
 * Customer deal list page — /
 *
 * design.md 10.2, requirements.md 7.3
 * - Filter chips (All, Live, Upcoming, Sold out, Ended)
 * - Sorted: Live → Scheduled (soonest) → Sold out → Ended
 * - Polls every 3 s when any deal is LIVE/SOLD_OUT, 15 s otherwise
 * - Pauses on hidden tab, refetches on focus
 * - Loading: skeleton grid
 * - Empty: plain message per design.md 11
 * - Error: message + retry
 */
import { useState } from 'react';
import { DealFilters } from '../components/customer/DealFilters';
import { DealGrid } from '../components/customer/DealGrid';
import { NoDealsCard } from '../components/customer/NoDealsCard';
import { ErrorState } from '@/components/ui/error-state';
import { Button } from '@/components/ui/button';
import { useLiveDeals } from '../hooks';
import { sortDeals } from '../sort';
import type { DealListFilters } from '../keys';
import type { DealStatus } from '@/lib/status';

const PAGE_SIZE = 12;

export function DealListPage() {
  const [filter, setFilter] = useState<string>('all');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  function handleFilterChange(nextFilter: string) {
    setFilter(nextFilter);
    setVisibleCount(PAGE_SIZE);
  }

  const filters: DealListFilters =
    filter === 'all' ? {} : { status: filter as DealStatus };

  const { data, isLoading, isError, error, refetch } = useLiveDeals(filters);

  const deals = data?.deals ? sortDeals(data.deals) : [];
  const visibleDeals = deals.slice(0, visibleCount);
  const liveCount = deals.filter((d) => d.status === 'LIVE').length;

  return (
    <div className="flex flex-col gap-6">
      {/* Masthead */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-border">
        <div className="flex flex-col gap-1 min-w-0">
          <h1 className="text-2xl sm:text-[28px] font-semibold text-text leading-tight tracking-[-0.02em]">
            Deals
          </h1>
          <p className="text-sm text-text-muted leading-5">
            Limited-stock offers. Prices and stock update live.
          </p>
        </div>

        {!isLoading && !isError && (
          <div className="inline-flex items-center gap-2 self-start sm:self-auto px-3 py-1.5 rounded-md bg-surface border border-border text-xs text-text-muted tabular shrink-0">
            <span
              className={
                liveCount > 0
                  ? 'w-1.5 h-1.5 rounded-full bg-success animate-pulse'
                  : 'w-1.5 h-1.5 rounded-full bg-text-subtle'
              }
              aria-hidden="true"
            />
            {liveCount > 0 ? (
              <span>
                <span className="font-medium text-text">{liveCount}</span> live now
              </span>
            ) : (
              <span>Live sync active</span>
            )}
          </div>
        )}
      </div>

      {/* Filter & summary bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <DealFilters value={filter} onChange={handleFilterChange} />

        {!isLoading && !isError && (
          <p className="text-xs text-text-muted tabular shrink-0">
            {deals.length} {deals.length === 1 ? 'offer' : 'offers'}
          </p>
        )}
      </div>

      {/* Content */}
      <div>
        {isLoading ? (
          <DealGrid deals={[]} loading skeletonCount={6} />
        ) : isError ? (
          <ErrorState error={error} onRetry={() => void refetch()} />
        ) : deals.length === 0 ? (
          <NoDealsCard filter={filter} onResetFilter={() => handleFilterChange('all')} />
        ) : (
          <div className="flex flex-col gap-8">
            <DealGrid deals={visibleDeals} />

            {visibleDeals.length < deals.length && (
              <div className="flex flex-col items-center gap-2">
                <p className="text-xs text-text-muted tabular">
                  Showing {visibleDeals.length} of {deals.length} offers
                </p>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
                  className="min-h-[44px] sm:min-h-[36px] px-5"
                >
                  Load more
                </Button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
