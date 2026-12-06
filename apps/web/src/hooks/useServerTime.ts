import { useEffect } from 'react';
import { http } from '@/api/http';
import { getLastServerDate } from '@/api/http';
import { setServerOffset } from '@/lib/time';

/** Interval between background offset refreshes (5 minutes). */
const REFRESH_INTERVAL_MS = 5 * 60 * 1000;

async function syncOffset(): Promise<void> {
  try {
    // Try the dedicated /time endpoint first.
    const clientBefore = Date.now();
    const data = await http.get<{ now: string }>('/time');
    const clientAfter = Date.now();
    const serverMs = new Date(data.now).getTime();
    // Use the midpoint of the round-trip as the client reference.
    const clientMid = Math.floor((clientBefore + clientAfter) / 2);
    setServerOffset(serverMs - clientMid);
    return;
  } catch {
    // /time not available — fall back to the Date header captured by http.ts
  }

  const sample = getLastServerDate();
  if (sample) {
    setServerOffset(sample.serverMs - sample.clientMs);
  }
  // If neither is available, offset stays at 0 (client clock used as-is).
}

/**
 * Syncs the server time offset on mount, on window focus, and every 5 minutes.
 * Must be called once near the root of the app (inside providers.tsx).
 */
export function useServerTime(): void {
  useEffect(() => {
    void syncOffset();

    const interval = setInterval(() => void syncOffset(), REFRESH_INTERVAL_MS);

    const onFocus = () => void syncOffset();
    window.addEventListener('focus', onFocus);

    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', onFocus);
    };
  }, []);
}
