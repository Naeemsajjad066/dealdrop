import { useEffect } from 'react';
import { http, getLastServerDate } from '@/api/http';
import { setServerOffset } from '@/lib/time';

const REFRESH_INTERVAL_MS = 5 * 60 * 1000;
const TIME_UNAVAILABLE_KEY = 'dd_time_404';

function markTimeUnavailable() {
  try { sessionStorage.setItem(TIME_UNAVAILABLE_KEY, '1'); } catch { /* ignore */ }
}

function isTimeUnavailable(): boolean {
  try { return sessionStorage.getItem(TIME_UNAVAILABLE_KEY) === '1'; } catch { return false; }
}

async function syncOffset(): Promise<void> {
  if (!isTimeUnavailable()) {
    try {
      const clientBefore = Date.now();
      const data = await http.get<{ now: string }>('/time', {
        skipUnauthorizedHandler: true,
      });
      const clientAfter = Date.now();
      const serverMs = new Date(data.now).getTime();
      setServerOffset(serverMs - Math.floor((clientBefore + clientAfter) / 2));
      return;
    } catch {
      // 404 or any error — stop requesting it for this session
      markTimeUnavailable();
    }
  }

  // Fallback: Date header from last API response
  const sample = getLastServerDate();
  if (sample) setServerOffset(sample.serverMs - sample.clientMs);
}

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
