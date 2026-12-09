import { DealStatusBadge } from '@/components/domain/DealStatusBadge';
import { Skeleton } from '@/components/ui/skeleton';
import type { User } from '@/features/auth/api';
import type { Deal } from '../../api';
import { getShortDealId } from '../../staffUtils';
import { DealActionsMenu } from './DealActionsMenu';
import { PriceCell, ScheduleCell, StockCell } from './StaffDealCells';

export function StaffDealMobileSkeleton() {
  return (
    <>
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="rounded-[var(--radius-lg)] border border-divider bg-surface p-4 flex flex-col gap-3">
          <div className="flex items-center gap-3">
            <Skeleton className="w-11 h-11 rounded-[8px] shrink-0" />
            <div className="flex-1 flex flex-col gap-1.5">
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-3 w-20" />
            </div>
          </div>
          <Skeleton className="h-3 w-full" />
        </div>
      ))}
    </>
  );
}

export function StaffDealMobileCard({
  deal,
  user,
  hideOwner,
  onOpen,
}: {
  deal: Deal;
  user: User;
  hideOwner: boolean;
  onOpen: () => void;
}) {
  return (
    <article
      onClick={onOpen}
      className="rounded-[var(--radius-lg)] border border-divider bg-surface p-3.5 flex flex-col gap-3 cursor-pointer hover:border-navy-600 transition-colors"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          {deal.imageUrl ? (
            <img
              src={deal.imageUrl}
              alt=""
              aria-hidden="true"
              className="w-11 h-11 rounded-[8px] border border-divider object-cover shrink-0 bg-bg-sunken"
            />
          ) : (
            <div className="w-11 h-11 rounded-[8px] border border-divider bg-bg-sunken shrink-0" />
          )}
          <div className="min-w-0 flex flex-col gap-1">
            <h3 className="text-sm font-medium text-navy-900 truncate" title={deal.title}>
              {deal.title}
            </h3>
            <div className="flex items-center gap-2">
              <DealStatusBadge status={deal.status} />
              <span className="text-[11px] font-mono text-ink-muted">
                #{getShortDealId(deal.id)}
              </span>
            </div>
          </div>
        </div>
        <div onClick={(e) => e.stopPropagation()} className="shrink-0">
          <DealActionsMenu deal={deal} user={user} compact />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 pt-2.5 border-t border-divider">
        <PriceCell deal={deal} />
        <ScheduleCell deal={deal} />
      </div>

      <div className="flex items-center justify-between gap-3 pt-2 border-t border-divider">
        <div className="flex-1">
          <StockCell deal={deal} />
        </div>
        {!hideOwner && (
          <span className="text-xs text-ink-muted truncate max-w-[110px]">
            {deal.owner?.name ?? `${deal.ownerId.slice(0, 8)}…`}
          </span>
        )}
      </div>
    </article>
  );
}
