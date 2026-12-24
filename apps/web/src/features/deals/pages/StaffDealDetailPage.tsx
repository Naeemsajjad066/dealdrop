/**
 * Staff: Deal Detail — /staff/deals/:id
 */
import { CalendarClock, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { isApiError } from '@/api/http';
import { CopyButton } from '@/components/common/CopyButton';
import { ResourceStateView } from '@/components/common/ResourceStateView';
import { DealStatusBadge } from '@/components/domain/DealStatusBadge';
import { LifecycleStepper } from '@/components/domain/LifecycleStepper';
import { Button, buttonVariants } from '@/components/ui/button';
import { ErrorState } from '@/components/ui/error-state';
import { ROLES } from '@/constants/app.constants';
import { ROUTES, routeTo } from '@/constants/routes.constants';
import { useSession } from '@/features/auth/session';
import { useMyReservations } from '@/features/reservations/hooks';
import { cn } from '@/lib/cn';
import { isUuid } from '@/lib/uuid';
import type { Deal } from '../api';
import { DealActionsMenu } from '../components/staff/DealActionsMenu';
import { DealDetailMetrics } from '../components/staff/DealDetailMetrics';
import { ScheduleDialog } from '../components/staff/ScheduleDialog';
import { StaffDealDetailSkeleton } from '../components/staff/detail/DealDetailSkeleton';
import { DealOverviewTab } from '../components/staff/detail/DealOverviewTab';
import {
  DealInlineAnalyticsTab,
  DealInlineLedgerTab,
  DealReservationsTab,
} from '../components/staff/detail/DealSecondaryTabs';
import { useDeal } from '../hooks';
import { getShortDealId } from '../staffUtils';

type DetailTab = 'overview' | 'reservations' | 'ledger' | 'analytics';

function isValidTab(v: string | null): v is DetailTab {
  return v === 'overview' || v === 'reservations' || v === 'ledger' || v === 'analytics';
}

function DealNotFound() {
  return (
    <ResourceStateView
      code="404"
      title="Deal not found"
      description="The requested deal could not be found."
      actionLabel="Back to deals"
      actionTo={ROUTES.STAFF_DEALS}
      className="max-w-[1200px] mx-auto"
    />
  );
}

function DealForbidden() {
  return (
    <ResourceStateView
      code="403"
      title="Access denied"
      description="You do not have permission to view this deal."
      actionLabel="Back to deals"
      actionTo={ROUTES.STAFF_DEALS}
      className="max-w-[1200px] mx-auto"
    />
  );
}

export function StaffDealDetailPage() {
  const { id = '' } = useParams<{ id: string }>();
  if (!isUuid(id)) return <DealNotFound />;
  return <DealDetailContent id={id} />;
}

function DealDetailContent({ id }: { id: string }) {
  const { user } = useSession();
  const { data, isLoading, isError, error, refetch } = useDeal(id, { enablePolling: true });
  const deal = data?.deal;

  if (isLoading) return <StaffDealDetailSkeleton />;

  if (isError) {
    if (isApiError(error) && error.status === 404) return <DealNotFound />;
    if (isApiError(error) && error.status === 403) return <DealForbidden />;
    return <ErrorState error={error} onRetry={() => void refetch()} className="py-16" />;
  }

  if (!deal) return <DealNotFound />;

  return <DealDetailView id={id} deal={deal} user={user ?? null} />;
}

function DealDetailView({
  id,
  deal,
  user,
}: {
  id: string;
  deal: Deal;
  user: ReturnType<typeof useSession>['user'];
}) {
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();

  const isOwner = user ? user.role === ROLES.ADMIN || deal.ownerId === user.id : false;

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

  const {
    data: resData,
    isLoading: resLoading,
    isError: resError,
    error: resErr,
    refetch: refetchRes,
  } = useMyReservations({ dealId: id }, { enabled: isOwner });
  const reservations = resData?.reservations ?? [];

  const shortId = getShortDealId(deal.id);
  const totalReservationsCount = deal.metrics?.outcomes.totalReservations ?? reservations.length;

  const tabs: { value: DetailTab; label: string; count?: number; ownerOnly?: boolean }[] = [
    { value: 'overview', label: 'Overview' },
    { value: 'reservations', label: 'Reservations', count: totalReservationsCount, ownerOnly: true },
    { value: 'ledger', label: 'Ledger', ownerOnly: true },
    { value: 'analytics', label: 'Analytics', ownerOnly: true },
  ];
  const visibleTabs = tabs.filter((t) => !t.ownerOnly || isOwner);

  return (
    <div className="max-w-[1200px] mx-auto w-full flex flex-col gap-6">
      <nav className="flex items-center gap-1.5 text-[13px] text-ink-muted min-w-0" aria-label="Breadcrumb">
        <Link
          to={ROUTES.STAFF_DEALS}
          className="text-ink-muted hover:text-text-strong hover:underline underline-offset-2 transition-colors duration-[var(--duration-fast)] shrink-0"
        >
          Deals
        </Link>
        <ChevronRight className="h-3.5 w-3.5 text-ink-muted/60 shrink-0" aria-hidden="true" />
        <span className="text-text-strong font-semibold truncate">{deal.title}</span>
      </nav>

      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="flex flex-col gap-2 min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-[28px] leading-[1.2] font-bold text-[var(--dialog-title)] tracking-[-0.02em]">
              {deal.title}
            </h1>
            <DealStatusBadge status={deal.status} />
            <CopyButton
              value={deal.id}
              label={`#${shortId}`}
              showCopiedText
              ariaLabel={`Copy deal ID ${shortId}`}
              title="Copy full deal ID"
              className="px-2 py-1 mx-0 rounded-[var(--radius-sm)] border border-divider bg-well text-xs hover:border-border-input"
            />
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

        {user && isOwner && (
          <div className="shrink-0 flex items-center gap-2">
            {deal.status === 'DRAFT' && (
              <Link
                to={routeTo.staffDealEdit(deal.id)}
                className={buttonVariants({ variant: 'secondary', size: 'sm' })}
              >
                Edit
              </Link>
            )}
            <DealActionsMenu deal={deal} user={user} compact={false} hideView={true} />
          </div>
        )}
      </div>

      {isOwner && deal.status === 'DRAFT' && (
        <div className="flex items-start gap-3 rounded-[var(--radius-lg)] border border-navy-200 bg-info-subtle px-4 py-3.5">
          <CalendarClock className="h-5 w-5 shrink-0 text-navy-700 mt-0.5" aria-hidden="true" />
          <div className="flex flex-1 flex-col gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-4 min-w-0">
            <div className="flex flex-col gap-0.5 min-w-0">
              <p className="text-sm font-semibold text-navy-700">This deal is not scheduled yet</p>
              <p className="text-sm text-ink-body">
                Set a go-live time and end time so customers can see and reserve this deal.
              </p>
            </div>
            <Button
              variant="primary"
              size="sm"
              className="shrink-0 self-start sm:self-auto"
              onClick={() => setScheduleOpen(true)}
            >
              Schedule now
            </Button>
          </div>
        </div>
      )}

      <ScheduleDialog
        dealId={deal.id}
        open={scheduleOpen}
        onOpenChange={setScheduleOpen}
      />

      {isOwner && deal.metrics && <DealDetailMetrics deal={deal} metrics={deal.metrics} />}

      <div
        className="border-b border-divider flex items-center gap-1 overflow-x-auto"
        role="tablist"
        aria-label="Deal sections"
      >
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
                'inline-flex items-center gap-2 px-3.5 py-2.5 text-sm border-b-2 -mb-px',
                'transition-colors duration-[var(--duration-fast)] motion-reduce:transition-none whitespace-nowrap cursor-pointer',
                'focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)] rounded-t',
                active
                  ? 'border-accent text-text-strong font-semibold'
                  : 'border-transparent text-ink-muted font-medium hover:text-text-strong',
              )}
            >
              <span>{t.label}</span>
              {t.count !== undefined && (
                <span
                  className={cn(
                    'inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-[var(--radius-full)] text-[11px] font-medium tabular',
                    active
                      ? 'bg-navy-700 text-on-navy'
                      : 'bg-navy-100 text-[var(--dialog-title)]',
                  )}
                >
                  {t.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {activeTab === 'overview' && (
        <DealOverviewTab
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
        <DealReservationsTab
          dealId={deal.id}
          reservations={reservations}
          loading={resLoading}
          isError={resError}
          error={resErr}
          onRetry={() => void refetchRes()}
          totalCount={totalReservationsCount}
        />
      )}

      {activeTab === 'ledger' && isOwner && <DealInlineLedgerTab dealId={deal.id} />}

      {activeTab === 'analytics' && isOwner && <DealInlineAnalyticsTab deal={deal} />}
    </div>
  );
}
