/**
 * Refresh controls — manual button + auto-refresh toggle every 10 s.
 * Useful for watching a live load test.
 * modules.md 10.3 step 7 · requirements.md 7.11
 */
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';

interface RefreshControlsProps {
  onRefresh: () => void;
  loading?: boolean;
}

const AUTO_INTERVAL_MS = 10_000;

export function RefreshControls({ onRefresh, loading }: RefreshControlsProps) {
  const [autoRefresh, setAutoRefresh] = useState(false);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (autoRefresh) {
      intervalRef.current = setInterval(onRefresh, AUTO_INTERVAL_MS);
    } else {
      clearInterval(intervalRef.current ?? undefined);
      intervalRef.current = null;
    }
    return () => clearInterval(intervalRef.current ?? undefined);
  }, [autoRefresh, onRefresh]);

  return (
    <div className="flex items-center gap-3">
      <Button
        variant="secondary"
        size="sm"
        onClick={onRefresh}
        loading={loading}
      >
        Refresh
      </Button>

      <label className="flex items-center gap-2 text-sm text-text-muted cursor-pointer select-none">
        <input
          type="checkbox"
          className="rounded border border-border accent-ink"
          checked={autoRefresh}
          onChange={(e) => setAutoRefresh(e.target.checked)}
        />
        Auto-refresh every 10 s
      </label>
    </div>
  );
}
