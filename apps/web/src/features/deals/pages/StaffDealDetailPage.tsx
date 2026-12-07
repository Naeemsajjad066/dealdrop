/**
 * Staff: Deal Detail — /staff/deals/:id
 * requirements.md 7.9 · modules.md 9.3 step 6
 *
 * Header with valid actions, LifecycleStepper, key-value properties,
 * stock stats, recent reservations, and ledger link.
 */
import { useParams, Link } from 'react-router-dom';
import { PageHeader } from '@/components/ui/page-header';
import { KeyValueList } from '@/components/ui/key-value-list';
import { Skeleton } from '@/components/ui/skeleton';
import { ErrorState } from '@/components/ui/error-state';
import { buttonVariants } from '@/components/ui/button';
import { DealStatusBadge } from '@/components/domain/DealStatusBadge';
import { LifecycleStepper } from '@/components/domain/LifecycleStepper';
import { Money } from '@/components/domain/Money';
import { StockBar } from '@/components/domain/StockBar';
import { ReservationStatusBadge } from '@/components/domain/ReservationStatusBadge';
import { DataTable, type Column } from '@/components/ui/data-table';
import { DealActionsMenu } from '../components/staff/DealActionsMenu';
import { useDeal } from '../hooks';
import { useMyReservations } from '@/features/reservations/hooks';
import { useSession } from '@/features/auth/session';
import { isUuid } from '@/lib/uuid';
import { formatMoney, discountPercent } from '@/lib/money';
import { getDealActions } from '@/lib/status';
import type { Deal } from '../api';
import type { components } from '@/api/schema';

type Reservation = components['schemas']['Reservation'];

export function StaffDealDetailPage() {
  const { id = '' } = useParams<{ id: string }>();
  if (!isUuid(id)) return <NotFoundView />;
  return <DealDetailContent id={id} />;
}

// ─── Main content ─────────────────────────────────────────────────────────────

function DealDetailContent({ id }: { id: string }) {
  const { user } = useSession();
  const { data, isLoading, isError, error, refetch } = useDeal(id);
  const deal = data?.deal;

  if (isLoading) return <DetailSkeleton />;
  if (isError)   return <ErrorState error={error} onRetry={() => void refetch()} className="py-16" />;
  if (!deal)     return <NotFoundView />;

  return <DealDetailView id={id} deal={deal} user={user ?? null} />;
}

// ─── Resolved view — deal is guaranteed non-null here ─────────────────────────

