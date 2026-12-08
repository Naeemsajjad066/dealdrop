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
      {/* Main price */}
      <span className={cn('text-text', priceClass)}>{formatMoney(amount)}</span>

      {/* Struck original + discount badge — clustered together */}
      {hasDiscount && (
        <span className="inline-flex items-baseline gap-1.5">
          <span className={cn('text-text-subtle line-through', strikeClass)}>
            {formatMoney(originalAmount!)}
          </span>
          {pct > 0 && (
            <span
              className={cn(
                'inline-flex items-center px-1.5 py-px rounded bg-accent-subtle text-accent',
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
