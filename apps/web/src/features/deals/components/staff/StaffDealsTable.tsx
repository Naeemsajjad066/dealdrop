/**
 * Staff deals table — desktop DataTable (64-72px rows, sticky header, sortable)
 * and compact mobile cards (<768px).
 */
import { type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { DataTable, type Column } from '@/components/ui/data-table';
import { DealStatusBadge } from '@/components/domain/DealStatusBadge';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/ui/empty-state';
import { cn } from '@/lib/cn';
import { discountPercent, formatMoney } from '@/lib/money';
import { DealActionsMenu } from './DealActionsMenu';
import { formatDealSchedule, getShortDealId } from '../../staffUtils';
import type { Deal } from '../../api';
import type { DealSortBy, DealSortDir } from '../../keys';
import type { components } from '@/api/schema';

type User = components['schemas']['User'];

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

function StockCell({ deal }: { deal: Deal }) {
  const sold = deal.confirmedUnits ?? 0;
  const held = deal.heldUnits ?? 0;

  // Total capacity = available + confirmed (sold) + held.
  // This is always accurate regardless of admin stock adjustments, because it
  // accounts for every unit by its current state rather than relying on
  // initialStock (which is the creation value and doesn't change with adjustments).
  const totalCapacity = deal.availableStock + sold + held;

  const pct =
    totalCapacity > 0
      ? Math.max(0, Math.min(100, (deal.availableStock / totalCapacity) * 100))
      : 0;

  const fillClass =
    pct <= 10 ? 'bg-danger' : pct <= 30 ? 'bg-warning' : 'bg-ink';

  return (
    <div className="flex flex-col gap-1.5 min-w-[128px] tabular">
      <div className="flex items-baseline justify-between gap-2 text-xs">
        <span className="font-medium text-text">{deal.availableStock} left</span>
        <span className="text-text-muted">
          {sold} sold{held > 0 ? ` · ${held} held` : ''}
        </span>
      </div>
      <div
        className="h-1 w-full bg-surface-inset overflow-hidden rounded-[2px]"
        role="presentation"
      >
        <div
          className={cn('h-full transition-all duration-300', fillClass)}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

function PriceCell({ deal }: { deal: Deal }) {
  const hasDiscount = deal.originalPrice > deal.dealPrice;
  const pct = hasDiscount ? discountPercent(deal.originalPrice, deal.dealPrice) : 0;

  return (
    <div className="flex flex-col gap-0.5 tabular whitespace-nowrap">
      <span className="text-sm font-semibold text-text leading-tight">
        {formatMoney(deal.dealPrice)}
      </span>
      {hasDiscount && (
        <div className="flex items-center gap-1.5 text-[11px] leading-tight">
          <span className="text-text-subtle line-through">
            {formatMoney(deal.originalPrice)}
          </span>
          {pct > 0 && (
            <span className="font-medium text-success">-{pct}%</span>
          )}
        </div>
      )}
    </div>
  );
}

function ScheduleCell({ deal }: { deal: Deal }) {
  const schedule = formatDealSchedule(deal.goLiveAt, deal.endAt);
  if (!schedule) {
    return <span className="text-xs text-text-subtle">—</span>;
  }

  return (
    <div className="flex flex-col gap-0.5 tabular">
      <span className="text-xs font-medium text-text whitespace-nowrap leading-tight">
        {schedule.dateLine}
      </span>
      {schedule.timeLine && (
        <span className="text-[11px] text-text-muted whitespace-nowrap leading-tight">
          {schedule.timeLine}
        </span>
      )}
    </div>
  );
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

  const columns: Column<Deal>[] = [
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
  ];

  return (
    <>
      {/* Desktop & tablet table (md+) */}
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
          onRowClick={(deal) => navigate(`/staff/deals/${deal.id}`)}
          sortBy={sortBy}
          sortDir={sortDir}
          onSortChange={onSortChange ? (key) => onSortChange(key as DealSortBy) : undefined}
        />
      </div>

      {/* Mobile compact cards (<md) */}
      <div className="md:hidden flex flex-col gap-3">
        {loading ? (
          Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="rounded-lg border border-border bg-surface p-4 flex flex-col gap-3">
              <div className="flex items-center gap-3">
                <Skeleton className="w-11 h-11 rounded-md shrink-0" />
                <div className="flex-1 flex flex-col gap-1.5">
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-3 w-20" />
                </div>
              </div>
              <Skeleton className="h-3 w-full" />
            </div>
          ))
        ) : deals.length === 0 ? (
          <div className="rounded-lg border border-border bg-surface px-4">
            <EmptyState title={emptyTitle} description={emptyDescription} action={emptyAction} />
          </div>
        ) : (
          deals.map((deal) => (
            <article
              key={deal.id}
              onClick={() => navigate(`/staff/deals/${deal.id}`)}
              className="rounded-lg border border-border bg-surface p-3.5 flex flex-col gap-3 cursor-pointer hover:border-border-strong transition-colors"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  {deal.imageUrl ? (
                    <img
                      src={deal.imageUrl}
                      alt=""
                      aria-hidden="true"
                      className="w-11 h-11 rounded-md border border-border object-cover shrink-0 bg-surface-subtle"
                    />
                  ) : (
                    <div className="w-11 h-11 rounded-md border border-border bg-surface-subtle shrink-0" />
                  )}
                  <div className="min-w-0 flex flex-col gap-1">
                    <h3 className="text-sm font-medium text-text truncate" title={deal.title}>
                      {deal.title}
                    </h3>
                    <div className="flex items-center gap-2">
                      <DealStatusBadge status={deal.status} />
                      <span className="text-[11px] font-mono text-text-subtle">
                        #{getShortDealId(deal.id)}
                      </span>
                    </div>
                  </div>
                </div>
                <div onClick={(e) => e.stopPropagation()} className="shrink-0">
                  <DealActionsMenu deal={deal} user={user} compact />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2.5 border-t border-border/70">
                <PriceCell deal={deal} />
                <ScheduleCell deal={deal} />
              </div>

              <div className="flex items-center justify-between gap-3 pt-2 border-t border-border/70">
                <div className="flex-1">
                  <StockCell deal={deal} />
                </div>
                {!hideOwner && (
                  <span className="text-xs text-text-muted truncate max-w-[110px]">
                    {deal.owner?.name ?? `${deal.ownerId.slice(0, 8)}…`}
                  </span>
                )}
              </div>
            </article>
          ))
        )}
      </div>
    </>
  );
}