function DealDetailView({
  id,
  deal,
  user,
}: {
  id: string;
  deal: NonNullable<ReturnType<typeof useDeal>['data']>['deal'];
  user: ReturnType<typeof useSession>['user'];
}) {
  // Ownership check — computed once deal is resolved.
  // Brief: manager sees reservations and ledger on own deals only.
  const isOwner = user
    ? user.role === 'ADMIN' || deal.ownerId === user.id
    : false;

  const { data: resData, isLoading: resLoading } = useMyReservations(
    { dealId: id },
    { enabled: isOwner },
  );
  const reservations = resData?.reservations ?? [];

  const actions = user
    ? getDealActions({ status: deal.status, ownerId: deal.ownerId }, { id: user.id, role: user.role })
    : new Set<string>();

  const pct = discountPercent(deal.originalPrice, deal.dealPrice);

  return (
    <div className="flex flex-col gap-6">
      {/* Breadcrumb */}
      <nav className="text-sm text-text-muted" aria-label="Breadcrumb">
        <Link to="/staff/deals" className="hover:text-text transition-colors">Deals</Link>
        <span className="mx-2 text-text-subtle">/</span>
        <span className="text-text">{deal.title}</span>
      </nav>

      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex flex-col gap-1 min-w-0">
          <div className="flex items-center gap-3">
            <h1 className="text-xl font-semibold text-text truncate">{deal.title}</h1>
            <DealStatusBadge status={deal.status} />
          </div>
          <LifecycleStepper current={deal.status} className="mt-2" />
        </div>

        {/* Actions */}
        {user && actions.size > 1 && (
          <div className="shrink-0 flex items-center gap-2">
            {actions.has('edit') && (
              <Link
                to={`/staff/deals/${deal.id}/edit`}
                className={buttonVariants({ variant: 'secondary', size: 'sm' })}
              >
                Edit
              </Link>
            )}
            <DealActionsMenu deal={deal} user={user} compact={false} />
          </div>
        )}
      </div>

      {/* Two-column layout */}
      <div className="flex flex-col lg:flex-row gap-6">
        {/* Left: image + description */}
        <div className="flex-[6] min-w-0 flex flex-col gap-4">
          {deal.imageUrl && (
            <img
              src={deal.imageUrl}
              alt={deal.title}
              className="w-full max-w-sm aspect-[4/3] rounded-lg border border-border object-cover bg-surface-subtle"
              onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
            />
          )}
          {deal.description && (
            <p className="text-sm text-text-muted leading-7 max-w-[68ch]">{deal.description}</p>
          )}

          {/* Stock bar for live deals */}
          {(deal.status === 'LIVE' || deal.status === 'SOLD_OUT') && (
            <StockBar available={deal.availableStock} initial={deal.initialStock} />
          )}
        </div>

        {/* Right: properties */}
        <div className="flex-[4] flex flex-col gap-5">
          <div className="rounded-xl border border-border bg-surface p-5">
            <KeyValueList
              items={[
                {
                  label: 'Price',
                  value: (
                    <Money amount={deal.dealPrice} originalAmount={deal.originalPrice} size="sm" />
                  ),
                },
                ...(pct > 0 ? [{ label: 'Discount', value: `-${pct}%` }] : []),
                { label: 'Available stock', value: <span className="tabular">{deal.availableStock}</span> },
                { label: 'Initial stock',   value: <span className="tabular">{deal.initialStock}</span> },
                { label: 'Per-customer limit', value: <span className="tabular">{deal.perCustomerLimit}</span> },
                { label: 'Hold duration',  value: `${Math.round(deal.holdSeconds / 60)} min` },
                { label: 'Owner', value: deal.owner?.name ?? deal.ownerId.slice(0, 8) + '…' },
                ...(deal.goLiveAt ? [{ label: 'Go-live', value: new Date(deal.goLiveAt).toLocaleString() }] : []),
                ...(deal.endAt    ? [{ label: 'Ends',    value: new Date(deal.endAt).toLocaleString() }]    : []),
                { label: 'Created', value: new Date(deal.createdAt).toLocaleDateString() },
              ]}
            />
          </div>

          {/* Ledger and analytics links — only for owner or admin */}
          {actions.has('viewLedger') && (
            <div className="flex flex-col gap-2">
              <Link
                to={`/staff/deals/${deal.id}/ledger`}
                className={buttonVariants({ variant: 'secondary', size: 'sm' })}
              >
                View ledger
              </Link>
              <Link
                to={`/staff/deals/${deal.id}/analytics`}
                className={buttonVariants({ variant: 'secondary', size: 'sm' })}
              >
                View analytics
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* Recent reservations — only for deal owner or admin */}
      {isOwner && (
        <section className="flex flex-col gap-3">
          <h2 className="text-sm font-semibold text-text">Recent reservations</h2>
          <RecentReservationsTable reservations={reservations} loading={resLoading} dealId={deal.id} />
        </section>
      )}
    </div>
  );
}

// ─── Recent reservations table ────────────────────────────────────────────────

const RES_COLUMNS: Column<Reservation>[] = [
  {
    key: 'id',
    header: 'Ref',
    cell: (r) => <span className="font-mono text-xs text-text-muted">{r.id.slice(0, 8)}…</span>,
  },
  {
    key: 'customer',
    header: 'Customer',
    cell: (r) => (
      <div className="flex flex-col">
        <span className="text-sm text-text">{r.user?.name ?? '—'}</span>
        <span className="text-xs text-text-subtle">{r.user?.email ?? ''}</span>
      </div>
    ),
  },
  {
    key: 'quantity',
    header: 'Qty',
    cell: (r) => <span className="tabular text-sm">{r.quantity}</span>,
  },
  {
    key: 'total',
    header: 'Total',
    cell: (r) => <span className="tabular text-sm">{formatMoney(r.unitPrice * r.quantity)}</span>,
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
      <span className="text-xs text-text-muted tabular">
        {new Date(r.createdAt).toLocaleString()}
      </span>
    ),
  },
];

function RecentReservationsTable({
  reservations,
  loading,
  dealId,
}: {
  reservations: Reservation[];
  loading: boolean;
  dealId: string;
}) {
  return (
    <div className="flex flex-col gap-2">
      <DataTable
        columns={RES_COLUMNS}
        data={reservations.slice(0, 10)}
        getRowKey={(r) => r.id}
        loading={loading}
        emptyTitle="No reservations yet."
        skeletonRows={4}
      />
      {reservations.length > 10 && (
        <Link
          to={`/staff/reservations?dealId=${dealId}`}
          className="text-xs text-accent hover:underline underline-offset-2 self-start"
        >
          View all {reservations.length} reservations
        </Link>
      )}
    </div>
  );
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function DetailSkeleton() {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-6 w-56" />
        <Skeleton className="h-4 w-72" />
      </div>
      <div className="flex gap-6">
        <Skeleton className="flex-[6] aspect-[4/3] rounded-lg max-w-sm" />
        <div className="flex-[4] flex flex-col gap-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="flex justify-between">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-4 w-20" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function NotFoundView() {
  return (
    <div className="py-16 flex flex-col gap-3">
      <p className="text-xs font-medium text-text-muted uppercase tracking-wide">404</p>
      <h1 className="text-xl font-semibold text-text">Deal not found</h1>
      <Link to="/staff/deals" className={buttonVariants({ variant: 'secondary' })}>
        Back to deals
      </Link>
    </div>
  );
}
