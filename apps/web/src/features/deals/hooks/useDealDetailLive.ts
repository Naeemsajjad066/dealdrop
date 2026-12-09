import { useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useCountdown } from '@/hooks/useCountdown';
import { POLL_GO_LIVE_MS } from '../constants';
import { useLiveDeal } from '../hooks';
import { dealKeys } from '../keys';

/**
 * Fetches a customer deal with live polling, accelerating when a scheduled
 * countdown reaches zero so the transition to LIVE appears immediately.
 */
export function useDealDetailLive(id: string) {
  const qc = useQueryClient();
  const query = useLiveDeal(id);
  const deal = query.data?.deal;

  const goLiveCountdown = useCountdown(
    deal?.status === 'SCHEDULED' ? (deal.goLiveAt ?? null) : null,
  );

  const fastPollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  useEffect(() => {
    if (goLiveCountdown.isDone && deal?.status === 'SCHEDULED') {
      fastPollRef.current ??= setInterval(
        () => void qc.invalidateQueries({ queryKey: dealKeys.detail(id) }),
        POLL_GO_LIVE_MS,
      );
    } else {
      clearInterval(fastPollRef.current ?? undefined);
      fastPollRef.current = null;
    }
    return () => {
      clearInterval(fastPollRef.current ?? undefined);
      fastPollRef.current = null;
    };
  }, [goLiveCountdown.isDone, deal?.status, id, qc]);

  return {
    ...query,
    deal,
  };
}
