import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { dealKeys, type DealListFilters } from './keys';
import {
  listDeals, getDeal,
  createDeal, updateDeal, deleteDeal,
  scheduleDeal, unscheduleDeal, endDeal, adjustStock,
  type DealFormInput, type ScheduleDealInput, type AdjustStockInput,
} from './api';
import { usePageVisibility } from '@/hooks/usePageVisibility';
import { POLL_FAST_MS, POLL_SLOW_MS } from './constants';
import { getErrorMessage } from '@/lib/errors';
import { isUuid } from '@/lib/uuid';
import { reservationKeys } from '@/features/reservations/keys';

// ─── List hooks ───────────────────────────────────────────────────────────────

/**
 * Fetch all deals (optionally filtered by status).
 * With optional polling for staff views to see real-time stock updates.
 * Use useLiveDeals for the customer-facing list with guaranteed polling.
 */
export function useDeals(filters: DealListFilters = {}, options?: { enablePolling?: boolean }) {
  const isVisible = usePageVisibility();
  const enablePolling = options?.enablePolling ?? false;

  return useQuery({
    queryKey: dealKeys.list(filters),
    queryFn: () => listDeals(filters),
    refetchOnWindowFocus: enablePolling,
    refetchIntervalInBackground: false,
    refetchInterval: enablePolling
      ? (query) => {
          if (!isVisible) return false;
          const deals = query.state.data?.deals ?? [];
          const hasActive = deals.some(
            (d) => d.status === 'LIVE' || d.status === 'SOLD_OUT',
          );
          return hasActive ? POLL_FAST_MS : POLL_SLOW_MS;
        }
      : false,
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
 * With optional polling for staff views to see real-time stock updates.
 */
export function useDeal(id: string, options?: { enablePolling?: boolean }) {
  const isVisible = usePageVisibility();
  const enablePolling = options?.enablePolling ?? false;

  return useQuery({
    queryKey: dealKeys.detail(id),
    queryFn: () => getDeal(id),
    enabled: isUuid(id),
    refetchOnWindowFocus: enablePolling,
    refetchIntervalInBackground: false,
    refetchInterval: enablePolling
      ? (query) => {
          if (!isVisible) return false;
          const status = query.state.data?.deal?.status;
          if (status === 'LIVE' || status === 'SOLD_OUT') return POLL_FAST_MS;
          return POLL_SLOW_MS;
        }
      : false,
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

// ─── Staff mutation hooks ─────────────────────────────────────────────────────

function useInvalidateDeals() {
  const qc = useQueryClient();
  return (id?: string) => {
    void qc.invalidateQueries({ queryKey: dealKeys.all });
    if (id) void qc.invalidateQueries({ queryKey: dealKeys.detail(id) });
  };
}

export function useCreateDealMutation(options?: { onSuccess?: (id: string) => void }) {
  const invalidate = useInvalidateDeals();
  return useMutation({
    mutationFn: (input: DealFormInput) => createDeal(input),
    onSuccess: (data) => {
      invalidate();
      toast.success('Deal created.');
      options?.onSuccess?.(data.deal.id);
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}

export function useUpdateDealMutation(id: string, options?: { onSuccess?: () => void }) {
  const invalidate = useInvalidateDeals();
  return useMutation({
    mutationFn: (input: Partial<DealFormInput>) => updateDeal(id, input),
    onSuccess: () => {
      invalidate(id);
      toast.success('Deal saved.');
      options?.onSuccess?.();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}

export function useDeleteDealMutation(options?: { onSuccess?: () => void }) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteDeal(id),
    onSuccess: (_data, id) => {
      void qc.invalidateQueries({ queryKey: dealKeys.all });
      void qc.removeQueries({ queryKey: dealKeys.detail(id) });
      toast.success('Deal deleted.');
      options?.onSuccess?.();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}

export function useScheduleDealMutation(id: string, options?: { onSuccess?: () => void }) {
  const invalidate = useInvalidateDeals();
  return useMutation({
    mutationFn: (input: ScheduleDealInput) => scheduleDeal(id, input),
    onSuccess: () => {
      invalidate(id);
      toast.success('Deal scheduled.');
      options?.onSuccess?.();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}

export function useUnscheduleDealMutation(id: string, options?: { onSuccess?: () => void }) {
  const invalidate = useInvalidateDeals();
  return useMutation({
    mutationFn: () => unscheduleDeal(id),
    onSuccess: () => {
      invalidate(id);
      toast.success('Deal unscheduled and returned to draft.');
      options?.onSuccess?.();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}

export function useEndDealMutation(id: string, options?: { onSuccess?: () => void }) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => endDeal(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: dealKeys.all });
      void qc.invalidateQueries({ queryKey: dealKeys.detail(id) });
      void qc.invalidateQueries({ queryKey: reservationKeys.lists() });
      toast.success('Deal ended.');
      options?.onSuccess?.();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}

export function useAdjustStockMutation(id: string, options?: { onSuccess?: () => void }) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: AdjustStockInput) => adjustStock(id, input),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: dealKeys.detail(id) });
      void qc.invalidateQueries({ queryKey: dealKeys.all });
      toast.success('Stock adjusted.');
      options?.onSuccess?.();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}
