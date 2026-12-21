/**
 * Reservation query and mutation hooks.
 * modules.md 7.3 steps 3, 6, 7 · requirements.md 7.4, 7.6
 */
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import {
  createReservation,
  cancelReservation,
  getReservation,
  getReservationHistory,
  listReservations,
} from './api';
import { reservationKeys, type ReservationListFilters } from './keys';
import { dealKeys } from '@/features/deals/keys';
import { useIdempotentAction } from '@/hooks/useIdempotentAction';
import { usePageVisibility } from '@/hooks/usePageVisibility';
import { useSSEContext } from '@/context/SSEContext';
import { POLL_SSE_BACKGROUND_MS } from '@/features/deals/constants';
import { getErrorMessage, isErrorCode } from '@/lib/errors';
import { isApiError } from '@/api/http';

// ─── List ─────────────────────────────────────────────────────────────────────

/**
 * Fetch the current user's reservations with live polling.
 * - When SSE is connected: polls every 30 s (safety net only).
 * - When SSE is unavailable: polls every 3 s when any reservation is HELD or
 *   PAYMENT_PENDING, 15 s when all are terminal. Pauses when tab is hidden.
 */
export function useMyReservations(
  filters: ReservationListFilters = {},
  options: { enabled?: boolean } = {},
) {
  const isVisible = usePageVisibility();
  const { connected: sseConnected } = useSSEContext();

  return useQuery({
    queryKey: reservationKeys.list(filters),
    queryFn: () => listReservations(filters),
    enabled: options.enabled !== false,
    refetchOnWindowFocus: true,
    refetchIntervalInBackground: false,
    refetchInterval: (query) => {
      if (!isVisible) return false;
      if (sseConnected) return POLL_SSE_BACKGROUND_MS;
      const list = query.state.data?.reservations ?? [];
      const hasInFlight = list.some(
        (r) => r.status === 'HELD' || r.status === 'PAYMENT_PENDING',
      );
      return hasInFlight ? 3_000 : 15_000;
    },
  });
}

/**
 * Staff reservation list with live polling.
 * Staff reservations cover ALL users — the SSE reservation channel is scoped
 * to the signed-in user only, so pushes never cover this list. Keep the
 * original fast polling (3 s in-flight / 15 s terminal) regardless of SSE state.
 * Preserves previous data during pagination/refetch.
 */
export function useLiveStaffReservations(
  filters: ReservationListFilters = {},
  options: { enabled?: boolean } = {},
) {
  const isVisible = usePageVisibility();
  // Referenced for clarity: SSE slowdown intentionally NOT applied here.
  const { connected: _sseConnected } = useSSEContext();
  void _sseConnected;

  return useQuery({
    queryKey: reservationKeys.list(filters),
    queryFn: () => listReservations(filters),
    enabled: options.enabled !== false,
    placeholderData: keepPreviousData,
    refetchOnWindowFocus: true,
    refetchIntervalInBackground: false,
    refetchInterval: (query) => {
      if (!isVisible) return false;
      const list = query.state.data?.reservations ?? [];
      const hasInFlight = list.some(
        (r) => r.status === 'HELD' || r.status === 'PAYMENT_PENDING',
      );
      return hasInFlight ? 3_000 : 15_000;
    },
  });
}

// ─── Detail ───────────────────────────────────────────────────────────────────

/** Fetch a single reservation. Used on the checkout page. */
export function useReservation(id: string) {
  return useQuery({
    queryKey: reservationKeys.detail(id),
    queryFn: () => getReservation(id),
    enabled: Boolean(id),
  });
}

// ─── History ──────────────────────────────────────────────────────────────────

/** Fetch the status-change history for a reservation. */
export function useReservationHistory(id: string) {
  return useQuery({
    queryKey: reservationKeys.history(id),
    queryFn: () => getReservationHistory(id),
    enabled: Boolean(id),
    retry: false,
    staleTime: 30_000,
    refetchOnWindowFocus: false,
  });
}

// ─── Reserve mutation ─────────────────────────────────────────────────────────

interface UseReserveMutationOptions {
  dealId: string;
  /** Called with the new reservation id on success so the caller can navigate. */
  onSuccess?: (reservationId: string) => void;
  /** Called with the server error when the reservation cannot be created. */
  onError?: (err: unknown) => void;
}

/**
 * Creates a reservation with idempotency protection.
 *
 * Key lifecycle (FE-IDEM rules):
 * - Same key reused for double-clicks and network retries.
 * - New key generated after a 402 (key consumed on the server).
 * - On 422 DUPLICATE_REQUEST a new key is generated and an advisory toast shown.
 * - On 202 (in-flight) the reservation id is returned from the response body.
 */
export function useReserveMutation({ dealId, onSuccess, onError }: UseReserveMutationOptions) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { execute, reset } = useIdempotentAction();

  const mutation = useMutation({
    mutationFn: (quantity: number) =>
      execute((key) => createReservation(dealId, { quantity }, key)),

    onSuccess: (data) => {
      const id = data.reservation.id;

      // Invalidate the deal (stock changed) and reservation list
      void qc.invalidateQueries({ queryKey: dealKeys.detail(dealId) });
      void qc.invalidateQueries({ queryKey: dealKeys.all });
      void qc.invalidateQueries({ queryKey: reservationKeys.lists() });

      onSuccess?.(id);
      navigate(`/checkout/${id}`);
    },

    onError: (err: unknown) => {
      // 422 DUPLICATE_REQUEST: rotate key so next attempt is clean
      if (isApiError(err) && err.status === 422) {
        reset();
        toast.info('Your previous request is still being processed. Try again in a moment.');
        // Also refresh the deal so the UI reflects the latest state
        void qc.invalidateQueries({ queryKey: dealKeys.detail(dealId) });
        void qc.invalidateQueries({ queryKey: reservationKeys.lists() });
        return;
      }

      // Stock/limit errors: refresh deal so counts are accurate
      if (
        isErrorCode(err, 'SOLD_OUT') ||
        isErrorCode(err, 'INSUFFICIENT_STOCK') ||
        isErrorCode(err, 'LIMIT_REACHED') ||
        isErrorCode(err, 'DEAL_NOT_LIVE')
      ) {
        void qc.invalidateQueries({ queryKey: dealKeys.detail(dealId) });
        void qc.invalidateQueries({ queryKey: reservationKeys.lists() });
      }

      onError?.(err);
    },
  });

  return { ...mutation, resetKey: reset };
}

// ─── Cancel mutation ──────────────────────────────────────────────────────────

interface UseCancelMutationOptions {
  /** If provided, the detail cache for this reservation will be invalidated. */
  reservationId?: string;
  dealId?: string;
  onSuccess?: () => void;
}

/** Cancels a reservation and invalidates all affected caches. */
export function useCancelMutation({
  reservationId,
  dealId,
  onSuccess,
}: UseCancelMutationOptions = {}) {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => cancelReservation(id),

    onSuccess: (_data, id) => {
      // Invalidate the specific reservation detail
      void qc.invalidateQueries({ queryKey: reservationKeys.detail(reservationId ?? id) });
      // Refresh the whole reservation list
      void qc.invalidateQueries({ queryKey: reservationKeys.lists() });
      // Refresh deal stock counts
      if (dealId) {
        void qc.invalidateQueries({ queryKey: dealKeys.detail(dealId) });
      }
      void qc.invalidateQueries({ queryKey: dealKeys.all });

      toast.success('Reservation cancelled.');
      onSuccess?.();
    },

    onError: (err: unknown) => {
      toast.error(getErrorMessage(err));
    },
  });
}
