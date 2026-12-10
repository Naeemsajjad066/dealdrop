/**
 * Analytics hooks.
 * frontend-modules.md M10
 */
import { useQuery } from '@tanstack/react-query';
import { getDealAnalytics } from './api';
import { analyticsKeys } from './keys';

/**
 * Fetches deal analytics. Refetches automatically when from/to change.
 * staleTime: 60 s — analytics are expensive to compute.
 */
export function useAnalytics(
  dealId: string,
  from?: string,
  to?: string,
) {
  return useQuery({
    queryKey: analyticsKeys.detail(dealId, from, to),
    queryFn:  () => getDealAnalytics(dealId, from, to),
    enabled:  Boolean(dealId),
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });
}
