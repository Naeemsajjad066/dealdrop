import { useCallback, useMemo, useState } from 'react';
import { PAGINATION } from '@/constants/app.constants';
import type { DealStatus } from '@/lib/status';
import { DEAL_FILTER_ALL } from '../constants';
import { useLiveDeals } from '../hooks';
import type { DealListFilters } from '../keys';
import { sortDeals } from '../sort';

/**
 * Manages customer deal list filtering, sorting, live polling, and "Load more" pagination.
 */
export function useDealList() {
  const [filter, setFilter] = useState<string>(DEAL_FILTER_ALL);
  const [visibleCount, setVisibleCount] = useState<number>(
    PAGINATION.CUSTOMER_DEALS_PAGE_SIZE,
  );

  const handleFilterChange = useCallback((nextFilter: string) => {
    setFilter(nextFilter);
    setVisibleCount(PAGINATION.CUSTOMER_DEALS_PAGE_SIZE);
  }, []);

  const loadMore = useCallback(() => {
    setVisibleCount((c) => c + PAGINATION.CUSTOMER_DEALS_PAGE_SIZE);
  }, []);

  const filters: DealListFilters = useMemo(
    () => (filter === DEAL_FILTER_ALL ? {} : { status: filter as DealStatus }),
    [filter],
  );

  const { data, isLoading, isError, error, refetch } = useLiveDeals(filters);

  const deals = useMemo(
    () => (data?.deals ? sortDeals(data.deals) : []),
    [data?.deals],
  );

  const visibleDeals = useMemo(
    () => deals.slice(0, visibleCount),
    [deals, visibleCount],
  );

  const liveCount = useMemo(
    () => deals.filter((d) => d.status === 'LIVE').length,
    [deals],
  );

  return {
    filter,
    handleFilterChange,
    loadMore,
    deals,
    visibleDeals,
    liveCount,
    hasMore: visibleDeals.length < deals.length,
    isLoading,
    isError,
    error,
    refetch,
  };
}
