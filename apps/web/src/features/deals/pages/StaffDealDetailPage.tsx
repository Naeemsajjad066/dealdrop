/**
 * Staff: Deal Detail — /staff/deals/:id
 *
 * Calm, data-focused dashboard with header, lifecycle stepper, 4 server-calculated
 * metric cards, URL-synced tabs (Overview, Reservations, Ledger, Analytics),
 * 40/60 Overview, and recent 5 reservations.
 */
import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { Check, ChevronRight, Copy, ExternalLink } from 'lucide-react';
import { cn } from '@/lib/cn';
import { isUuid } from '@/lib/uuid';
import { formatMoney, discountPercent } from '@/lib/money';
import { isApiError } from '@/api/http';
import { useSession } from '@/features/auth/session';
import { buttonVariants } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { ErrorState } from '@/components/ui/error-state';
import { EmptyState } from '@/components/ui/empty-state';
import { DataTable, type Column } from '@/components/ui/data-table';
import { DealStatusBadge } from '@/components/domain/DealStatusBadge';
import { LifecycleStepper } from '@/components/domain/LifecycleStepper';
import { ReservationStatusBadge } from '@/components/domain/ReservationStatusBadge';
import { DealHero } from '../components/customer/DealHero';
import { DealDetailMetrics } from '../components/staff/DealDetailMetrics';
import { DealActionsMenu } from '../components/staff/DealActionsMenu';
import { useDeal } from '../hooks';
import { getShortDealId } from '../staffUtils';
import { useMyReservations } from '@/features/reservations/hooks';
import { formatReservationDateTime } from '@/features/reservations/utils';
import { useLedger, useReconciliation, useLedgerRefresh } from '@/features/ledger/hooks';
import { ReconciliationCard } from '@/features/ledger/components/ReconciliationCard';
import { LedgerTable } from '@/features/ledger/components/LedgerTable';
import { RefreshControls } from '@/features/ledger/components/RefreshControls';
import { useAnalytics } from '@/features/analytics/hooks';
import { DateRangePicker } from '@/features/analytics/components/DateRangePicker';
import { AnalyticsGrid } from '@/features/analytics/components/AnalyticsGrid';
import type { Deal } from '../api';
import type { Reservation } from '@/features/reservations/api';

type DetailTab = 'overview' | 'reservations' | 'ledger' | 'analytics';

function isValidTab(v: string | null): v is DetailTab {
  return v === 'overview' || v === 'reservations' || v === 'ledger' || v === 'analytics';
}

export function StaffDealDetailPage() {
  const { id = '' } = useParams<{ id: string }>();
  if (!isUuid(id)) return <NotFoundView />;
  return <DealDetailContent id={id} />;
}

// ─── Main content ─────────────────────────────────────────────────────────────

function DealDetailContent({ id }: { id: string }) {
  const { user } = useSession();
  const { data, isLoading, isError, error, refetch } = useDeal(id, { enablePolling: true });
  const deal = data?.deal;

  if (isLoading) return <DetailSkeleton />;

  if (isError) {
    if (isApiError(error) && error.status === 404) return <NotFoundView />;
    if (isApiError(error) && error.status === 403) return <ForbiddenView />;
    return <ErrorState error={error} onRetry={() => void refetch()} className="py-16" />;
  }

  if (!deal) return <NotFoundView />;

  return <DealDetailView id={id} deal={deal} user={user ?? null} />;
}

// ─── Resolved view ────────────────────────────────────────────────────────────

