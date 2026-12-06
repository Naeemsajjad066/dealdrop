/**
 * Price block for deal detail — large deal price, struck original, accent discount.
 * design.md 8.6, 10.3: "28px price, struck original, accent discount"
 */
import { cn } from '@/lib/cn';
import { formatMoney, discountPercent } from '@/lib/money';

interface PriceBlockProps {
  dealPrice: number;
  originalPrice: number;
  className?: string;
}

export function PriceBlock({ dealPrice, originalPrice, className }: PriceBlockProps) {
  const pct = discountPercent(originalPrice, dealPrice);

  return (
    <div className={cn('flex items-baseline flex-wrap gap-x-3 gap-y-1 tabular', className)}>
      {/* Deal price — 28px per design.md scale */}
      <span className="text-[28px] leading-[32px] font-semibold text-text tracking-[-0.01em]">
        {formatMoney(dealPrice)}
      </span>

      {/* Original price — struck through */}
      {originalPrice > dealPrice && (
        <span className="text-sm text-text-subtle line-through">
          {formatMoney(originalPrice)}
        </span>
      )}

      {/* Discount — accent color per design.md 4.3 */}
      {pct > 0 && (
        <span className="text-sm font-medium text-accent">
          -{pct}%
        </span>
      )}
    </div>
  );
}
