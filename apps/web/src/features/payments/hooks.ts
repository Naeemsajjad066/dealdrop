/**
 * Payment hooks.
 * modules.md 8.3 steps 4–5 · requirements.md 7.5, 7.5.1
 */
import { useEffect, useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { payReservation } from './api';
import { reservationKeys } from '@/features/reservations/keys';
import { dealKeys } from '@/features/deals/keys';
import { useIdempotentAction } from '@/hooks/useIdempotentAction';
import { useSSEContext } from '@/context/SSEContext';
import { POLL_SSE_BACKGROUND_MS } from '@/features/deals/constants';
import { isApiError } from '@/api/http';
import { isErrorCode } from '@/lib/errors';
import { getReservation } from '@/features/reservations/api';
import type { CheckoutEvent } from './checkoutMachine';

// ─── Polling intervals ────────────────────────────────────────────────────────

const POLL_PENDING_MS  = 2_000;   // while PAYMENT_PENDING
const POLL_SLOW_MS     = 10_000;  // after 90 s of pending
const PENDING_SLOW_THRESHOLD_MS = 90_000;

// ─── Checkout reservation — fetch + conditional polling ───────────────────────

/**
 * Fetches a reservation for the checkout page.
 * - When SSE is connected: polls every 30 s (safety net only) — the worker's
 *   payment.check result arrives as a reservation.status_changed push.
 * - When SSE is unavailable:
 *   - Polls every 2 s while status is PAYMENT_PENDING, slowing to 10 s after 90 s.
 *   - Polls every 2 s while HELD and within 10 s of expiry so the
 *     server-confirmed EXPIRED status arrives promptly after the worker scan.
 */
export function useCheckoutReservation(id: string) {
  const pendingStartRef = useRef<number | null>(null);
  const { connected: sseConnected } = useSSEContext();

  return useQuery({
    queryKey: reservationKeys.detail(id),
    queryFn: () => getReservation(id),
    enabled: Boolean(id),
    refetchOnWindowFocus: true,
    refetchInterval: (query) => {
      const reservation = query.state.data?.reservation;
      const status = reservation?.status;

      // PAYMENT_PENDING — critical window; keep the 2 s poll even with SSE
      // because the worker resolves payments on a 2 s cadence and a missed
      // SSE event here directly delays the checkout screen's outcome.
      if (status === 'PAYMENT_PENDING') {
        if (sseConnected) return POLL_PENDING_MS;
        // Track how long we've been in PAYMENT_PENDING
        if (pendingStartRef.current === null) {
          pendingStartRef.current = Date.now();
        }
        const elapsed = Date.now() - pendingStartRef.current;
        return elapsed >= PENDING_SLOW_THRESHOLD_MS ? POLL_SLOW_MS : POLL_PENDING_MS;
      }

      pendingStartRef.current = null;

      // Poll while HELD and within 10 s before or after expiry so the
      // server-confirmed EXPIRED status arrives promptly.
      if (status === 'HELD' && reservation?.expiresAt) {
        const msUntilExpiry = new Date(reservation.expiresAt).getTime() - Date.now();
        if (msUntilExpiry <= 10_000) {
          return POLL_PENDING_MS; // 2 s
        }
      }

      // Terminal state — slow safety-net poll when SSE is connected, none otherwise
      if (sseConnected) return POLL_SSE_BACKGROUND_MS;
      return false;
    },
  });
}

// ─── Pay mutation ─────────────────────────────────────────────────────────────

interface UsePayMutationOptions {
  reservationId: string;
  dealId?: string;
  dispatch: (event: CheckoutEvent) => void;
}

/**
 * Submits a pay request with idempotency protection.
 *
 * Key lifecycle (FE-IDEM):
 *   - Same key on network retry and double-click
 *   - New key automatically after any 402 (key consumed)
 *   - New key after 422 DUPLICATE_REQUEST
 *
 * Dispatches checkout machine events on each outcome.
 */
export function usePayMutation({ reservationId, dealId, dispatch }: UsePayMutationOptions) {
  const qc = useQueryClient();
  const { execute, reset } = useIdempotentAction();

  const invalidateCaches = () => {
    void qc.invalidateQueries({ queryKey: reservationKeys.detail(reservationId) });
    void qc.invalidateQueries({ queryKey: reservationKeys.lists() });
    if (dealId) void qc.invalidateQueries({ queryKey: dealKeys.detail(dealId) });
    void qc.invalidateQueries({ queryKey: dealKeys.all });
  };

  const mutation = useMutation({
    mutationFn: (cardNumber: string) =>
      execute((key) => payReservation(reservationId, { cardNumber }, key)),

    onSuccess: (data) => {
      const status = data?.reservation?.status;
      if (status === 'CONFIRMED') {
        dispatch({ type: 'PAY_200' });
      } else {
        // 202 is a success status — treat as pending
        dispatch({ type: 'PAY_202' });
      }
      // Invalidate after dispatching so the machine has already moved to its
      // new state before any re-render triggered by cache invalidation occurs.
      invalidateCaches();
    },

    onError: (err: unknown) => {
      // Dispatch the machine event first so the state is settled before the
      // cache invalidation triggers a re-render. Without this ordering, the
      // stale cached PAYMENT_PENDING status briefly passes the serverIsPending
      // guard and flashes the processing screen for one frame.
      if (isApiError(err)) {
        if (err.status === 202) {
          // 202 surfaced as error path in some wrapper configs
          dispatch({ type: 'PAY_202' });
          invalidateCaches();
          return;
        }
        if (isErrorCode(err, 'PAYMENT_FAILED')) {
          dispatch({ type: 'PAY_DECLINED', message: 'Payment was declined. You can try again while your hold lasts.' });
          invalidateCaches();
          return;
        }
        if (isErrorCode(err, 'INVALID_CARD')) {
          dispatch({ type: 'PAY_INVALID_CARD' });
          invalidateCaches();
          return;
        }
        if (isErrorCode(err, 'HOLD_EXPIRED')) {
          dispatch({ type: 'PAY_EXPIRED' });
          invalidateCaches();
          return;
        }
        if (isErrorCode(err, 'INVALID_STATE')) {
          // Reservation is no longer payable — invalidate and let page redirect
          dispatch({ type: 'PAY_ERROR', message: '' });
          invalidateCaches();
          return;
        }
        if (err.status === 422) {
          // DUPLICATE_REQUEST — rotate key
          reset();
          dispatch({ type: 'PAY_ERROR', message: 'That request is already being processed. Try again in a moment.' });
          invalidateCaches();
          return;
        }
      }

      dispatch({
        type: 'PAY_ERROR',
        message: err instanceof Error ? err.message : 'Something went wrong. Please try again.',
      });
      invalidateCaches();
    },
  });

  return { ...mutation, resetKey: reset };
}

// ─── Reassurance timer ────────────────────────────────────────────────────────

/**
 * Calls `onReassure()` once after 60 s while in PAYMENT_PENDING.
 * Clears when isPending becomes false.
 */
export function useReassuranceTimer(isPending: boolean, onReassure: () => void) {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const firedRef = useRef(false);

  useEffect(() => {
    if (!isPending) {
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = null;
      firedRef.current = false;
      return;
    }
    if (firedRef.current) return;
    timerRef.current = setTimeout(() => {
      firedRef.current = true;
      onReassure();
    }, 60_000);

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [isPending, onReassure]);
}
