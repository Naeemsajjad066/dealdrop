import { cn } from '@/lib/cn';

interface StockBarProps {
  available: number;
  initial: number;
  /** Optional override for the total capacity denominator. */
  total?: number;
  /** When provided, renders "N left" and "N sold" aligned to the bar's ends above the track. */
  sold?: number;
  held?: number;
  className?: string;
}

function StockBar({
  available,
  initial,
  total: totalOverride,
  sold,
  held,
  className,
}: StockBarProps) {
  const total = totalOverride ?? initial;
  const pct = total > 0 ? Math.max(0, Math.min(100, (available / total) * 100)) : 0;

  // Healthy — section-heading (navy-700 light, #9FB3CC dark); <=20% remaining — accent; sold out — ink-muted
  const fillClass =
    available <= 0
      ? 'bg-ink-muted'
      : pct <= 20
        ? 'bg-accent'
        : 'bg-[var(--section-heading)]';

  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      {sold !== undefined && (
        <div className="flex items-baseline justify-between gap-2 text-xs tabular">
          <span className="font-semibold text-ink-body">{available} left</span>
          <span className="text-ink-muted">
            {sold} sold{held && held > 0 ? ` · ${held} held` : ''}
          </span>
        </div>
      )}

      {/* Track — 6px height, fully rounded */}
      <div
        className="h-1.5 w-full rounded-full bg-navy-100 overflow-hidden"
        role="presentation"
      >
        <div
          className={cn('h-full rounded-full transition-all duration-300 ease-out', fillClass)}
          style={{ width: `${pct}%` }}
        />
      </div>

      {/* Default bottom label when sold count isn't shown */}
      {sold === undefined && (
        <p className="text-xs text-ink-muted tabular">
          {available > 0 ? (
            <>
              <span className="font-semibold text-ink-body">{available}</span>
              {' of '}
              <span>{initial}</span>
              {' left'}
            </>
          ) : (
            'Sold out'
          )}
        </p>
      )}
    </div>
  );
}

export { StockBar };
