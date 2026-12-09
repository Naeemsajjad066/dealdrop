import { cn } from '@/lib/cn';
import { formatMoney, discountPercent } from '@/lib/money';

interface MoneyProps {
  amount: number;
  originalAmount?: number;
  className?: string;
  size?: 'sm' | 'md' | 'lg' | 'detail';
}

function Money({ amount, originalAmount, className, size = 'md' }: MoneyProps) {
  const hasDiscount = originalAmount !== undefined && originalAmount > amount;
  const pct = hasDiscount ? discountPercent(originalAmount!, amount) : 0;

  const priceClass = {
    sm:     'text-sm font-semibold',
    md:     'text-base font-semibold',
    lg:     'text-2xl font-semibold',
    detail: 'text-[28px] leading-[32px] font-semibold tracking-[-0.01em]',
  }[size];

  const strikeClass = {
    sm:     'text-xs',
    md:     'text-sm',
    lg:     'text-base',
    detail: 'text-base',
  }[size];

  const discountTextClass = {
    sm:     'text-xs',
    md:     'text-xs font-medium',
    lg:     'text-sm font-medium',
    detail: 'text-sm font-medium',
  }[size];

  return (
    <span className={cn('inline-flex items-baseline gap-2 tabular', className)}>
      {/* Main price — navy-900 for the key number */}
      <span className={cn('text-navy-900', priceClass)}>{formatMoney(amount)}</span>

      {hasDiscount && (
        <span className="inline-flex items-baseline gap-1.5">
          {/* Strike-through original — ink-muted, clearly subordinate */}
          <span className={cn('text-ink-muted line-through', strikeClass)}>
            {formatMoney(originalAmount!)}
          </span>
          {pct > 0 && (
            // Discount badge — accent-tint bg, accent-ink text (passes AA)
            <span
              className={cn(
                'inline-flex items-center px-1.5 py-px rounded-[var(--radius-sm)] bg-accent-tint text-accent-ink',
                discountTextClass,
              )}
            >
              -{pct}%
            </span>
          )}
        </span>
      )}
    </span>
  );
}

export { Money };
