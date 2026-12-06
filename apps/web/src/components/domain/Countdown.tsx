import { useEffect, useRef } from 'react';
import { cn } from '@/lib/cn';
import { useCountdown } from '@/hooks/useCountdown';

interface CountdownProps {
  target: string | null | undefined;
  size?: 'hero' | 'title' | 'inline';
  /**
   * Text shown when isDone instead of "00:00:00".
   * Defaults to "Finalizing..." — callers should change to "Starting..." or "Ended" as needed.
   */
  doneLabel?: string;
  className?: string;
}

function Countdown({ target, size = 'inline', doneLabel = 'Finalizing...', className }: CountdownProps) {
  const { days, hours, minutes, seconds, isDone, remainingMs } = useCountdown(target);

  const liveRef = useRef<HTMLSpanElement>(null);

  // Announce at 60 s, 30 s, 10 s — not every second (FE-A11Y-3)
  const prevMs = useRef(remainingMs);
  useEffect(() => {
    const thresholds = [60_000, 30_000, 10_000];
    for (const t of thresholds) {
      if (prevMs.current > t && remainingMs <= t && liveRef.current) {
        const totalSec = Math.ceil(remainingMs / 1000);
        liveRef.current.textContent = `${totalSec} seconds remaining`;
      }
    }
    prevMs.current = remainingMs;
  }, [remainingMs]);

  const isWarning = !isDone && remainingMs < 2 * 60_000;
  const isDanger = !isDone && remainingMs < 30_000;

  const colorClass = isDanger
    ? 'text-danger'
    : isWarning
      ? 'text-warning'
      : 'text-text';

  if (isDone) {
    const doneClass =
      size === 'hero'
        ? 'text-2xl font-semibold tabular'
        : size === 'title'
          ? 'text-lg font-semibold tabular'
          : 'text-sm font-medium tabular';
    return (
      <span className={cn('text-text-muted', doneClass, className)} aria-live="polite">
        {doneLabel}
      </span>
    );
  }

  const showDays = days > 0;
  const parts = showDays
    ? [
        { label: 'd', value: days },
        { label: 'h', value: hours },
        { label: 'm', value: minutes },
        { label: 's', value: seconds },
      ]
    : [
        { label: 'h', value: hours },
        { label: 'm', value: minutes },
        { label: 's', value: seconds },
      ];

  const containerClass =
    size === 'hero'
      ? 'text-[56px] leading-[60px] font-semibold gap-1 tracking-[-0.02em]'
      : size === 'title'
        ? 'text-2xl font-semibold gap-1'
        : 'text-sm font-medium gap-0.5';

  const digitClass =
    size === 'hero'
      ? 'tabular min-w-[2.5ch]'
      : size === 'title'
        ? 'tabular min-w-[2ch]'
        : 'tabular';

  return (
    <>
      {/* Hidden live region — announces only at key thresholds */}
      <span ref={liveRef} className="sr-only" aria-live="polite" aria-atomic="true" />
      <span
        className={cn('inline-flex items-baseline', containerClass, colorClass, className)}
        aria-label={`${days > 0 ? `${days} days ` : ''}${hours} hours ${minutes} minutes ${seconds} seconds remaining`}
        role="timer"
      >
        {parts.map(({ label, value }, i) => (
          <span key={label} className="inline-flex items-baseline gap-0">
            {i > 0 && <span className="opacity-40 mx-0.5">:</span>}
            <span className={digitClass}>{String(value).padStart(2, '0')}</span>
            {size === 'inline' && (
              <span className="text-xs opacity-50 ml-px">{label}</span>
            )}
          </span>
        ))}
      </span>
    </>
  );
}

export { Countdown };
