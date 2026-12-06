/**
 * Responsive 3-col → 2-col → 1-col grid.
 * design.md 10.2: 3 columns on desktop, 2 on tablet, 1 on mobile.
 */
import type { Deal } from '../../api';
import { DealCard } from './DealCard';
import { DealCardSkeleton } from './DealCardSkeleton';

interface DealGridProps {
  deals: Deal[];
  loading?: boolean;
  skeletonCount?: number;
}

export function DealGrid({ deals, loading, skeletonCount = 6 }: DealGridProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
      {loading
        ? Array.from({ length: skeletonCount }).map((_, i) => (
            <DealCardSkeleton key={i} />
          ))
        : deals.map((deal) => <DealCard key={deal.id} deal={deal} />)}
    </div>
  );
}
