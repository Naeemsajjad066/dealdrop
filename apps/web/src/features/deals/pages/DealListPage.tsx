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
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { useLiveDeals } from '../hooks';
import { sortDeals } from '../sort';
import type { DealListFilters } from '../keys';
import type { DealStatus } from '@/lib/status';

export function DealListPage() {
  const [filter, setFilter] = useState<string>('all');

  const filters: DealListFilters =
    filter === 'all' ? {} : { status: filter as DealStatus };

  const { data, isLoading, isError, error, refetch } = useLiveDeals(filters);

  const deals = data?.deals ? sortDeals(data.deals) : [];

  return (
    <div>
      {/* Page header — design.md 10.2 */}
      <div className="mb-5">
        <h1 className="text-2xl font-semibold text-text">Deals</h1>
        <p className="mt-1 text-sm text-text-muted">
          Limited-stock offers. Prices and stock update live.
        </p>
      </div>

      {/* Filter chips */}
      <DealFilters value={filter} onChange={setFilter} />

      <div className="mt-6">
        {isLoading ? (
          <DealGrid deals={[]} loading skeletonCount={6} />
        ) : isError ? (
          <ErrorState error={error} onRetry={() => void refetch()} />
        ) : deals.length === 0 ? (
          <EmptyState
            title="No deals right now."
            description="New deals appear here when they are scheduled."
          />
        ) : (
          <DealGrid deals={deals} />
        )}
      </div>
    </div>
  );
}