function DealDetailView({
  id,
  deal,
  user,
}: {
  id: string;
  deal: Deal;
  user: ReturnType<typeof useSession>['user'];
}) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [idCopied, setIdCopied] = useState(false);

  const isOwner = user
    ? user.role === 'ADMIN' || deal.ownerId === user.id
    : false;

  const rawTab = searchParams.get('tab');
  const requestedTab: DetailTab = isValidTab(rawTab) ? rawTab : 'overview';
  const activeTab: DetailTab = !isOwner && requestedTab !== 'overview' ? 'overview' : requestedTab;

  function setTab(nextTab: DetailTab) {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (nextTab === 'overview') next.delete('tab');
        else next.set('tab', nextTab);
        return next;
      },
      { replace: true },
    );
  }

  const { data: resData, isLoading: resLoading, isError: resError, error: resErr, refetch: refetchRes } =
    useMyReservations({ dealId: id }, { enabled: isOwner });
  const reservations = resData?.reservations ?? [];

  const shortId = getShortDealId(deal.id);

  async function handleCopyDealId() {
    try {
      await navigator.clipboard.writeText(deal.id);
      setIdCopied(true);
      setTimeout(() => setIdCopied(false), 1500);
    } catch {
      // Clipboard unavailable
    }
  }

  const totalReservationsCount =
    deal.metrics?.outcomes.totalReservations ?? reservations.length;

  const tabs: { value: DetailTab; label: string; count?: number; ownerOnly?: boolean }[] = [
    { value: 'overview', label: 'Overview' },
    { value: 'reservations', label: 'Reservations', count: totalReservationsCount, ownerOnly: true },
    { value: 'ledger', label: 'Ledger', ownerOnly: true },
    { value: 'analytics', label: 'Analytics', ownerOnly: true },
  ];
  const visibleTabs = tabs.filter((t) => !t.ownerOnly || isOwner);

  return (
    <div className="max-w-[1200px] mx-auto w-full flex flex-col gap-6">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-1.5 text-xs text-text-muted min-w-0" aria-label="Breadcrumb">
        <Link to="/staff/deals" className="hover:text-text transition-colors shrink-0">
          Deals
        </Link>
        <ChevronRight className="h-3.5 w-3.5 text-text-subtle shrink-0" aria-hidden="true" />
        <span className="text-text font-medium truncate">{deal.title}</span>
      </nav>

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="flex flex-col gap-2 min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-[28px] leading-[1.2] font-semibold text-text tracking-[-0.02em]">
              {deal.title}
            </h1>
            <DealStatusBadge status={deal.status} />
            <button
              type="button"
              onClick={() => void handleCopyDealId()}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-border bg-surface text-xs font-mono text-text-muted hover:text-text hover:border-border-strong transition-colors motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-accent cursor-pointer"
              aria-label={`Copy deal ID ${shortId}`}
              title="Copy full deal ID"
            >
              <span>#{shortId}</span>
              {idCopied ? (
                <>
                  <Check className="h-3 w-3 text-success" aria-hidden="true" />
                  <span className="font-sans text-[11px] text-success font-medium">Copied</span>
                </>
              ) : (
                <Copy className="h-3 w-3 opacity-60" aria-hidden="true" />
              )}
            </button>
          </div>

          <LifecycleStepper
            current={deal.status}
            timestamps={{
              DRAFT: deal.createdAt,
              SCHEDULED: deal.goLiveAt,
              LIVE: deal.goLiveAt,
              SOLD_OUT: deal.goLiveAt,
              ENDED: deal.endAt,
            }}
            className="mt-1"
          />
        </div>

        {/* Action buttons */}
        {user && isOwner && (
          <div className="shrink-0 flex items-center gap-2">
            {deal.status === 'DRAFT' && (
              <Link
                to={`/staff/deals/${deal.id}/edit`}
                className={buttonVariants({ variant: 'secondary', size: 'sm' })}
              >
                Edit
              </Link>
            )}
            <DealActionsMenu deal={deal} user={user} compact={false} hideView={true} />
          </div>
        )}
      </div>

      {/* Four equal metric cards (owner/admin only) */}
      {isOwner && deal.metrics && (
        <DealDetailMetrics deal={deal} metrics={deal.metrics} />
      )}

      {/* Navigation tabs */}
      <div className="border-b border-border flex items-center gap-1 overflow-x-auto" role="tablist" aria-label="Deal sections">
        {visibleTabs.map((t) => {
          const active = activeTab === t.value;
          return (
            <button
              key={t.value}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(t.value)}
              className={cn(
                'inline-flex items-center gap-2 px-3.5 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors motion-reduce:transition-none whitespace-nowrap cursor-pointer',
                'focus-visible:outline-2 focus-visible:outline-accent focus-visible:-outline-offset-2 rounded-t',
                active
                  ? 'border-ink text-text'
                  : 'border-transparent text-text-muted hover:text-text',
              )}
            >
              <span>{t.label}</span>
              {t.count !== undefined && (
                <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded bg-surface-subtle text-[11px] font-medium text-text-muted tabular">
                  {t.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Tab Panels */}
      {activeTab === 'overview' && (
        <OverviewTab
          deal={deal}
          isOwner={isOwner}
          reservations={reservations}
          resLoading={resLoading}
          resError={resError}
          resErr={resErr}
          onRetryRes={() => void refetchRes()}
          totalReservationsCount={totalReservationsCount}
        />
      )}

      {activeTab === 'reservations' && isOwner && (
        <ReservationsTab
          dealId={deal.id}
          reservations={reservations}
          loading={resLoading}
          isError={resError}
          error={resErr}
          onRetry={() => void refetchRes()}
          totalCount={totalReservationsCount}
        />
      )}

      {activeTab === 'ledger' && isOwner && <InlineLedgerTab dealId={deal.id} />}

      {activeTab === 'analytics' && isOwner && <InlineAnalyticsTab deal={deal} />}
    </div>
  );
}

// ─── Overview Tab (40/60 + Recent 5 reservations) ──────────────────────────────

function OverviewTab({
  deal,
  isOwner,
  reservations,
  resLoading,
  resError,
  resErr,
  onRetryRes,
  totalReservationsCount,
}: {
  deal: Deal;
  isOwner: boolean;
  reservations: Reservation[];
  resLoading: boolean;
  resError: boolean;
  resErr: unknown;
  onRetryRes: () => void;
  totalReservationsCount: number;
}) {
  const hasDiscount = deal.originalPrice > deal.dealPrice;
  const pct = hasDiscount ? discountPercent(deal.originalPrice, deal.dealPrice) : 0;

  return (
    <div className="flex flex-col gap-6">
      {/* 40 / 60 Overview Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left (40% -> 5 cols): 4:3 image + Description */}
        <div className="lg:col-span-5 flex flex-col gap-4">
          <DealHero
            src={deal.imageUrl}
            alt={deal.title}
            className="rounded-xl border border-border w-full aspect-[4/3]"
            imgClassName="object-center"
          />

          <div className="rounded-xl border border-border bg-surface p-5 flex flex-col gap-2">
            <h2 className="text-base font-semibold text-text">Description</h2>
            <p className="text-sm text-text-muted leading-relaxed whitespace-pre-line">
              {deal.description || 'No description provided.'}
            </p>
          </div>
        </div>

        {/* Right (60% -> 7 cols): Grouped properties */}
        <div className="lg:col-span-7 rounded-xl border border-border bg-surface p-5 flex flex-col gap-5">
          {/* Pricing */}
          <PropertyGroup title="Pricing">
            <div className="flex items-baseline justify-between gap-4 py-2">
              <span className="text-[13px] text-text-muted">Deal price</span>
              <div className="flex items-baseline flex-wrap justify-end gap-2 tabular">
                <span className="text-xl font-semibold text-text">
                  {formatMoney(deal.dealPrice)}
                </span>
                {hasDiscount && (
                  <span className="text-xs text-text-subtle line-through">
                    {formatMoney(deal.originalPrice)}
                  </span>
                )}
                {pct > 0 && (
                  <span className="inline-flex items-center px-2 py-0.5 rounded bg-success-subtle text-success text-xs font-semibold">
                    -{pct}%
                  </span>
                )}
              </div>
            </div>
          </PropertyGroup>

          {/* Stock and rules */}
          <PropertyGroup title="Stock and rules">
            <PropertyRow label="Available stock" value={deal.availableStock.toLocaleString()} tabular />
            <PropertyRow label="Total stock (incl. adjustments)" value={deal.initialStock.toLocaleString()} tabular />
            <PropertyRow
              label="Per-customer limit"
              value={`${deal.perCustomerLimit} ${deal.perCustomerLimit === 1 ? 'unit' : 'units'}`}
              tabular
            />
            <PropertyRow
              label="Hold duration"
              value={`${Math.round(deal.holdSeconds / 60)} min`}
              tabular
            />
          </PropertyGroup>

          {/* Schedule */}
          <PropertyGroup title="Schedule">
            <PropertyRow
              label="Go-live"
              value={deal.goLiveAt ? formatReservationDateTime(deal.goLiveAt) : 'Not scheduled'}
              tabular
            />
            <PropertyRow
              label="Ends"
              value={deal.endAt ? formatReservationDateTime(deal.endAt) : 'Not scheduled'}
              tabular
            />
          </PropertyGroup>

          {/* Ownership */}
          <PropertyGroup title="Ownership" last>
            <PropertyRow
              label="Owner"
              value={deal.owner?.name ?? `${deal.ownerId.slice(0, 8)}…`}
            />
            <PropertyRow
              label="Created"
              value={formatReservationDateTime(deal.createdAt)}
              tabular
            />
          </PropertyGroup>
        </div>
      </div>

      {/* Recent 5 reservations (owner/admin only) */}
      {isOwner && (
        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-text">Recent reservations</h2>
            {totalReservationsCount > 0 && (
              <Link
                to={`/staff/reservations?dealId=${deal.id}`}
                className="text-xs font-medium text-accent hover:underline underline-offset-2 inline-flex items-center gap-1"
              >
                View all {totalReservationsCount} reservations
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </Link>
            )}
          </div>

          {resError ? (
            <ErrorState error={resErr} onRetry={onRetryRes} className="py-6" />
          ) : (
            <RecentReservationsList
              reservations={reservations.slice(0, 5)}
              loading={resLoading}
            />
          )}
        </section>
      )}
    </div>
  );
}

function PropertyGroup({
  title,
  last = false,
  children,
}: {
  title: string;
  last?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className={cn(!last && 'pb-4 border-b border-border')}>
      <h3 className="text-xs font-medium uppercase tracking-wider text-text-subtle mb-2">
        {title}
      </h3>
      <div className="divide-y divide-border/60">{children}</div>
    </div>
  );
}

function PropertyRow({
  label,
  value,
  tabular = false,
}: {
  label: string;
  value: string;
  tabular?: boolean;
}) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2">
      <span className="text-[13px] text-text-muted shrink-0">{label}</span>
      <span className={cn('text-sm font-medium text-text text-right', tabular && 'tabular')}>
        {value}
      </span>
    </div>
  );
}

// ─── Recent Reservations Table + Mobile Cards ─────────────────────────────────

function RefCopyButton({ id }: { id: string }) {
  const [copied, setCopied] = useState(false);
  const code = getShortDealId(id);

  async function handleCopy() {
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
      onClick={() => void handleCopy()}
      className="inline-flex items-center gap-1 px-1.5 py-1 -mx-1.5 rounded font-mono text-xs text-text-muted hover:text-text hover:bg-surface-subtle transition-colors motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-accent cursor-pointer"
      aria-label={`Copy reference ${code}`}
    >
      <span>{code}</span>
      {copied ? (
        <>
          <Check className="h-3 w-3 text-success shrink-0" aria-hidden="true" />
          <span className="font-sans text-[11px] text-success font-medium">Copied</span>
        </>
      ) : (
        <Copy className="h-3 w-3 opacity-60 shrink-0" aria-hidden="true" />
      )}
    </button>
  );
}

const RES_COLUMNS: Column<Reservation>[] = [
  {
    key: 'id',
    header: 'Ref',
    cell: (r) => <RefCopyButton id={r.id} />,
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

function RecentReservationsList({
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

      {/* Compact mobile cards (<768px) */}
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
          reservations.map((r) => (
            <article
              key={r.id}
              className="rounded-xl border border-border bg-surface p-4 flex flex-col gap-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ReservationStatusBadge status={r.status} />
                  <RefCopyButton id={r.id} />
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
          ))
        )}
      </div>
    </>
  );
}

// ─── Secondary Tabs (Reservations, Ledger, Analytics) ─────────────────────────

function ReservationsTab({
  dealId,
  reservations,
  loading,
  isError,
  error,
  onRetry,
  totalCount,
}: {
  dealId: string;
  reservations: Reservation[];
  loading: boolean;
  isError: boolean;
  error: unknown;
  onRetry: () => void;
  totalCount: number;
}) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-text">
          Reservations ({totalCount})
        </h2>
        <Link
          to={`/staff/reservations?dealId=${dealId}`}
          className={buttonVariants({ variant: 'secondary', size: 'sm' })}
        >
          Open in Reservations
        </Link>
      </div>

      {isError ? (
        <ErrorState error={error} onRetry={onRetry} className="py-8" />
      ) : (
        <RecentReservationsList reservations={reservations} loading={loading} />
      )}
    </div>
  );
}

