import { CopyButton } from '@/components/common/CopyButton';
import { ReservationStatusBadge } from '@/components/domain/ReservationStatusBadge';
import { DataTable, type Column } from '@/components/ui/data-table';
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
    className: 'h-[58px]',
  },
  {
    key: 'customer',
    header: 'Customer',
    cell: (r) => (
      <div className="flex flex-col min-w-0">
        <span className="text-sm font-semibold text-text-strong truncate">{r.user?.name ?? '—'}</span>
        <span className="text-xs text-ink-muted truncate">{r.user?.email ?? ''}</span>
      </div>
    ),
    className: 'h-[58px] max-w-[220px]',
  },
  {
    key: 'quantity',
    header: 'Qty',
    headerClassName: 'text-right',
    className: 'h-[58px] text-right',
    cell: (r) => <span className="tabular-nums text-sm text-text-strong">{r.quantity}</span>,
  },
  {
    key: 'total',
    header: 'Total',
    headerClassName: 'text-right',
    className: 'h-[58px] text-right whitespace-nowrap',
    cell: (r) => (
      <span className="tabular-nums text-sm font-semibold text-text-strong">
        {formatMoney(r.unitPrice * r.quantity)}
      </span>
    ),
  },
  {
    key: 'status',
    header: 'Status',
    cell: (r) => <ReservationStatusBadge status={r.status} />,
    className: 'h-[58px] whitespace-nowrap',
  },
  {
    key: 'created',
    header: 'Created',
    cell: (r) => (
      <span className="text-[13px] text-ink-muted tabular-nums whitespace-nowrap">
        {formatReservationDateTime(r.createdAt)}
      </span>
    ),
    className: 'h-[58px]',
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
    <DataTable
      columns={RES_COLUMNS}
      data={reservations}
      getRowKey={(r) => r.id}
      loading={loading}
      emptyTitle="No reservations yet."
      emptyDescription="Reservations placed on this deal will appear here."
      skeletonRows={4}
    />
  );
}
