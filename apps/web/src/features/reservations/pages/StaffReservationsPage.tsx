/**
 * Staff: Reservations — /staff/reservations
 */
import { useMemo, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';
import { CopyButton } from '@/components/common/CopyButton';
import { PaginationBar } from '@/components/common/PaginationBar';
import { SearchInput } from '@/components/common/SearchInput';
import { ReservationStatusBadge } from '@/components/domain/ReservationStatusBadge';
import { Button } from '@/components/ui/button';
import { DataTable, type Column } from '@/components/ui/data-table';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { FilterChips, type FilterChip } from '@/components/ui/filter-chips';
import { PageHeader } from '@/components/ui/page-header';
import { ROLES } from '@/constants/app.constants';
import { routeTo } from '@/constants/routes.constants';
import { DateRangePicker } from '@/features/analytics/components/DateRangePicker';
import { useSession } from '@/features/auth/session';
import { useDeals } from '@/features/deals/hooks';
import { getShortDealId } from '@/features/deals/staffUtils';
import { formatMoney } from '@/lib/money';
import type { Reservation } from '../api';
import { DealFilterPicker } from '../components/DealFilterPicker';
import { ReservationActivityCell } from '../components/ReservationActivityCell';
import {
  StaffReservationMobileCard,
  StaffReservationMobileSkeleton,
} from '../components/StaffReservationMobileCard';
import { StaffReservationDrawer } from '../components/StaffReservationDrawer';
import { useLiveStaffReservations } from '../hooks';
import {
  parseFilterIsoBound,
  type StaffReservationTabValue,
  useStaffReservationsParams,
} from '../hooks/useStaffReservationsParams';
import type { ReservationSortBy } from '../keys';
import { formatReservationDateTime, getReferenceCode } from '../utils';

const STATUS_TABS: FilterChip[] = [
  { value: 'all', label: 'All' },
  { value: 'HELD', label: 'Held' },
  { value: 'PAYMENT_PENDING', label: 'Processing' },
  { value: 'CONFIRMED', label: 'Confirmed' },
  { value: 'CANCELLED', label: 'Cancelled' },
  { value: 'EXPIRED', label: 'Expired' },
];

const COLUMNS: Column<Reservation>[] = [
  {
    key: 'ref',
    header: 'Ref',
    cell: (r) => {
      const code = getReferenceCode(r.id);
      return <CopyButton value={code} stopPropagation ariaLabel={`Copy reference ${code}`} />;
    },
  },
  {
    key: 'customer',
    header: 'Customer',
    cell: (r) => (
      <div className="flex flex-col min-w-0">
        <span className="text-sm font-medium text-navy-700 truncate">{r.user?.name ?? '—'}</span>
        <span className="text-xs text-ink-muted truncate">{r.user?.email ?? ''}</span>
      </div>
    ),
    className: 'max-w-[190px]',
  },
  {
    key: 'deal',
    header: 'Deal',
    cell: (r) => (
      <Link
        to={routeTo.staffDealDetail(r.dealId)}
        onClick={(e) => e.stopPropagation()}
        className="text-sm font-medium text-accent-ink hover:underline truncate max-w-[170px] block"
        title={r.deal?.title}
      >
        {r.deal?.title ?? `${r.dealId.slice(0, 8)}…`}
      </Link>
    ),
    className: 'max-w-[170px]',
  },
  {
    key: 'quantity',
    header: 'Qty',
    headerClassName: 'text-right',
    className: 'text-right',
    cell: (r) => <span className="tabular text-sm">{r.quantity}</span>,
  },
  {
    key: 'total',
    header: 'Total',
    sortKey: 'total',
    headerClassName: 'text-right',
    className: 'text-right whitespace-nowrap',
    cell: (r) => (
      <span className="tabular text-sm font-medium">{formatMoney(r.unitPrice * r.quantity)}</span>
    ),
  },
  {
    key: 'status',
    header: 'Status',
    cell: (r) => <ReservationStatusBadge status={r.status} />,
    className: 'whitespace-nowrap',
  },
  {
    key: 'created',
    header: 'Created',
    sortKey: 'createdAt',
    cell: (r) => (
      <span className="text-xs text-ink-muted tabular whitespace-nowrap">
        {formatReservationDateTime(r.createdAt)}
      </span>
    ),
  },
  {
    key: 'activity',
    header: 'Activity',
    cell: (r) => <ReservationActivityCell reservation={r} />,
  },
];

export function StaffReservationsPage() {
  const { user } = useSession();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [dealPickerQuery, setDealPickerQuery] = useState('');
  const [mountNowIso] = useState(() => new Date().toISOString());

  const {
    tab,
    dealIdFilter,
    showReservations,
    urlQuery,
    fromDate,
    toDate,
    sortBy,
    sortDir,
    page,
    pageSize,
    searchInput,
    setSearchInput,
    updateParams,
    returnToDealPicker,
    clearFilters,
    clearSearch,
    handleSortChange,
  } = useStaffReservationsParams();

  const {
    data: dealsData,
    isLoading: dealsLoading,
    isError: dealsError,
    error: dealsErr,
    refetch: refetchDeals,
  } = useDeals({
    owner: user?.role === ROLES.DEAL_MANAGER ? 'mine' : 'all',
  });
  const dealOptions = dealsData?.deals ?? [];

  const filteredDealOptions = useMemo(() => {
    const q = dealPickerQuery.trim().toLowerCase();
    if (!q) return dealOptions;
    return dealOptions.filter(
      (d) =>
        d.title.toLowerCase().includes(q) || getShortDealId(d.id).toLowerCase().includes(q),
    );
  }, [dealOptions, dealPickerQuery]);

  const selectedDeal = dealIdFilter ? dealOptions.find((d) => d.id === dealIdFilter) : undefined;

  const dealDefaultFrom = selectedDeal
    ? selectedDeal.goLiveAt && new Date(selectedDeal.goLiveAt) <= new Date(mountNowIso)
      ? selectedDeal.goLiveAt
      : selectedDeal.createdAt
    : undefined;
  const dealDefaultTo = selectedDeal
    ? selectedDeal.endAt && new Date(selectedDeal.endAt) <= new Date(mountNowIso)
      ? selectedDeal.endAt
      : mountNowIso
    : undefined;

  const resolvedFrom = parseFilterIsoBound(fromDate, 'start') ?? dealDefaultFrom;
  const resolvedTo = parseFilterIsoBound(toDate, 'end') ?? dealDefaultTo;

  const { data, isLoading, isError, error, refetch } = useLiveStaffReservations(
    {
      status: tab !== 'all' ? tab : undefined,
      dealId: dealIdFilter || undefined,
      q: urlQuery || undefined,
      from: resolvedFrom,
      to: resolvedTo,
      sortBy,
      sortDir,
      page,
      limit: pageSize,
    },
    { enabled: showReservations },
  );

  const reservations = data?.reservations ?? [];
  const pagination = data?.pagination;
  const counts = data?.counts;

  const selectedReservation = selectedId
    ? reservations.find((r) => r.id === selectedId) ?? null
    : null;

  const chips: FilterChip[] = useMemo(
    () =>
      STATUS_TABS.map((chip) => ({
        ...chip,
        count: counts ? counts[chip.value as StaffReservationTabValue] : undefined,
      })),
    [counts],
  );

  if (!showReservations) {
    return (
      <DealFilterPicker
        query={dealPickerQuery}
        onQueryChange={setDealPickerQuery}
        deals={filteredDealOptions}
        loading={dealsLoading}
        isError={dealsError}
        error={dealsErr}
        onRetry={() => void refetchDeals()}
        onSelectDeal={(dealId) => updateParams({ dealId, page: 1 })}
        onViewAll={() => updateParams({ scope: 'all', page: 1 })}
      />
    );
  }

  const hasActiveFilters = Boolean(urlQuery || dealIdFilter || fromDate || toDate);
  const total = pagination?.total ?? reservations.length;
  const totalPages = pagination?.totalPages ?? 1;

  const emptyTitle = hasActiveFilters
    ? 'No matching reservations'
    : tab === 'all'
      ? 'No reservations yet'
      : `No ${STATUS_TABS.find((t) => t.value === tab)?.label.toLowerCase()} reservations`;

  const emptyDescription = hasActiveFilters
    ? 'Try adjusting or clearing your search, deal, or date filters.'
    : 'Reservations placed on your deals will appear here.';

  const emptyAction = hasActiveFilters ? (
    <Button type="button" variant="secondary" size="sm" onClick={clearFilters}>
      Clear filters
    </Button>
  ) : undefined;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <button
          type="button"
          onClick={returnToDealPicker}
          className="inline-flex items-center gap-1.5 text-xs text-ink-muted hover:text-navy-700 transition-colors duration-[var(--duration-fast)] w-fit cursor-pointer focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)] rounded"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          All deals
        </button>
        <PageHeader
          title={selectedDeal ? `${selectedDeal.title} — Reservations` : 'All Reservations'}
          description={
            selectedDeal
              ? 'Monitor holds, payments, and completed reservations for this deal.'
              : 'Monitor holds, payments, and completed reservations across all deals.'
          }
        />
      </div>

      <FilterChips
        chips={chips}
        value={tab}
        onChange={(v) => updateParams({ tab: v as StaffReservationTabValue, page: 1 })}
      />

      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <SearchInput
            value={searchInput}
            onChange={setSearchInput}
            onClear={clearSearch}
            placeholder="Search ref, name, or email..."
            ariaLabel="Search reservations by reference, customer name, or email"
            className="flex-1 min-w-[210px] sm:max-w-xs"
          />

          <select
            value={dealIdFilter || 'all'}
            onChange={(e) => {
              const val = e.target.value;
              if (val === 'all') updateParams({ scope: 'all', page: 1 });
              else updateParams({ dealId: val, page: 1 });
            }}
            aria-label="Filter by deal"
            className="h-9 rounded-[var(--radius-md)] border border-border-input bg-raise px-3 text-sm text-navy-900 max-w-[200px] focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)]"
          >
            <option value="all">All deals</option>
            {dealOptions.map((d) => (
              <option key={d.id} value={d.id}>
                {d.title}
              </option>
            ))}
          </select>

          {hasActiveFilters && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={clearFilters}
              className="text-ink-muted hover:text-navy-700"
            >
              Clear filters
            </Button>
          )}
        </div>

        <DateRangePicker
          from={resolvedFrom ?? ''}
          to={resolvedTo ?? ''}
          allowEmpty={!selectedDeal}
          onApply={(f, t) => updateParams({ from: f, to: t, page: 1 })}
        />
      </div>

      {isError && (
        <ErrorState error={error} onRetry={() => void refetch()} className="py-8" />
      )}

      {!isError && (
        <div className="hidden md:block">
          <DataTable
            columns={COLUMNS}
            data={reservations}
            getRowKey={(r) => r.id}
            loading={isLoading}
            skeletonRows={6}
            emptyTitle={emptyTitle}
            emptyDescription={emptyDescription}
            emptyAction={emptyAction}
            onRowClick={(r) => setSelectedId(r.id)}
            sortBy={sortBy}
            sortDir={sortDir}
            onSortChange={(key) => handleSortChange(key as ReservationSortBy)}
          />
        </div>
      )}

      {!isError && (
        <div className="md:hidden flex flex-col gap-3">
          {isLoading ? (
            <StaffReservationMobileSkeleton />
          ) : reservations.length === 0 ? (
            <div className="rounded-[var(--radius-lg)] border border-divider bg-surface px-4">
              <EmptyState title={emptyTitle} description={emptyDescription} action={emptyAction} />
            </div>
          ) : (
            reservations.map((r) => (
              <StaffReservationMobileCard
                key={r.id}
                reservation={r}
                onSelect={() => setSelectedId(r.id)}
              />
            ))
          )}
        </div>
      )}

      {!isLoading && !isError && (
        <PaginationBar
          page={page}
          totalPages={totalPages}
          totalItems={total}
          pageSize={pageSize}
          itemLabel="reservations"
          onPageChange={(nextPage) => updateParams({ page: nextPage })}
        />
      )}

      <StaffReservationDrawer
        reservation={selectedReservation}
        open={selectedReservation !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedId(null);
        }}
      />
    </div>
  );
}