function InlineLedgerTab({ dealId }: { dealId: string }) {
  const refresh = useLedgerRefresh(dealId);
  const { data: ledgerData, isLoading: ledgerLoading, isError: ledgerError, error: ledgerErr, refetch: refetchLedger } =
    useLedger(dealId);
  const { data: reconData, isLoading: reconLoading, isError: reconError, error: reconErr, refetch: refetchRecon } =
    useReconciliation(dealId);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-text">Stock ledger</h2>
        <Link
          to={`/staff/deals/${dealId}/ledger`}
          className="text-xs font-medium text-accent hover:underline inline-flex items-center gap-1"
        >
          Full ledger view
          <ExternalLink className="h-3 w-3" aria-hidden="true" />
        </Link>
      </div>

      {reconError ? (
        <ErrorState error={reconErr} onRetry={() => void refetchRecon()} className="py-6" />
      ) : (
        <ReconciliationCard report={reconData?.report} loading={reconLoading} />
      )}

      <RefreshControls onRefresh={refresh} loading={ledgerLoading || reconLoading} />

      {ledgerError ? (
        <ErrorState error={ledgerErr} onRetry={() => void refetchLedger()} className="py-6" />
      ) : (
        <LedgerTable entries={ledgerData?.ledger ?? []} loading={ledgerLoading} />
      )}
    </div>
  );
}

