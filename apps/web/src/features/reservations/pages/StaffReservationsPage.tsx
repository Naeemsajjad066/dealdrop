/**
 * Staff: Reservations — /staff/reservations
 *
 * Server-side search (ref, customer name/email), deal & date-range filters,
 * URL-synced tab/filters/sort/page, live polling for HELD/PAYMENT_PENDING,
 * read-only details drawer, and responsive mobile cards.
 */
import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, ChevronLeft, ChevronRight, Copy, Search, X } from 'lucide-react';
import { PageHeader } from '@/components/ui/page-header';
import { FilterChips, type FilterChip } from '@/components/ui/filter-chips';
import { Input } from '@/components/ui/input';
import { ErrorState } from '@/components/ui/error-state';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { DataTable, type Column } from '@/components/ui/data-table';
import { ReservationStatusBadge } from '@/components/domain/ReservationStatusBadge';
import { DealStatusBadge } from '@/components/domain/DealStatusBadge';
import { cn } from '@/lib/cn';
import { formatMoney } from '@/lib/money';
import { serverNow } from '@/lib/time';
import { useCountdown } from '@/hooks/useCountdown';
import { useSession } from '@/features/auth/session';
import { useDeals } from '@/features/deals/hooks';
import { getShortDealId } from '@/features/deals/staffUtils';
import { DateRangePicker } from '@/features/analytics/components/DateRangePicker';
import { useLiveStaffReservations } from '../hooks';
import { StaffReservationDrawer } from '../components/StaffReservationDrawer';
import { formatReservationDateTime, getReferenceCode } from '../utils';
import type { Reservation } from '../api';
import type { ReservationSortBy, ReservationSortDir } from '../keys';

type TabValue = 'all' | 'HELD' | 'PAYMENT_PENDING' | 'CONFIRMED' | 'CANCELLED' | 'EXPIRED';

const PAGE_SIZE = 20;

const STATUS_TABS: FilterChip[] = [
  { value: 'all',             label: 'All' },
  { value: 'HELD',            label: 'Held' },
  { value: 'PAYMENT_PENDING', label: 'Processing' },
  { value: 'CONFIRMED',       label: 'Confirmed' },
  { value: 'CANCELLED',       label: 'Cancelled' },
  { value: 'EXPIRED',         label: 'Expired' },
];

function isValidTab(v: string | null): v is TabValue {
  return (
    v === 'all' ||
    v === 'HELD' ||
    v === 'PAYMENT_PENDING' ||
    v === 'CONFIRMED' ||
    v === 'CANCELLED' ||
    v === 'EXPIRED'
  );
}

function isValidSortBy(v: string | null): v is ReservationSortBy {
  return v === 'createdAt' || v === 'total';
}

function isValidSortDir(v: string | null): v is ReservationSortDir {
  return v === 'asc' || v === 'desc';
}

function parseFilterFromIso(val: string): string | undefined {
  if (!val) return undefined;
  if (/^\d{4}-\d{2}-\d{2}$/.test(val)) {
    const [y, m, d] = val.split('-').map(Number);
    return new Date(y, m - 1, d, 0, 0, 0, 0).toISOString();
  }
  const parsed = new Date(val);
  return isNaN(parsed.getTime()) ? undefined : parsed.toISOString();
}

function parseFilterToIso(val: string): string | undefined {
  if (!val) return undefined;
  if (/^\d{4}-\d{2}-\d{2}$/.test(val)) {
    const [y, m, d] = val.split('-').map(Number);
    return new Date(y, m - 1, d, 23, 59, 59, 999).toISOString();
  }
  const parsed = new Date(val);
  return isNaN(parsed.getTime()) ? undefined : parsed.toISOString();
}

// ─── Cell subcomponents ───────────────────────────────────────────────────────

function RefCell({ id }: { id: string }) {
  const [copied, setCopied] = useState(false);
  const code = getReferenceCode(id);

  async function handleCopy(e: React.MouseEvent) {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard unavailable
    }
  }

  return (
    <button
      type="button"
      onClick={(e) => void handleCopy(e)}
      className="inline-flex items-center gap-1 px-1.5 py-1 -mx-1.5 rounded font-mono text-xs text-text-muted hover:text-text hover:bg-surface-subtle transition-colors focus-visible:outline-2 focus-visible:outline-accent cursor-pointer"
      aria-label={`Copy reference ${code}`}
      title={`Copy ${code}`}
    >
      <span>{code}</span>
      {copied ? (
        <Check className="h-3 w-3 text-success shrink-0" aria-hidden="true" />
      ) : (
        <Copy className="h-3 w-3 opacity-60 shrink-0" aria-hidden="true" />
      )}
    </button>
  );
}

