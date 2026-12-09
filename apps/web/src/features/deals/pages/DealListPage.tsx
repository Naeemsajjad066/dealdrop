/**
 * Customer deal list page — /
 */
import { Button } from '@/components/ui/button';
import { ErrorState } from '@/components/ui/error-state';
import { DealFilters } from '../components/customer/DealFilters';
import { DealGrid } from '../components/customer/DealGrid';
import { NoDealsCard } from '../components/customer/NoDealsCard';
import { DEAL_FILTER_ALL, DEAL_LIST_SKELETON_COUNT } from '../constants';
import { useDealList } from '../hooks/useDealList';

export function DealListPage() {
  const {
    filter,
    handleFilterChange,
    loadMore,
    deals,
    visibleDeals,
    liveCount,
    hasMore,
    isLoading,
    isError,
    error,
    refetch,
  } = useDealList();

  return (
    <div className="flex flex-col gap-6">
      {/* Masthead */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-divider">
        <div className="flex flex-col gap-1 min-w-0">
          <h1 className="text-2xl sm:text-[28px] font-semibold text-[var(--dialog-title)] leading-tight tracking-[-0.02em]">
            Deals
          </h1>
          <p className="text-sm text-ink-muted leading-5">
            Limited-stock offers. Prices and stock update live.
          </p>
        </div>

        {!isLoading && !isError && (
          <div className="inline-flex items-center gap-2 self-start sm:self-auto px-3 py-1.5 rounded-[var(--radius-md)] bg-surface border border-divider text-xs text-ink-muted tabular shrink-0">
            <span
              className={
                liveCount > 0
                  ? 'w-1.5 h-1.5 rounded-full bg-success animate-pulse'
                  : 'w-1.5 h-1.5 rounded-full bg-ink-muted opacity-40'
              }
              aria-hidden="true"
            />
            {liveCount > 0 ? (
              <span>
                <span className="font-medium text-text-strong">{liveCount}</span> live now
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
          <p className="text-xs text-ink-muted tabular shrink-0">
            {deals.length} {deals.length === 1 ? 'offer' : 'offers'}
          </p>
        )}
      </div>

      {/* Content */}
      <div>
        {isLoading ? (
          <DealGrid deals={[]} loading skeletonCount={DEAL_LIST_SKELETON_COUNT} />
        ) : isError ? (
          <ErrorState error={error} onRetry={() => void refetch()} />
        ) : deals.length === 0 ? (
          <NoDealsCard
            filter={filter}
            onResetFilter={() => handleFilterChange(DEAL_FILTER_ALL)}
          />
        ) : (
          <div className="flex flex-col gap-8">
            <DealGrid deals={visibleDeals} />

            {hasMore && (
              <div className="flex flex-col items-center gap-2">
                <p className="text-xs text-ink-muted tabular">
                  Showing {visibleDeals.length} of {deals.length} offers
                </p>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={loadMore}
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