function InlineAnalyticsTab({ deal }: { deal: Deal }) {
  // Stable default date range - show all-time data
  // From: deal creation time
  // To: deal end time (if ended) or current time (if still active)
  const [dateRange] = useState(() => {
    const from = deal.createdAt;
    const to = deal.status === 'ENDED' && deal.endAt 
      ? deal.endAt 
      : new Date().toISOString();
    
    return { from, to };
  });

  const [from, setFrom] = useState<string | undefined>(undefined);
  const [to, setTo] = useState<string | undefined>(undefined);

  const resolvedFrom = from ?? dateRange.from;
  const resolvedTo = to ?? dateRange.to;

  const { data, isLoading, isError, error, refetch } = useAnalytics(
    deal.id,
    resolvedFrom,
    resolvedTo,
  );

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-text">Analytics</h2>
        <Link
          to={`/staff/deals/${deal.id}/analytics`}
          className="text-xs font-medium text-accent hover:underline inline-flex items-center gap-1"
        >
          Full analytics view
          <ExternalLink className="h-3 w-3" aria-hidden="true" />
        </Link>
      </div>

      <DateRangePicker
        from={resolvedFrom}
        to={resolvedTo}
        onApply={(f, t) => {
          setFrom(f);
          setTo(t);
        }}
      />

      {isError ? (
        <ErrorState error={error} onRetry={() => void refetch()} className="py-6" />
      ) : !isLoading && data?.analytics?.totalReservations === 0 ? (
        <EmptyState
          title="No reservations in this period."
          description="Try a wider date range to see activity."
        />
      ) : (
        <AnalyticsGrid data={data?.analytics} loading={isLoading} />
      )}
    </div>
  );
}

