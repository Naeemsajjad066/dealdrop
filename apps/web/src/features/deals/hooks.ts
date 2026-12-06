import { useQuery } from '@tanstack/react-query';
import { dealKeys, type DealListFilters } from './keys';
import { listDeals, getDeal } from './api';
import { usePageVisibility } from '@/hooks/usePageVisibility';
import { POLL_FAST_MS, POLL_SLOW_MS } from './constants';
import { isUuid } from '@/lib/uuid';

// ─── List hooks ───────────────────────────────────────────────────────────────

/**
 * Fetch all deals (optionally filtered by status).
 * No polling — use useLiveDeals for the customer-facing list.
 */
export function useDeals(filters: DealListFilters = {}) {
  return useQuery({
    queryKey: dealKeys.list(filters),
    queryFn: () => listDeals(filters),
  });
}

/**
 * Customer deal list with live polling.
 * - Polls every 3 s when any deal is LIVE or SOLD_OUT.
 * - Polls every 15 s otherwise.
 * - Pauses when the tab is hidden; refetches immediately on focus.
 */
export function useLiveDeals(filters: DealListFilters = {}) {
  const isVisible = usePageVisibility();

  return useQuery({
    queryKey: dealKeys.list(filters),
    queryFn: () => listDeals(filters),
    refetchOnWindowFocus: true,
    refetchIntervalInBackground: false,
    // Interval is computed dynamically from the last result
    refetchInterval: (query) => {
      if (!isVisible) return false;
      const deals = query.state.data?.deals ?? [];
      const hasActive = deals.some(
        (d) => d.status === 'LIVE' || d.status === 'SOLD_OUT',
      );
      return hasActive ? POLL_FAST_MS : POLL_SLOW_MS;
    },
  });
}

// ─── Detail hooks ─────────────────────────────────────────────────────────────

/**
 * Fetch a single deal. Validates the UUID before calling the API.
 */
export function useDeal(id: string) {
  return useQuery({
    queryKey: dealKeys.detail(id),
    queryFn: () => getDeal(id),
    enabled: isUuid(id),
  });
}

/**
 * Single deal with live polling — used on the detail page.
 * Same interval logic as useLiveDeals.
 */
export function useLiveDeal(id: string) {
  const isVisible = usePageVisibility();

  return useQuery({
    queryKey: dealKeys.detail(id),
    queryFn: () => getDeal(id),
    enabled: isUuid(id),
    refetchOnWindowFocus: true,
    refetchIntervalInBackground: false,
    refetchInterval: (query) => {
      if (!isVisible) return false;
      const status = query.state.data?.deal?.status;
      if (status === 'LIVE' || status === 'SOLD_OUT') return POLL_FAST_MS;
      return POLL_SLOW_MS;
    },
  });
}
