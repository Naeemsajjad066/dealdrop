/**
 * useSSE — manages a single EventSource connection for the current page.
 *
 * Usage:
 *   useSSE({ dealIds: ['uuid1', 'uuid2'] })
 *
 * On each received event it invalidates the matching React Query cache keys
 * so the UI refetches the latest data without polling at the fast interval.
 *
 * Reconnect is handled automatically by the browser's EventSource API.
 * When the connection is re-established after a drop (Render free-tier sleep,
 * network blip) this hook fires a one-time catch-up invalidation to flush
 * any state changes that happened while SSE was down.
 *
 * The `connected` flag written to SSEContext is read by all polling hooks to
 * slow them down to a 30-second background safety-net rate while SSE is live.
 */
import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useSSEContext } from '@/context/SSEContext';
import { dealKeys } from '@/features/deals/keys';
import { reservationKeys } from '@/features/reservations/keys';

// Local mirror of the SSE event payloads defined in
// packages/shared/src/sse-events.ts. The web app does not depend on
// @dealdrop/shared, so the contract is duplicated here deliberately.
interface SSEReceivedEvent {
  type: string;
  dealId?: string;
  reservationId?: string;
  data?: {
    availableStock?: number;
    status?: string;
    secondsLeft?: number;
    [k: string]: unknown;
  };
}

export type SSEStatus = 'connecting' | 'connected' | 'error' | 'disabled';

interface UseSSEOptions {
  /** Deal UUIDs to subscribe to. */
  dealIds?: string[];
  /** Set false to disable SSE entirely (falls back to polling). */
  enabled?: boolean;
}

export function useSSE({ dealIds = [], enabled = true }: UseSSEOptions = {}): SSEStatus {
  const qc = useQueryClient();
  const { setConnected } = useSSEContext();
  // 'disabled' is derived, never stored — avoids sync setState in render paths.
  const [connState, setConnState] = useState<'connecting' | 'connected' | 'error'>('connecting');

  // Track the previous status to detect reconnect transitions
  const prevStatusRef = useRef<SSEStatus>('connecting');

  useEffect(() => {
    if (!enabled) return;

    // Build query string
    const params = new URLSearchParams();
    if (dealIds.length > 0) params.set('deals', dealIds.join(','));

    const qs = params.toString();
    const url = `/events${qs ? `?${qs}` : ''}`;
    const es = new EventSource(url, { withCredentials: true });

    // Event callbacks (not effect body) own the state transitions.
    es.onopen = () => {
      setConnState('connected');
      setConnected(true);
    };

    es.onerror = () => {
      setConnState('error');
      setConnected(false);
      // EventSource will automatically retry — no manual reconnect needed
    };

    es.onmessage = (e: MessageEvent<string>) => {
      try {
        const event = JSON.parse(e.data) as SSEReceivedEvent;
        handleEvent(event, qc);
      } catch {
        // Malformed message — ignore
      }
    };

    return () => {
      es.close();
      setConnected(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, dealIds.join(',')]);

  // Catch-up refetch: when transitioning from error/connecting → connected,
  // invalidate all deals and reservations to pick up missed state changes.
  useEffect(() => {
    if (enabled && connState === 'connected') {
      const prev = prevStatusRef.current;
      if (prev === 'error' || prev === 'connecting') {
        void qc.invalidateQueries({ queryKey: dealKeys.all });
        void qc.invalidateQueries({ queryKey: reservationKeys.all });
      }
    }
    prevStatusRef.current = enabled ? connState : 'disabled';
  }, [connState, enabled, qc]);

  return enabled ? connState : 'disabled';
}

// ── Event → cache invalidation map ───────────────────────────────────────────

function handleEvent(event: SSEReceivedEvent, qc: ReturnType<typeof useQueryClient>): void {
  switch (event.type) {
    case 'connected':
      // Handled via onopen; nothing extra to do
      break;

    case 'deal.stock_updated':
    case 'deal.status_changed':
    case 'deal.go_live':
      if (!event.dealId) break;
      void qc.invalidateQueries({ queryKey: dealKeys.detail(event.dealId) });
      void qc.invalidateQueries({ queryKey: dealKeys.all });
      break;

    case 'reservation.status_changed':
      if (!event.reservationId) break;
      void qc.invalidateQueries({ queryKey: reservationKeys.detail(event.reservationId) });
      void qc.invalidateQueries({ queryKey: reservationKeys.lists() });
      // Also refresh the deal so stock / status updates propagate
      if (event.dealId) {
        void qc.invalidateQueries({ queryKey: dealKeys.detail(event.dealId) });
      }
      void qc.invalidateQueries({ queryKey: dealKeys.all });
      break;

    case 'reservation.expiring_soon':
      // Show a toast warning — no cache invalidation needed
      toast.warning(
        `Your hold expires in ${event.data?.secondsLeft ?? 30} seconds. Pay now to secure it.`,
        { id: `expiring-${event.reservationId ?? 'x'}`, duration: 8_000 }
      );
      break;
  }
}
