/**
 * Staff: Reservations — /staff/reservations
 * requirements.md 7.10 · modules.md 10.3 step 3
 *
 * Table: short id, customer name/email, deal title, quantity, total,
 *        status badge, created, expires.
 * Filters: deal (from URL ?dealId), status tabs.
 * Read-only — staff cannot reserve, pay or cancel from here.
 */
import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { PageHeader } from '@/components/ui/page-header';
import { FilterChips, type FilterChip } from '@/components/ui/filter-chips';
import { ErrorState } from '@/components/ui/error-state';
import { DataTable, type Column } from '@/components/ui/data-table';
import { ReservationStatusBadge } from '@/components/domain/ReservationStatusBadge';
import { formatMoney } from '@/lib/money';
import { useMyReservations } from '../hooks';
import type { Reservation } from '../api';

type TabValue = 'all' | 'HELD' | 'PAYMENT_PENDING' | 'CONFIRMED' | 'CANCELLED' | 'EXPIRED';

const STATUS_TABS: FilterChip[] = [
  { value: 'all',             label: 'All' },
  { value: 'HELD',            label: 'Held' },
  { value: 'PAYMENT_PENDING', label: 'Processing' },
  { value: 'CONFIRMED',       label: 'Confirmed' },
  { value: 'CANCELLED',       label: 'Cancelled' },
  { value: 'EXPIRED',         label: 'Expired' },
];

const COLUMNS: Column<Reservation>[] = [
  {
    key: 'id',
    header: 'Ref',
    cell: (r) => (
      <span className="font-mono text-xs text-text-muted">{r.id.slice(0, 8)}…</span>
    ),
  },
  {
    key: 'customer',
    header: 'Customer',
    cell: (r) => (
      <div className="flex flex-col min-w-0">
        <span className="text-sm text-text truncate">{r.user?.name ?? '—'}</span>
        <span className="text-xs text-text-subtle truncate">{r.user?.email ?? ''}</span>
      </div>
    ),
    className: 'max-w-[180px]',
  },
  {
    key: 'deal',
    header: 'Deal',
    cell: (r) => (
      <span className="text-sm text-text-muted truncate max-w-[160px] block" title={r.deal?.title}>
        {r.deal?.title ?? r.dealId.slice(0, 8) + '…'}
      </span>
    ),
    className: 'max-w-[160px]',
  },
  {
    key: 'quantity',
    header: 'Qty',
    cell: (r) => <span className="tabular text-sm">{r.quantity}</span>,
  },
  {
    key: 'total',
    header: 'Total',
    cell: (r) => (
      <span className="tabular text-sm">{formatMoney(r.unitPrice * r.quantity)}</span>
    ),
  },
  {
    key: 'status',
    header: 'Status',
    cell: (r) => <ReservationStatusBadge status={r.status} />,
  },
  {
    key: 'created',
    header: 'Created',
    cell: (r) => (
      <span className="text-xs text-text-muted tabular whitespace-nowrap">
        {new Date(r.createdAt).toLocaleString()}
      </span>
    ),
  },
  {
    key: 'expires',
    header: 'Expires',
    cell: (r) => (
      <span className="text-xs text-text-muted tabular whitespace-nowrap">
        {new Date(r.expiresAt).toLocaleString()}
      </span>
    ),
  },
];

export function StaffReservationsPage() {
  const [searchParams] = useSearchParams();
  const dealIdFilter   = searchParams.get('dealId') ?? undefined;

  const [tab, setTab] = useState<TabValue>('all');

  const { data, isLoading, isError, error, refetch } = useMyReservations(
    dealIdFilter ? { dealId: dealIdFilter } : {},
  );

  const reservations = useMemo(() => {
    const all = data?.reservations ?? [];
    if (tab === 'all') return all;
    return all.filter((r) => r.status === tab);
  }, [data?.reservations, tab]);

  // Build tab counts
  const chips: FilterChip[] = STATUS_TABS.map((chip) => ({
    ...chip,
    count:
      chip.value === 'all'
        ? (data?.reservations ?? []).length
        : (data?.reservations ?? []).filter((r) => r.status === chip.value).length,
  }));

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Reservations"
        description={
          dealIdFilter
            ? `Showing reservations for deal ${dealIdFilter.slice(0, 8)}…`
            : 'All reservations on your deals.'
        }
      />

      <FilterChips chips={chips} value={tab} onChange={(v) => setTab(v as TabValue)} />

      {isError ? (
        <ErrorState error={error} onRetry={() => void refetch()} className="py-8" />
      ) : (
        <DataTable
          columns={COLUMNS}
          data={reservations}
          getRowKey={(r) => r.id}
          loading={isLoading}
          emptyTitle="No reservations found."
          skeletonRows={6}
        />
      )}
    </div>
  );
}
