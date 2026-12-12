/**
 * Shows a friendly banner after DELAY_MS of no response.
 * Handles Render free-tier cold starts (30-60 s) gracefully.
 */
import { useEffect, useState } from 'react';

const DELAY_MS = 5_000;

interface SlowConnectionBannerProps {
  /** Show the banner only when this is true (e.g. isLoading from a query). */
  active: boolean;
}

export function SlowConnectionBanner({ active }: SlowConnectionBannerProps) {
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (!active) {
      setShow(false);
      return;
    }
    const t = setTimeout(() => setShow(true), DELAY_MS);
    return () => clearTimeout(t);
  }, [active]);

  if (!show) return null;

  return (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 rounded-xl border border-divider bg-surface px-4 py-3 shadow-lg text-sm text-ink-muted max-w-sm w-[calc(100vw-2rem)]">
      <span className="animate-spin text-base">⏳</span>
      <span>
        Server is waking up — this can take up to 60 seconds on the free tier.
      </span>
    </div>
  );
}