function HeldCountdownText({ expiresAt }: { expiresAt: string }) {
  const { hours, minutes, seconds, isDone, remainingMs } = useCountdown(expiresAt);
  if (isDone) {
    return <span className="text-xs font-medium text-danger tabular">Expired</span>;
  }
  const hh = hours > 0 ? `${String(hours).padStart(2, '0')}:` : '';
  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');
  const isUrgent = remainingMs < 60_000;

  return (
    <span
      className={cn(
        'text-xs font-medium tabular font-mono whitespace-nowrap',
        isUrgent ? 'text-danger' : 'text-warning',
      )}
      role="timer"
    >
      {hh}{mm}:{ss} left
    </span>
  );
}

function ProcessingElapsedText({ startedAt }: { startedAt: string | null | undefined }) {
  const [nowMs, setNowMs] = useState(() => serverNow());

  useEffect(() => {
    if (!startedAt) return;
    const id = setInterval(() => setNowMs(serverNow()), 1000);
    return () => clearInterval(id);
  }, [startedAt]);

  if (!startedAt) {
    return <span className="text-xs text-text-subtle">—</span>;
  }

  const elapsedSec = Math.max(0, Math.floor((nowMs - new Date(startedAt).getTime()) / 1000));
  const m = Math.floor(elapsedSec / 60);
  const s = elapsedSec % 60;

  return (
    <span className="text-xs text-accent font-medium tabular font-mono whitespace-nowrap">
      {String(m).padStart(2, '0')}:{String(s).padStart(2, '0')} elapsed
    </span>
  );
}

