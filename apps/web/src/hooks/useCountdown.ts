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

  // Interval handle lives in a ref so the done-branch inside tick() can clear
  // it. The ref is only ever read/written inside the effect, never render.
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (!targetIso) return;

    const target = targetIso;

    function tick() {
      const next = msToParts(msUntil(target));
      setParts(next);
      if (next.isDone && intervalRef.current !== null) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    }

    tick(); // Immediate first tick

    intervalRef.current = setInterval(tick, 1000);
    return () => {
      if (intervalRef.current !== null) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [targetIso]);

  // While paused (no target) the derived result is DONE — no state write needed.
  return targetIso ? parts : DONE_STATE;
}
