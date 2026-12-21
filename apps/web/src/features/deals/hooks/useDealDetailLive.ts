import { useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useCountdown } from '@/hooks/useCountdown';
import { useSSEContext } from '@/context/SSEContext';
import { POLL_GO_LIVE_MS } from '../constants';
import { useLiveDeal } from '../hooks';
import { dealKeys } from '../keys';

/**
 * Fetches a customer deal with live polling, accelerating when a scheduled
 * countdown reaches zero so the LIVE transition appears immediately.
 *
 * When SSE is connected the go-live event (deal.go_live) triggers an
 * invalidation automatically, so the accelerated poll is still set up as
 * a fallback but fires less aggressively — it checks every POLL_GO_LIVE_MS
 * regardless, since that window is short and accuracy matters.
 */
export function useDealDetailLive(id: string) {
  const qc = useQueryClient();
  const { connected: sseConnected } = useSSEContext();
  const query = useLiveDeal(id);
  const deal = query.data?.deal;

  const goLiveCountdown = useCountdown(
    deal?.status === 'SCHEDULED' ? (deal.goLiveAt ?? null) : null,
  );

  const fastPollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  useEffect(() => {
    // When the countdown hits zero, start a fast poll to catch the LIVE transition.
    // Even with SSE we keep this poll running: the go-live event from the worker
    // may arrive a few hundred ms after the countdown, and the fast poll ensures
    // the page doesn't stall if that event is missed.
    if (goLiveCountdown.isDone && deal?.status === 'SCHEDULED') {
      fastPollRef.current ??= setInterval(
        () => void qc.invalidateQueries({ queryKey: dealKeys.detail(id) }),
        // When SSE is connected we can afford a slightly longer interval —
        // the push event will likely arrive first anyway.
        sseConnected ? POLL_GO_LIVE_MS * 2 : POLL_GO_LIVE_MS,
      );
    } else {
      clearInterval(fastPollRef.current ?? undefined);
      fastPollRef.current = null;
    }
    return () => {
      clearInterval(fastPollRef.current ?? undefined);
      fastPollRef.current = null;
    };
  }, [goLiveCountdown.isDone, deal?.status, id, qc, sseConnected]);

  return {
    ...query,
    deal,
  };
}
