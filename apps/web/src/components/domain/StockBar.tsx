import { cn } from '@/lib/cn';

interface StockBarProps {
  available: number;
  initial: number;
  /** Optional override for the total capacity denominator.
   *  Use when initialStock has been adjusted by admin — pass initialStock + netAdjustments.
   *  Falls back to initial when not provided. */
  total?: number;
  className?: string;
}

function StockBar({ available, initial, total: totalOverride, className }: StockBarProps) {
  const total = totalOverride ?? initial;
  const pct = total > 0 ? Math.max(0, Math.min(100, (available / total) * 100)) : 0;

  // design.md 8.5: healthy fill is --text (near-black), warning from 30–10%, danger below 10%
  const fillClass =
    pct <= 10
      ? 'bg-danger'
      : pct <= 30
        ? 'bg-warning'
        : 'bg-text';

  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      {/* Track — radius 2px per spec, not pill */}
      <div
        className="h-1 w-full bg-surface-inset overflow-hidden"
        style={{ borderRadius: '2px' }}
        role="presentation"
      >
        <div
          className={cn('h-full transition-all duration-300 ease-out', fillClass)}
          style={{ width: `${pct}%`, borderRadius: '2px' }}
        />
      </div>
      {/* Label — "N of M left" with tabular numerals */}
      <p className="text-xs text-text-muted tabular">
        {available > 0 ? (
          <>
            <span className="font-medium text-text">{available}</span>
            {' of '}
            <span>{initial}</span>
            {' left'}
          </>
        ) : (
          'Sold out'
        )}
      </p>
    </div>
  );
}

export { StockBar };
