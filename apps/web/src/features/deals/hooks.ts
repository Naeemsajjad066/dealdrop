import { useMemo } from 'react';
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
import { useSSE } from '@/hooks/useSSE';
import { useSSEContext } from '@/context/SSEContext';
import { POLL_FAST_MS, POLL_SLOW_MS, POLL_SSE_BACKGROUND_MS } from './constants';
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
  const { connected: sseConnected } = useSSEContext();
  const enablePolling = options?.enablePolling ?? false;

  const query = useQuery({
    queryKey: dealKeys.list(filters),
    queryFn: () => listDeals(filters),
    refetchOnWindowFocus: enablePolling,
    refetchIntervalInBackground: false,
    refetchInterval: enablePolling
      ? (q) => {
          if (!isVisible) return false;
          if (sseConnected) return POLL_SSE_BACKGROUND_MS;
          const deals = q.state.data?.deals ?? [];
          const hasActive = deals.some(
            (d) => d.status === 'LIVE' || d.status === 'SOLD_OUT',
          );
          return hasActive ? POLL_FAST_MS : POLL_SLOW_MS;
        }
      : false,
  });

  // Subscribe to deal channels so SSE pushes cover this list when polling is on
  const dealIds = useMemo(
    () => (query.data?.deals ?? []).map((d) => d.id),
    [query.data],
  );
  useSSE({ dealIds, enabled: enablePolling });

  return query;
}

/**
 * Customer deal list with live polling.
 * - When SSE is connected: polls every 30 s (safety net only).
 * - When SSE is unavailable: polls every 3 s (LIVE/SOLD_OUT) or 5 s otherwise.
 * - Pauses when the tab is hidden; refetches immediately on focus.
 */
export function useLiveDeals(filters: DealListFilters = {}) {
  const isVisible = usePageVisibility();
  const { connected: sseConnected } = useSSEContext();

  const query = useQuery({
    queryKey: dealKeys.list(filters),
    queryFn: () => listDeals(filters),
    refetchOnWindowFocus: true,
    refetchIntervalInBackground: false,
    refetchInterval: (q) => {
      if (!isVisible) return false;
      if (sseConnected) return POLL_SSE_BACKGROUND_MS;
      const deals = q.state.data?.deals ?? [];
      const hasActive = deals.some(
        (d) => d.status === 'LIVE' || d.status === 'SOLD_OUT',
      );
      return hasActive ? POLL_FAST_MS : POLL_SLOW_MS;
    },
  });

  // Subscribe to every deal currently shown in the list so stock and status
  // pushes reach this page immediately.
  const dealIds = useMemo(
    () => (query.data?.deals ?? []).map((d) => d.id),
    [query.data],
  );
  useSSE({ dealIds });

  return query;
}

// ─── Detail hooks ─────────────────────────────────────────────────────────────

/**
 * Fetch a single deal. Validates the UUID before calling the API.
 * With optional polling for staff views to see real-time stock updates.
 */
export function useDeal(id: string, options?: { enablePolling?: boolean }) {
  const isVisible = usePageVisibility();
  const { connected: sseConnected } = useSSEContext();
  const enablePolling = options?.enablePolling ?? false;

  const query = useQuery({
    queryKey: dealKeys.detail(id),
    queryFn: () => getDeal(id),
    enabled: isUuid(id),
    refetchOnWindowFocus: enablePolling,
    refetchIntervalInBackground: false,
    refetchInterval: enablePolling
      ? (q) => {
          if (!isVisible) return false;
          if (sseConnected) return POLL_SSE_BACKGROUND_MS;
          const status = q.state.data?.deal?.status;
          if (status === 'LIVE' || status === 'SOLD_OUT') return POLL_FAST_MS;
          return POLL_SLOW_MS;
        }
      : false,
  });

  // Staff detail pages polling this deal subscribe to its SSE channel
  useSSE({ dealIds: [id], enabled: enablePolling && isUuid(id) });

  return query;
}

/**
 * Single deal with live polling — used on the customer detail page.
 * - When SSE is connected: polls every 30 s (safety net only).
 * - When SSE is unavailable: polls every 3 s (LIVE/SOLD_OUT) or 5 s otherwise.
 */
export function useLiveDeal(id: string) {
  const isVisible = usePageVisibility();
  const { connected: sseConnected } = useSSEContext();

  const query = useQuery({
    queryKey: dealKeys.detail(id),
    queryFn: () => getDeal(id),
    enabled: isUuid(id),
    refetchOnWindowFocus: true,
    refetchIntervalInBackground: false,
    refetchInterval: (q) => {
      if (!isVisible) return false;
      if (sseConnected) return POLL_SSE_BACKGROUND_MS;
      const status = q.state.data?.deal?.status;
      if (status === 'LIVE' || status === 'SOLD_OUT') return POLL_FAST_MS;
      return POLL_SLOW_MS;
    },
  });

  // Detail page subscribes to this deal's channel for stock/status pushes
  useSSE({ dealIds: [id], enabled: isUuid(id) });

  return query;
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
      toast.success('Deal created — now schedule it to go live.');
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
