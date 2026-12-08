/**
 * Staff: Deal Analytics — /staff/deals/:id/analytics
 * frontend-requirements.md 7.15 · frontend-modules.md M10
 *
 * Access: admin or owner manager (server returns 403 for anyone else).
 * Shows a date-range picker and a grid of 9–10 metric cards.
 */
import { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { PageHeader } from '@/components/ui/page-header';
import { ErrorState } from '@/components/ui/error-state';
import { EmptyState } from '@/components/ui/empty-state';
import { buttonVariants } from '@/components/ui/button';
import { isUuid } from '@/lib/uuid';
import { useDeal } from '@/features/deals/hooks';
import { useAnalytics } from '../hooks';
import { DateRangePicker } from '../components/DateRangePicker';
import { AnalyticsGrid } from '../components/AnalyticsGrid';

export function DealAnalyticsPage() {
  const { id = '' } = useParams<{ id: string }>();
  if (!isUuid(id)) return <NotFoundView />;
  return <AnalyticsContent dealId={id} />;
}

function AnalyticsContent({ dealId }: { dealId: string }) {
  // Load the deal to know createdAt and goLiveAt for the default range
  const { data: dealData } = useDeal(dealId);
  const deal = dealData?.deal;

  const [mountNowIso] = useState(() => new Date().toISOString());
  const defaultFrom =
    deal?.goLiveAt && new Date(deal.goLiveAt) <= new Date(mountNowIso)
      ? deal.goLiveAt
      : deal?.createdAt ?? new Date(0).toISOString();
  const defaultTo =
    deal?.endAt && new Date(deal.endAt) <= new Date(mountNowIso)
      ? deal.endAt
      : mountNowIso;

  const [from, setFrom] = useState<string | undefined>(undefined);
  const [to,   setTo]   = useState<string | undefined>(undefined);

  // Use deal-derived defaults on first load, then user selection
  const resolvedFrom = from ?? defaultFrom;
  const resolvedTo   = to   ?? defaultTo;
  const { data, isLoading, isError, error, refetch } = useAnalytics(
    dealId,
    resolvedFrom,
    resolvedTo,
  );

  const analytics = data?.analytics;
  const is403 = isError && (error as { status?: number })?.status === 403;

  if (is403) {
    return (
      <div className="py-16 flex flex-col gap-3">
        <p className="text-sm font-medium text-text">Access denied</p>
        <p className="text-sm text-text-muted">
          You can only view analytics for deals you own.
        </p>
        <Link to={`/staff/deals/${dealId}`} className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
          Back to deal
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <PageHeader
        title="Analytics"
        description={deal ? `Performance metrics for "${deal.title}"` : 'Deal performance metrics'}
        action={
          <Link
            to={`/staff/deals/${dealId}`}
            className={buttonVariants({ variant: 'secondary', size: 'sm' })}
          >
            Back to deal
          </Link>
        }
      />

      {/* Date range */}
      <DateRangePicker
        from={resolvedFrom}
        to={resolvedTo}
        onApply={(f, t) => { setFrom(f); setTo(t); }}
      />

      {/* Period label */}
      {analytics && (
        <p className="text-xs text-text-subtle">
          Showing data from{' '}
          <span className="text-text-muted">
            {new Date(analytics.period.from).toLocaleString()}
          </span>{' '}
          to{' '}
          <span className="text-text-muted">
            {new Date(analytics.period.to).toLocaleString()}
          </span>
        </p>
      )}

      {/* Error */}
      {isError && !is403 && (
        <ErrorState error={error} onRetry={() => void refetch()} className="py-8" />
      )}

      {/* Empty */}
      {!isLoading && !isError && analytics?.totalReservations === 0 && (
        <EmptyState
          title="No reservations in this period."
          description="Try a wider date range to see activity."
        />
      )}

      {/* Grid */}
      {(!isError) && (
        <AnalyticsGrid
          data={analytics}
          loading={isLoading}
        />
      )}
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
