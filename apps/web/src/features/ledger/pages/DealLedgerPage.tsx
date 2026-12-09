/**
 * Staff: Deal Ledger — /staff/deals/:id/ledger
 *
 * Layout: ReconciliationCard (top) -> RefreshControls -> LedgerTable
 * Access: admin or owner manager — server returns 403 for everyone else.
 */
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { isApiError } from '@/api/http';
import { ResourceStateView } from '@/components/common/ResourceStateView';
import { buttonVariants } from '@/components/ui/button';
import { ErrorState } from '@/components/ui/error-state';
import { PageHeader } from '@/components/ui/page-header';
import { PAGINATION } from '@/constants/app.constants';
import { ROUTES, routeTo } from '@/constants/routes.constants';
import { isUuid } from '@/lib/uuid';
import { LedgerTable } from '../components/LedgerTable';
import { ReconciliationCard } from '../components/ReconciliationCard';
import { RefreshControls } from '../components/RefreshControls';
import { useLedger, useLedgerRefresh, useReconciliation } from '../hooks';

export function DealLedgerPage() {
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
  return <LedgerContent dealId={id} />;
}

function LedgerContent({ dealId }: { dealId: string }) {
  const [page, setPage] = useState(1);
  const [autoRefresh, setAutoRefresh] = useState(false);
  const refresh = useLedgerRefresh(dealId);

  const {
    data: ledgerData,
    isLoading: ledgerLoading,
    isFetching: ledgerFetching,
    isError: ledgerError,
    error: ledgerErr,
    refetch: refetchLedger,
    dataUpdatedAt: ledgerUpdatedAt,
  } = useLedger(dealId, { page, limit: PAGINATION.LEDGER_PAGE_SIZE });

  const {
    data: reconData,
    isLoading: reconLoading,
    isFetching: reconFetching,
    isError: reconError,
    error: reconErr,
    refetch: refetchRecon,
    dataUpdatedAt: reconUpdatedAt,
  } = useReconciliation(dealId);

  const dealName = ledgerData?.dealTitle;
  const lastUpdatedAt = Math.max(ledgerUpdatedAt, reconUpdatedAt);

  const is403 =
    (ledgerError && isApiError(ledgerErr) && ledgerErr.status === 403) ||
    (reconError && isApiError(reconErr) && reconErr.status === 403);

  if (is403) {
    return (
      <ResourceStateView
        title="Access denied"
        description="You can only view the ledger for deals you own."
        actionLabel="Back to deals"
        actionTo={ROUTES.STAFF_DEALS}
      />
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={dealName ? `Stock ledger — ${dealName}` : 'Stock ledger'}
        description="Stock movements and reconciliation for this deal."
        action={
          <Link
            to={routeTo.staffDealDetail(dealId)}
            className={buttonVariants({ variant: 'secondary', size: 'sm' })}
          >
            Back to deal
          </Link>
        }
      />

      {reconError ? (
        <ErrorState
          error={reconErr}
          onRetry={() => void refetchRecon()}
          className="py-8"
        />
      ) : (
        <ReconciliationCard report={reconData?.report} loading={reconLoading} />
      )}

      <RefreshControls
        onRefresh={refresh}
        loading={ledgerLoading || reconLoading || ledgerFetching || reconFetching}
        autoRefresh={autoRefresh}
        onAutoRefreshChange={setAutoRefresh}
        lastUpdatedAt={lastUpdatedAt}
      />

      {ledgerError ? (
        <ErrorState
          error={ledgerErr}
          onRetry={() => void refetchLedger()}
          className="py-8"
        />
      ) : (
        <LedgerTable
          entries={ledgerData?.ledger ?? []}
          loading={ledgerLoading}
          pagination={ledgerData?.pagination}
          onPageChange={setPage}
        />
      )}
    </div>
  );
}
