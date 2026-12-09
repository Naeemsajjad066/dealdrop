import { CopyButton } from '@/components/common/CopyButton';
import { ReservationStatusBadge } from '@/components/domain/ReservationStatusBadge';
import { DataTable, type Column } from '@/components/ui/data-table';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import type { Reservation } from '@/features/reservations/api';
import { formatReservationDateTime } from '@/features/reservations/utils';
import { formatMoney } from '@/lib/money';
import { getShortDealId } from '../../../staffUtils';

const RES_COLUMNS: Column<Reservation>[] = [
  {
    key: 'id',
    header: 'Ref',
    cell: (r) => {
      const code = getShortDealId(r.id);
      return <CopyButton value={code} showCopiedText ariaLabel={`Copy reference ${code}`} />;
    },
    className: 'h-[60px]',
  },
  {
    key: 'customer',
    header: 'Customer',
    cell: (r) => (
      <div className="flex flex-col min-w-0">
        <span className="text-sm font-medium text-text truncate">{r.user?.name ?? '—'}</span>
        <span className="text-xs text-text-subtle truncate">{r.user?.email ?? ''}</span>
      </div>
    ),
    className: 'h-[60px] max-w-[220px]',
  },
  {
    key: 'quantity',
    header: 'Qty',
    headerClassName: 'text-right',
    className: 'h-[60px] text-right',
    cell: (r) => <span className="tabular text-sm">{r.quantity}</span>,
  },
  {
    key: 'total',
    header: 'Total',
    headerClassName: 'text-right',
    className: 'h-[60px] text-right whitespace-nowrap',
    cell: (r) => (
      <span className="tabular text-sm font-medium">{formatMoney(r.unitPrice * r.quantity)}</span>
    ),
  },
  {
    key: 'status',
    header: 'Status',
    cell: (r) => <ReservationStatusBadge status={r.status} />,
    className: 'h-[60px] whitespace-nowrap',
  },
  {
    key: 'created',
    header: 'Created',
    cell: (r) => (
      <span className="text-xs text-text-muted tabular whitespace-nowrap">
        {formatReservationDateTime(r.createdAt)}
      </span>
    ),
    className: 'h-[60px]',
  },
];

export function DealRecentReservationsList({
  reservations,
  loading,
}: {
  reservations: Reservation[];
  loading: boolean;
}) {
  return (
    <>
      <div className="hidden md:block">
        <DataTable
          columns={RES_COLUMNS}
          data={reservations}
          getRowKey={(r) => r.id}
          loading={loading}
          emptyTitle="No reservations yet."
          emptyDescription="Reservations placed on this deal will appear here."
          skeletonRows={4}
        />
      </div>

      <div className="md:hidden flex flex-col gap-3">
        {loading ? (
          Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-xl" />
          ))
        ) : reservations.length === 0 ? (
          <div className="rounded-xl border border-border bg-surface px-4 py-8 text-center">
            <EmptyState
              title="No reservations yet."
              description="Reservations placed on this deal will appear here."
              className="items-center text-center py-0"
            />
          </div>
        ) : (
          reservations.map((r) => {
            const code = getShortDealId(r.id);
            return (
              <article
                key={r.id}
                className="rounded-xl border border-border bg-surface p-4 flex flex-col gap-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <ReservationStatusBadge status={r.status} />
                    <CopyButton value={code} showCopiedText ariaLabel={`Copy reference ${code}`} />
                  </div>
                  <span className="text-sm font-semibold text-text tabular">
                    {formatMoney(r.unitPrice * r.quantity)}
                  </span>
                </div>
                <div className="flex items-baseline justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-text truncate">{r.user?.name ?? '—'}</p>
                    <p className="text-xs text-text-subtle truncate">{r.user?.email ?? ''}</p>
                  </div>
                  <span className="text-xs text-text-muted tabular shrink-0">
                    Qty: {r.quantity}
                  </span>
                </div>
                <p className="text-xs text-text-subtle tabular pt-2 border-t border-border/70">
                  {formatReservationDateTime(r.createdAt)}
                </p>
              </article>
            );
          })
        )}
      </div>
    </>
  );
}
