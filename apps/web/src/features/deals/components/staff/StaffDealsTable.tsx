/**
 * Staff deals table — desktop DataTable and compact mobile cards (<768px).
 */
import { type ReactNode, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { DealStatusBadge } from '@/components/domain/DealStatusBadge';
import { DataTable, type Column } from '@/components/ui/data-table';
import { EmptyState } from '@/components/ui/empty-state';
import { routeTo } from '@/constants/routes.constants';
import type { User } from '@/features/auth/api';
import type { Deal } from '../../api';
import type { DealSortBy, DealSortDir } from '../../keys';
import { getShortDealId } from '../../staffUtils';
import { DealActionsMenu } from './DealActionsMenu';
import { PriceCell, ScheduleCell, StockCell } from './StaffDealCells';
import { StaffDealMobileCard, StaffDealMobileSkeleton } from './StaffDealMobileCard';

interface StaffDealsTableProps {
  deals: Deal[];
  user: User;
  loading?: boolean;
  hideOwner?: boolean;
  sortBy?: DealSortBy;
  sortDir?: DealSortDir;
  onSortChange?: (sortBy: DealSortBy) => void;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: ReactNode;
}

export function StaffDealsTable({
  deals,
  user,
  loading,
  hideOwner = false,
  sortBy,
  sortDir,
  onSortChange,
  emptyTitle = 'No deals found.',
  emptyDescription = 'Create your first deal to get started.',
  emptyAction,
}: StaffDealsTableProps) {
  const navigate = useNavigate();

  const columns: Column<Deal>[] = useMemo(
    () => [
      {
        key: 'title',
        header: 'Deal',
        cell: (deal) => (
          <div className="flex items-center gap-3 min-w-0">
            {deal.imageUrl ? (
              <img
                src={deal.imageUrl}
                alt=""
                aria-hidden="true"
                className="w-10 h-10 rounded-md border border-border object-cover shrink-0 bg-surface-subtle"
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).style.display = 'none';
                }}
              />
            ) : (
              <div className="w-10 h-10 rounded-md border border-border bg-surface-subtle shrink-0" />
            )}
            <div className="min-w-0 flex flex-col gap-0.5">
              <span
                className="truncate font-medium text-text text-sm leading-tight"
                title={deal.title}
              >
                {deal.title}
              </span>
              <span className="text-[11px] font-mono text-text-subtle leading-tight">
                #{getShortDealId(deal.id)}
              </span>
            </div>
          </div>
        ),
        className: 'max-w-[260px] h-[68px]',
      },
      {
        key: 'status',
        header: 'Status',
        cell: (deal) => <DealStatusBadge status={deal.status} />,
        className: 'h-[68px] whitespace-nowrap',
      },
      {
        key: 'stock',
        header: 'Stock',
        sortKey: 'stock',
        cell: (deal) => <StockCell deal={deal} />,
        className: 'h-[68px]',
      },
      {
        key: 'price',
        header: 'Price',
        sortKey: 'price',
        cell: (deal) => <PriceCell deal={deal} />,
        className: 'h-[68px]',
      },
      {
        key: 'schedule',
        header: 'Schedule',
        sortKey: 'schedule',
        cell: (deal) => <ScheduleCell deal={deal} />,
        className: 'h-[68px]',
      },
      ...(!hideOwner
        ? [
            {
              key: 'owner',
              header: 'Owner',
              cell: (deal: Deal) => (
                <span className="text-xs text-text-muted truncate block max-w-[130px]">
                  {deal.owner?.name ?? `${deal.ownerId.slice(0, 8)}…`}
                </span>
              ),
              className: 'h-[68px]',
            },
          ]
        : []),
      {
        key: 'actions',
        header: '',
        cell: (deal) => (
          <div onClick={(e) => e.stopPropagation()} className="flex justify-end">
            <DealActionsMenu
              deal={deal}
              user={user}
              compact
              onDeleted={() => {
                /* list auto-refreshes via cache invalidation */
              }}
            />
          </div>
        ),
        className: 'w-12 h-[68px]',
      },
    ],
    [hideOwner, user],
  );

  return (
    <>
      <div className="hidden md:block">
        <DataTable
          columns={columns}
          data={deals}
          getRowKey={(d) => d.id}
          loading={loading}
          skeletonRows={6}
          emptyTitle={emptyTitle}
          emptyDescription={emptyDescription}
          emptyAction={emptyAction}
          onRowClick={(deal) => navigate(routeTo.staffDealDetail(deal.id))}
          sortBy={sortBy}
          sortDir={sortDir}
          onSortChange={onSortChange ? (key) => onSortChange(key as DealSortBy) : undefined}
        />
      </div>

      <div className="md:hidden flex flex-col gap-3">
        {loading ? (
          <StaffDealMobileSkeleton />
        ) : deals.length === 0 ? (
          <div className="rounded-lg border border-border bg-surface px-4">
            <EmptyState title={emptyTitle} description={emptyDescription} action={emptyAction} />
          </div>
        ) : (
          deals.map((deal) => (
            <StaffDealMobileCard
              key={deal.id}
              deal={deal}
              user={user}
              hideOwner={hideOwner}
              onOpen={() => navigate(routeTo.staffDealDetail(deal.id))}
            />
          ))
        )}
      </div>
    </>
  );
}
