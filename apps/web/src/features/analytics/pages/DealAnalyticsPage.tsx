/**
 * Staff: Deal Analytics — /staff/deals/:id/analytics
 */
import { Link, useParams } from 'react-router-dom';
import { isApiError } from '@/api/http';
import { ResourceStateView } from '@/components/common/ResourceStateView';
import { buttonVariants } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { PageHeader } from '@/components/ui/page-header';
import { ROUTES, routeTo } from '@/constants/routes.constants';
import { isUuid } from '@/lib/uuid';
import { AnalyticsCharts } from '../components/AnalyticsCharts';
import { AnalyticsGrid } from '../components/AnalyticsGrid';
import { DateRangePicker } from '../components/DateRangePicker';
import { useDealAnalyticsRange } from '../hooks/useDealAnalyticsRange';

export function DealAnalyticsPage() {
  const { id = '' } = useParams<{ id: string }>();
  if (!isUuid(id)) {
    return (
      <ResourceStateView
        code="404"
        title="Deal not found"
        description="The requested deal could not be found."
        actionLabel="Back to deals"
        actionTo={ROUTES.STAFF_DEALS}
      />
    );
  }
  return <AnalyticsContent dealId={id} />;
}

function AnalyticsContent({ dealId }: { dealId: string }) {
  const {
    deal,
    resolvedFrom,
    resolvedTo,
    applyRange,
    data,
    isLoading,
    isError,
    error,
    refetch,
  } = useDealAnalyticsRange(dealId);

  const analytics = data?.analytics;
  const is403 = isError && isApiError(error) && error.status === 403;

  if (is403) {
    return (
      <ResourceStateView
        title="Access denied"
        description="You can only view analytics for deals you own."
        actionLabel="Back to deal"
        actionTo={routeTo.staffDealDetail(dealId)}
      />
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Analytics"
        description={deal ? `Performance metrics for "${deal.title}"` : 'Deal performance metrics'}
        action={
          <Link
            to={routeTo.staffDealDetail(dealId)}
            className={buttonVariants({ variant: 'secondary', size: 'sm' })}
          >
            Back to deal
          </Link>
        }
      />

      <DateRangePicker
        from={resolvedFrom}
        to={resolvedTo}
        onApply={applyRange}
      />

      {analytics && (
        <p className="text-xs text-ink-muted">
          Showing data from{' '}
          <span className="text-text-strong font-medium">
            {new Date(analytics.period.from).toLocaleString()}
          </span>{' '}
          to{' '}
          <span className="text-text-strong font-medium">
            {new Date(analytics.period.to).toLocaleString()}
          </span>
        </p>
      )}

      {isError && !is403 && (
        <ErrorState error={error} onRetry={() => void refetch()} className="py-8" />
      )}

      {!isLoading && !isError && analytics?.totalReservations === 0 && (
        <EmptyState
          title="No reservations in this period."
          description="Try a wider date range to see activity."
        />
      )}

      {!isError && <AnalyticsCharts data={analytics} loading={isLoading} />}
      {!isError && <AnalyticsGrid data={analytics} loading={isLoading} />}
    </div>
  );
}
