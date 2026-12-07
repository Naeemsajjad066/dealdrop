import { useEffect, useRef, useState } from 'react';
import { msUntil, msToParts, type CountdownParts } from '@/lib/time';

const DONE_STATE: CountdownParts = {
  remainingMs: 0,
  days: 0,
  hours: 0,
  minutes: 0,
  seconds: 0,
  isDone: true,
};

/**
 * Server-synced countdown.
 *
 * @param targetIso  ISO 8601 target timestamp (or null/undefined to pause).
 * @returns CountdownParts — ticks every second, stops at zero.
 */
export function useCountdown(targetIso: string | null | undefined): CountdownParts {
  const [parts, setParts] = useState<CountdownParts>(() => {
    if (!targetIso) return DONE_STATE;
    return msToParts(msUntil(targetIso));
  });

  const targetRef = useRef(targetIso);
  targetRef.current = targetIso;

  useEffect(() => {
    if (!targetIso) {
      setParts(DONE_STATE);
      return;
    }

    let id: ReturnType<typeof setInterval> | undefined;

    function tick() {
      const ms = msUntil(targetRef.current ?? '');
      const next = msToParts(ms);
      setParts(next);
      if (next.isDone && id !== undefined) {
        clearInterval(id);
      }
    }

    tick(); // Immediate first tick

    id = setInterval(tick, 1000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetIso]);

  return parts;
}
