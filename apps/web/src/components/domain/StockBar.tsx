import { cn } from '@/lib/cn';

interface StockBarProps {
  available: number;
  initial: number;
  className?: string;
}

function StockBar({ available, initial, className }: StockBarProps) {
  const pct = initial > 0 ? Math.max(0, Math.min(100, (available / initial) * 100)) : 0;
  const remaining = available;

  const fillClass =
    pct <= 10
      ? 'bg-danger'
      : pct <= 30
        ? 'bg-warning'
        : 'bg-text'; // design.md 8.5: healthy fill is --text (near-black), not success green

  return (
    <div className={cn('flex flex-col gap-1', className)}>
      <div className="h-1 w-full rounded-full bg-surface-inset overflow-hidden" role="presentation">
        <div
          className={cn('h-full rounded-full transition-all duration-500', fillClass)}
          style={{ width: `${pct}%` }}
        />
      </div>
      <p className="text-xs text-text-muted">
        {remaining > 0 ? (
          <>
            <span className="font-medium text-text">{remaining}</span> left
          </>
        ) : (
          'Sold out'
        )}
      </p>
    </div>
  );
}

export { StockBar };