function ActivityCell({ reservation }: { reservation: Reservation }) {
  switch (reservation.status) {
    case 'HELD':
      return <HeldCountdownText expiresAt={reservation.expiresAt} />;
    case 'PAYMENT_PENDING':
      return <ProcessingElapsedText startedAt={reservation.activityAt} />;
    case 'CONFIRMED':
    case 'CANCELLED':
    case 'EXPIRED':
      return reservation.activityAt ? (
        <span className="text-xs text-text-muted tabular whitespace-nowrap">
          {formatReservationDateTime(reservation.activityAt)}
        </span>
      ) : (
        <span className="text-xs text-text-subtle">—</span>
      );
    default:
      return <span className="text-xs text-text-subtle">—</span>;
  }
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export function StaffReservationsPage() {
  const { user } = useSession();
  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [dealPickerQuery, setDealPickerQuery] = useState('');
  const [mountNowIso] = useState(() => new Date().toISOString());

  const rawTab = searchParams.get('tab');
  const tab: TabValue = isValidTab(rawTab) ? rawTab : 'all';

  const dealIdFilter = searchParams.get('dealId') ?? '';
  const scopeAll = searchParams.get('scope') === 'all';
  const showReservations = Boolean(dealIdFilter || scopeAll);

  const urlQuery = searchParams.get('q') ?? '';
  const fromDate = searchParams.get('from') ?? '';
  const toDate = searchParams.get('to') ?? '';

  const rawSortBy = searchParams.get('sortBy');
  const sortBy: ReservationSortBy = isValidSortBy(rawSortBy) ? rawSortBy : 'createdAt';

  const rawSortDir = searchParams.get('sortDir');
  const sortDir: ReservationSortDir = isValidSortDir(rawSortDir) ? rawSortDir : 'desc';

  const rawPage = Number(searchParams.get('page'));
  const page = Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : 1;

  const [searchInput, setSearchInput] = useState(urlQuery);

  useEffect(() => {
    setSearchInput(urlQuery);
  }, [urlQuery]);

  // Debounce search -> URL ?q=
  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === urlQuery) return;

    const timer = setTimeout(() => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (trimmed) next.set('q', trimmed);
          else next.delete('q');
          next.set('page', '1');
          return next;
        },
        { replace: true },
      );
    }, 300);

    return () => clearTimeout(timer);
  }, [searchInput, urlQuery, setSearchParams]);

  function updateParams(updates: {
    tab?: TabValue;
    dealId?: string;
    scope?: 'all' | null;
    q?: string;
    from?: string;
    to?: string;
    sortBy?: ReservationSortBy;
    sortDir?: ReservationSortDir;
    page?: number;
  }) {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (updates.tab !== undefined) next.set('tab', updates.tab);
        if (updates.dealId !== undefined) {
          if (updates.dealId) {
            next.set('dealId', updates.dealId);
            next.delete('scope');
          } else {
            next.delete('dealId');
          }
        }
        if (updates.scope !== undefined) {
          if (updates.scope === 'all') {
            next.set('scope', 'all');
            next.delete('dealId');
          } else {
            next.delete('scope');
          }
        }
        if (updates.q !== undefined) {
          if (updates.q.trim()) next.set('q', updates.q.trim());
          else next.delete('q');
        }
        if (updates.from !== undefined) {
          if (updates.from) next.set('from', updates.from);
          else next.delete('from');
        }
        if (updates.to !== undefined) {
          if (updates.to) next.set('to', updates.to);
          else next.delete('to');
        }
        if (updates.sortBy !== undefined) next.set('sortBy', updates.sortBy);
        if (updates.sortDir !== undefined) next.set('sortDir', updates.sortDir);
        if (updates.page !== undefined) next.set('page', String(updates.page));
        return next;
      },
      { replace: true },
    );
  }

  function returnToDealPicker() {
    setSearchInput('');
    setSearchParams(new URLSearchParams(), { replace: true });
  }

  function clearFilters() {
    setSearchInput('');
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete('q');
        next.delete('dealId');
        next.set('scope', 'all');
        next.delete('from');
        next.delete('to');
        next.set('page', '1');
        return next;
      },
      { replace: true },
    );
  }

  function handleSortChange(nextSortBy: ReservationSortBy) {
    const nextDir: ReservationSortDir =
      sortBy === nextSortBy ? (sortDir === 'asc' ? 'desc' : 'asc') : 'desc';
    updateParams({ sortBy: nextSortBy, sortDir: nextDir, page: 1 });
  }

  const {
    data: dealsData,
    isLoading: dealsLoading,
    isError: dealsError,
    error: dealsErr,
    refetch: refetchDeals,
  } = useDeals({
    owner: user?.role === 'DEAL_MANAGER' ? 'mine' : 'all',
  });
  const dealOptions = dealsData?.deals ?? [];

  const filteredDealOptions = useMemo(() => {
    const q = dealPickerQuery.trim().toLowerCase();
    if (!q) return dealOptions;
    return dealOptions.filter(
      (d) =>
        d.title.toLowerCase().includes(q) ||
        getShortDealId(d.id).toLowerCase().includes(q),
    );
  }, [dealOptions, dealPickerQuery]);

  const selectedDeal = dealIdFilter
    ? dealOptions.find((d) => d.id === dealIdFilter)
    : undefined;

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

  const resolvedFrom = parseFilterFromIso(fromDate) ?? dealDefaultFrom;
  const resolvedTo = parseFilterToIso(toDate) ?? dealDefaultTo;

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
      limit: PAGE_SIZE,
    },
    { enabled: showReservations },
  );

  const reservations = data?.reservations ?? [];
  const pagination = data?.pagination;
  const counts = data?.counts;

  // Keep open drawer synced with live-polled data
  const selectedReservation =
    selectedId ? reservations.find((r) => r.id === selectedId) ?? null : null;

  const chips: FilterChip[] = STATUS_TABS.map((chip) => ({
    ...chip,
    count: counts ? counts[chip.value as TabValue] : undefined,
  }));

  const hasActiveFilters = Boolean(urlQuery || dealIdFilter || fromDate || toDate);
  const total = pagination?.total ?? reservations.length;
  const totalPages = pagination?.totalPages ?? 1;
  const startIdx = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const endIdx = Math.min(total, page * PAGE_SIZE);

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

  const columns: Column<Reservation>[] = [
    {
      key: 'ref',
      header: 'Ref',
      cell: (r) => <RefCell id={r.id} />,
    },
    {
      key: 'customer',
      header: 'Customer',
      cell: (r) => (
        <div className="flex flex-col min-w-0">
          <span className="text-sm font-medium text-text truncate">
            {r.user?.name ?? '—'}
          </span>
          <span className="text-xs text-text-subtle truncate">
            {r.user?.email ?? ''}
          </span>
        </div>
      ),
      className: 'max-w-[190px]',
    },
    {
      key: 'deal',
      header: 'Deal',
      cell: (r) => (
        <Link
          to={`/staff/deals/${r.dealId}`}
          onClick={(e) => e.stopPropagation()}
          className="text-sm font-medium text-accent hover:underline truncate max-w-[170px] block"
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
        <span className="tabular text-sm font-medium">
          {formatMoney(r.unitPrice * r.quantity)}
        </span>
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
        <span className="text-xs text-text-muted tabular whitespace-nowrap">
          {formatReservationDateTime(r.createdAt)}
        </span>
      ),
    },
    {
      key: 'activity',
      header: 'Activity',
      cell: (r) => <ActivityCell reservation={r} />,
    },
  ];

  // ── Default Deal Picker View (until a deal or "All" is chosen) ─────────────
  if (!showReservations) {
    return (
      <div className="flex flex-col gap-5">
        <PageHeader
          title="Reservations"
          description="Select a deal to view its reservations, or view all reservations."
          action={
            <Button
              type="button"
              variant="primary"
              size="md"
              onClick={() => updateParams({ scope: 'all', page: 1 })}
            >
              All reservations
            </Button>
          }
        />

        <div className="relative max-w-xs">
          <Search
            className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-text-subtle pointer-events-none"
            aria-hidden="true"
          />
          <Input
            type="search"
            value={dealPickerQuery}
            onChange={(e) => setDealPickerQuery(e.target.value)}
            placeholder="Filter deals..."
            aria-label="Filter deals by title"
            className="pl-8 pr-8 text-sm"
          />
          {dealPickerQuery && (
            <button
              type="button"
              onClick={() => setDealPickerQuery('')}
              aria-label="Clear deal filter"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1 rounded text-text-subtle hover:text-text"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {dealsLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-24 rounded-lg" />
            ))}
          </div>
        ) : dealsError ? (
          <ErrorState error={dealsErr} onRetry={() => void refetchDeals()} className="py-8" />
        ) : filteredDealOptions.length === 0 ? (
          <div className="rounded-lg border border-border bg-surface px-4">
            <EmptyState
              title={dealPickerQuery ? 'No matching deals' : 'No deals found'}
              description={
                dealPickerQuery
                  ? `No deals matched "${dealPickerQuery}".`
                  : 'Create a deal first, or view all reservations.'
              }
              action={
                dealPickerQuery ? (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => setDealPickerQuery('')}
                  >
                    Clear filter
                  </Button>
                ) : undefined
              }
            />
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredDealOptions.map((d) => {
              const sold = d.confirmedUnits ?? Math.max(0, d.initialStock - d.availableStock);
              const held = d.heldUnits ?? 0;
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => updateParams({ dealId: d.id, page: 1 })}
                  className="group text-left rounded-lg border border-border bg-surface p-3.5 flex items-center gap-3 hover:border-border-strong hover:bg-surface-subtle/40 transition-colors focus-visible:outline-2 focus-visible:outline-accent cursor-pointer"
                >
                  {d.imageUrl ? (
                    <img
                      src={d.imageUrl}
                      alt=""
                      aria-hidden="true"
                      className="w-12 h-12 rounded-md border border-border object-cover shrink-0 bg-surface-subtle"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-md border border-border bg-surface-subtle shrink-0" />
                  )}
                  <div className="flex-1 min-w-0 flex flex-col gap-1">
                    <div className="flex items-center justify-between gap-2">
                      <DealStatusBadge status={d.status} />
                      <span className="text-[11px] font-mono text-text-subtle">
                        #{getShortDealId(d.id)}
                      </span>
                    </div>
                    <p className="text-sm font-medium text-text truncate group-hover:text-accent transition-colors">
                      {d.title}
                    </p>
                    <p className="text-xs text-text-muted tabular">
                      {sold} sold{held > 0 ? ` · ${held} held` : ''} · {d.availableStock} left
                    </p>
                  </div>
                  <ArrowRight
                    className="h-4 w-4 text-text-subtle group-hover:text-text group-hover:translate-x-0.5 transition-all shrink-0"
                    aria-hidden="true"
                  />
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <button
          type="button"
          onClick={returnToDealPicker}
          className="inline-flex items-center gap-1.5 text-xs text-text-muted hover:text-text transition-colors w-fit cursor-pointer focus-visible:outline-2 focus-visible:outline-accent rounded"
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

      {/* Status tabs */}
      <FilterChips
        chips={chips}
        value={tab}
        onChange={(v) => updateParams({ tab: v as TabValue, page: 1 })}
      />

      {/* Search, deal filter, date range & clear */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[210px] sm:max-w-xs">
            <Search
              className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-text-subtle pointer-events-none"
              aria-hidden="true"
            />
            <Input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search ref, name, or email..."
              aria-label="Search reservations by reference, customer name, or email"
              className="pl-8 pr-8 text-sm"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput('');
                  updateParams({ q: '', page: 1 });
                }}
                aria-label="Clear search"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1 rounded text-text-subtle hover:text-text focus-visible:outline-2 focus-visible:outline-accent"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <select
            value={dealIdFilter || 'all'}
            onChange={(e) => {
              const val = e.target.value;
              if (val === 'all') {
                updateParams({ scope: 'all', page: 1 });
              } else {
                updateParams({ dealId: val, page: 1 });
              }
            }}
            aria-label="Filter by deal"
            className="h-9 rounded-md border border-border bg-surface px-3 text-sm text-text max-w-[200px] focus-visible:outline-2 focus-visible:outline-accent"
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
              className="text-text-muted hover:text-text"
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

      {/* Error */}
      {isError && (
        <ErrorState error={error} onRetry={() => void refetch()} className="py-8" />
      )}

      {/* Desktop & tablet table (md+) */}
      {!isError && (
        <div className="hidden md:block">
          <DataTable
            columns={columns}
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

      {/* Mobile compact cards (<md) */}
      {!isError && (
        <div className="md:hidden flex flex-col gap-3">
          {isLoading ? (
            Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="rounded-lg border border-border bg-surface p-4 flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <Skeleton className="h-5 w-20" />
                  <Skeleton className="h-4 w-16" />
                </div>
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-3 w-1/2" />
              </div>
            ))
          ) : reservations.length === 0 ? (
            <div className="rounded-lg border border-border bg-surface px-4">
              <EmptyState title={emptyTitle} description={emptyDescription} action={emptyAction} />
            </div>
          ) : (
            reservations.map((r) => (
              <article
                key={r.id}
                tabIndex={0}
                onClick={() => setSelectedId(r.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedId(r.id);
                  }
                }}
                className="rounded-lg border border-border bg-surface p-3.5 flex flex-col gap-2.5 cursor-pointer hover:border-border-strong focus-visible:outline-2 focus-visible:outline-accent transition-colors"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <ReservationStatusBadge status={r.status} />
                    <RefCell id={r.id} />
                  </div>
                  <span className="text-sm font-semibold text-text tabular">
                    {formatMoney(r.unitPrice * r.quantity)}
                  </span>
                </div>

                <div className="flex items-baseline justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-text truncate">
                      {r.user?.name ?? '—'}
                    </p>
                    <p className="text-xs text-text-subtle truncate">
                      {r.user?.email ?? ''}
                    </p>
                  </div>
                  <span className="text-xs text-text-muted tabular shrink-0">
                    Qty: {r.quantity}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-border/70 text-xs">
                  <Link
                    to={`/staff/deals/${r.dealId}`}
                    onClick={(e) => e.stopPropagation()}
                    className="font-medium text-accent hover:underline truncate max-w-[160px]"
                  >
                    {r.deal?.title ?? `${r.dealId.slice(0, 8)}…`}
                  </Link>
                  <ActivityCell reservation={r} />
                </div>
              </article>
            ))
          )}
        </div>
      )}

      {/* Server-side pagination */}
      {!isLoading && !isError && total > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          <p className="text-xs text-text-muted tabular">
            Showing {startIdx}–{endIdx} of {total} reservations
          </p>

          {totalPages > 1 && (
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={page <= 1}
                onClick={() => updateParams({ page: page - 1 })}
                className="gap-1"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Previous
              </Button>
              <span className="text-xs text-text-muted tabular px-1">
                Page {page} of {totalPages}
              </span>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => updateParams({ page: page + 1 })}
                className="gap-1"
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          )}
        </div>
      )}

      {/* Read-only details drawer */}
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