// ─── Skeleton & Error Views ───────────────────────────────────────────────────

function DetailSkeleton() {
  return (
    <div className="max-w-[1200px] mx-auto w-full flex flex-col gap-6">
      <Skeleton className="h-4 w-44" />
      <div className="flex flex-col gap-3">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-6 w-96" />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-28 rounded-xl" />
        ))}
      </div>
      <Skeleton className="h-10 w-80" />
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 flex flex-col gap-4">
          <Skeleton className="w-full aspect-[4/3] rounded-xl" />
          <Skeleton className="h-24 rounded-xl" />
        </div>
        <Skeleton className="lg:col-span-7 h-96 rounded-xl" />
      </div>
    </div>
  );
}

function NotFoundView() {
  return (
    <div className="max-w-[1200px] mx-auto py-16 flex flex-col items-start gap-3">
      <p className="text-xs font-medium text-text-muted uppercase tracking-wide">404</p>
      <h1 className="text-xl font-semibold text-text">Deal not found</h1>
      <Link to="/staff/deals" className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
        Back to deals
      </Link>
    </div>
  );
}

function ForbiddenView() {
  return (
    <div className="max-w-[1200px] mx-auto py-16 flex flex-col items-start gap-3">
      <p className="text-xs font-medium text-text-muted uppercase tracking-wide">403</p>
      <h1 className="text-xl font-semibold text-text">Access denied</h1>
      <p className="text-sm text-text-muted">You do not have permission to view this deal.</p>
      <Link to="/staff/deals" className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
        Back to deals
      </Link>
    </div>
  );
}
