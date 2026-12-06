import { cn } from '@/lib/cn';
import { formatMoney, discountPercent } from '@/lib/money';

interface MoneyProps {
  amount: number;
  originalAmount?: number;
  className?: string;
  strikeClassName?: string;
  discountClassName?: string;
  size?: 'sm' | 'md' | 'lg' | 'detail';
}

function Money({ amount, originalAmount, className, strikeClassName, discountClassName, size = 'md' }: MoneyProps) {
  const sizeClass = {
    sm: 'text-sm',
    md: 'text-base',
    lg: 'text-2xl font-semibold',
    // 28px per design.md price scale — used on deal detail panel
    detail: 'text-[28px] leading-[32px] font-semibold tracking-[-0.01em]',
  }[size];

  const hasDiscount = originalAmount !== undefined && originalAmount > amount;
  const pct = hasDiscount ? discountPercent(originalAmount!, amount) : 0;

  return (
    <span className={cn('inline-flex items-baseline gap-2 tabular', className)}>
      <span className={cn('font-semibold text-text', sizeClass)}>{formatMoney(amount)}</span>
      {hasDiscount && (
        <>
          <span className={cn('text-sm text-text-subtle line-through', strikeClassName)}>
            {formatMoney(originalAmount!)}
          </span>
          {pct > 0 && (
            <span className={cn('text-xs font-medium text-accent', discountClassName)}>
              -{pct}%
            </span>
          )}
        </>
      )}
    </span>
  );
}

export { Money };
