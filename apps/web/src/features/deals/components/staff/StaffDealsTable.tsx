/**
 * Staff deals table — title/thumbnail, status, stock, prices, times, owner, actions.
 * modules.md 9.3 step 4 · requirements.md 7.7
 */
import { useNavigate } from 'react-router-dom';
import { DataTable, type Column } from '@/components/ui/data-table';
import { DealStatusBadge } from '@/components/domain/DealStatusBadge';
import { Money } from '@/components/domain/Money';
import { DealActionsMenu } from './DealActionsMenu';
import type { Deal } from '../../api';
import type { components } from '@/api/schema';

type User = components['schemas']['User'];

interface StaffDealsTableProps {
  deals: Deal[];
  user: User;
  loading?: boolean;
}

export function StaffDealsTable({ deals, user, loading }: StaffDealsTableProps) {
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
              className="w-9 h-9 rounded-md border border-border object-cover shrink-0 bg-surface-subtle"
              onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
            />
          ) : (
            <div className="w-9 h-9 rounded-md border border-border bg-surface-subtle shrink-0" />
          )}
          <span className="truncate font-medium text-text text-sm">{deal.title}</span>
        </div>
      ),
      className: 'max-w-[260px]',
    },
    {
      key: 'status',
      header: 'Status',
      cell: (deal) => <DealStatusBadge status={deal.status} />,
    },
    {
      key: 'stock',
      header: 'Stock',
      cell: (deal) => (
        <span className="tabular text-sm text-text-muted">
          {deal.availableStock}/{deal.initialStock}
        </span>
      ),
    },
    {
      key: 'price',
      header: 'Price',
      cell: (deal) => (
        <Money amount={deal.dealPrice} originalAmount={deal.originalPrice} size="sm" />
      ),
    },
    {
      key: 'goLiveAt',
      header: 'Go-live',
      cell: (deal) =>
        deal.goLiveAt
          ? <span className="text-xs text-text-muted tabular">{new Date(deal.goLiveAt).toLocaleString()}</span>
          : <span className="text-xs text-text-subtle">—</span>,
    },
    {
      key: 'endAt',
      header: 'Ends',
      cell: (deal) =>
        deal.endAt
          ? <span className="text-xs text-text-muted tabular">{new Date(deal.endAt).toLocaleString()}</span>
          : <span className="text-xs text-text-subtle">—</span>,
    },
    {
      key: 'owner',
      header: 'Owner',
      cell: (deal) => (
        <span className="text-xs text-text-muted truncate max-w-[120px]">
          {deal.owner?.name ?? deal.ownerId.slice(0, 8) + '…'}
        </span>
      ),
    },
    {
      key: 'actions',
      header: '',
      cell: (deal) => (
        // stopPropagation prevents the row click handler from firing when
        // interacting with the actions menu
        <div onClick={(e) => e.stopPropagation()}>
          <DealActionsMenu
            deal={deal}
            user={user}
            compact
            onDeleted={() => {/* list auto-refreshes via cache invalidation */}}
          />
        </div>
      ),
      className: 'w-10',
    },
  ];

  return (
    <DataTable
      columns={columns}
      data={deals}
      getRowKey={(d) => d.id}
      loading={loading}
      emptyTitle="No deals found."
      emptyDescription="Create your first deal to get started."
      onRowClick={(deal) => navigate(`/staff/deals/${deal.id}`)}
    />
  );
}
