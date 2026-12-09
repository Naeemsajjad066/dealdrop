import { useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { Link } from 'react-router-dom';
import { buttonVariants } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { ROUTES, routeTo } from '@/constants/routes.constants';
import { AnalyticsCharts } from '@/features/analytics/components/AnalyticsCharts';
import { AnalyticsGrid } from '@/features/analytics/components/AnalyticsGrid';
import { DateRangePicker } from '@/features/analytics/components/DateRangePicker';
import { useAnalytics } from '@/features/analytics/hooks';
import { LedgerTable } from '@/features/ledger/components/LedgerTable';
import { ReconciliationCard } from '@/features/ledger/components/ReconciliationCard';
import { RefreshControls } from '@/features/ledger/components/RefreshControls';
import { useLedger, useLedgerRefresh, useReconciliation } from '@/features/ledger/hooks';
import type { Reservation } from '@/features/reservations/api';
import type { Deal } from '../../../api';
import { DealRecentReservationsList } from './DealRecentReservationsList';

export function DealReservationsTab({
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
        <h2 className="text-base font-semibold text-text-strong">Reservations ({totalCount})</h2>
        <Link
          to={`${ROUTES.STAFF_RESERVATIONS}?dealId=${dealId}`}
          className={buttonVariants({ variant: 'primary', size: 'sm' })}
        >
          Open in Reservations
        </Link>
      </div>

      {isError ? (
        <ErrorState error={error} onRetry={onRetry} className="py-8" />
      ) : (
        <DealRecentReservationsList reservations={reservations} loading={loading} />
      )}
    </div>
  );
}

export function DealInlineLedgerTab({ dealId }: { dealId: string }) {
  const refresh = useLedgerRefresh(dealId);
  const {
    data: ledgerData,
    isLoading: ledgerLoading,
    isError: ledgerError,
    error: ledgerErr,
    refetch: refetchLedger,
  } = useLedger(dealId);
  const {
    data: reconData,
    isLoading: reconLoading,
    isError: reconError,
    error: reconErr,
    refetch: refetchRecon,
  } = useReconciliation(dealId);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-text">Stock ledger</h2>
        <Link
          to={routeTo.staffDealLedger(dealId)}
          className="text-xs font-semibold text-link hover:underline inline-flex items-center gap-1"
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

export function DealInlineAnalyticsTab({ deal }: { deal: Deal }) {
  const [dateRange] = useState(() => ({
    from: deal.createdAt,
    to: deal.status === 'ENDED' && deal.endAt ? deal.endAt : new Date().toISOString(),
  }));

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
        <h2 className="text-base font-semibold text-text-strong">Analytics</h2>
        <Link
          to={routeTo.staffDealAnalytics(deal.id)}
          className="text-xs font-semibold text-link hover:underline inline-flex items-center gap-1"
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
        <div className="flex flex-col gap-6">
          <AnalyticsCharts data={data?.analytics} loading={isLoading} />
          <AnalyticsGrid data={data?.analytics} loading={isLoading} />
        </div>
      )}
    </div>
  );
}
