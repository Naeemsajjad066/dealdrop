/**
 * Ledger entries section header with Refresh, Auto-refresh toggle, and Last updated time.
 */
import { useEffect, useRef } from 'react';
import { RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/cn';

interface RefreshControlsProps {
  onRefresh: () => void;
  loading?: boolean;
  autoRefresh?: boolean;
  onAutoRefreshChange?: (enabled: boolean) => void;
  lastUpdatedAt?: number;
  title?: string;
}

const AUTO_INTERVAL_MS = 10_000;

export function formatLedgerDateTime(input: string | number | Date): string {
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) return '—';

  const datePart = new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);

  const timePart = new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  }).format(date);

  return `${datePart}, ${timePart}`;
}

export function RefreshControls({
  onRefresh,
  loading,
  autoRefresh = false,
  onAutoRefreshChange,
  lastUpdatedAt,
  title = 'Ledger entries',
}: RefreshControlsProps) {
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
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <h2 className="text-base font-semibold text-text">{title}</h2>

      <div className="flex flex-wrap items-center gap-3">
        {lastUpdatedAt && lastUpdatedAt > 0 && (
          <span className="text-xs text-text-muted tabular">
            Last updated {formatLedgerDateTime(lastUpdatedAt)}
          </span>
        )}

        <label className="inline-flex items-center gap-2 text-xs text-text-muted cursor-pointer select-none">
          <input
            type="checkbox"
            className="rounded border border-border accent-[var(--accent)]"
            checked={autoRefresh}
            onChange={(e) => onAutoRefreshChange?.(e.target.checked)}
          />
          Auto-refresh (10s)
        </label>

        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={onRefresh}
          disabled={loading}
          className="gap-1.5"
        >
          <RefreshCw
            className={cn('h-3.5 w-3.5', loading && 'animate-spin')}
            aria-hidden="true"
          />
          Refresh
        </Button>
      </div>
    </div>
  );
}
