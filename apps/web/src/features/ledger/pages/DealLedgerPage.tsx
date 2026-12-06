/**
 * Staff: Deal Ledger — /staff/deals/:id/ledger
 * requirements.md 7.11 · modules.md 10.3 steps 3–8
 *
 * Layout: ReconciliationCard (top) → RefreshControls → LedgerTable
 * Access: admin or owner manager — server returns 403 for everyone else.
 */
import { useParams, Link } from 'react-router-dom';
import { PageHeader } from '@/components/ui/page-header';
import { ErrorState } from '@/components/ui/error-state';
import { buttonVariants } from '@/components/ui/button';
import { isUuid } from '@/lib/uuid';
import { useLedger, useReconciliation, useLedgerRefresh } from '../hooks';
import { ReconciliationCard } from '../components/ReconciliationCard';
import { LedgerTable } from '../components/LedgerTable';
import { RefreshControls } from '../components/RefreshControls';

export function DealLedgerPage() {
  const { id = '' } = useParams<{ id: string }>();
  if (!isUuid(id)) return <NotFoundView />;
  return <LedgerContent dealId={id} />;
}

function LedgerContent({ dealId }: { dealId: string }) {
  const refresh = useLedgerRefresh(dealId);

  const {
    data:      ledgerData,
    isLoading: ledgerLoading,
    isError:   ledgerError,
    error:     ledgerErr,
    refetch:   refetchLedger,
  } = useLedger(dealId);

  const {
    data:      reconData,
    isLoading: reconLoading,
    isError:   reconError,
    error:     reconErr,
    refetch:   refetchRecon,
  } = useReconciliation(dealId);

  // 403 from either endpoint means access denied
  const is403 =
    (ledgerError  && (ledgerErr  as { status?: number })?.status === 403) ||
    (reconError   && (reconErr   as { status?: number })?.status === 403);

  if (is403) {
    return (
      <div className="py-16 flex flex-col gap-3">
        <p className="text-sm font-medium text-text">Access denied</p>
        <p className="text-sm text-text-muted">
          You can only view the ledger for deals you own.
        </p>
        <Link to="/staff/deals" className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
          Back to deals
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <PageHeader
        title="Ledger"
        description="Stock movements and reconciliation for this deal."
        action={
          <Link
            to={`/staff/deals/${dealId}`}
            className={buttonVariants({ variant: 'secondary', size: 'sm' })}
          >
            Back to deal
          </Link>
        }
      />

      {/* Reconciliation */}
      {reconError ? (
        <ErrorState
          error={reconErr}
          onRetry={() => void refetchRecon()}
          className="py-8"
        />
      ) : (
        <ReconciliationCard
          report={reconData?.report}
          loading={reconLoading}
        />
      )}

      {/* Refresh controls */}
      <RefreshControls onRefresh={refresh} loading={ledgerLoading || reconLoading} />

      {/* Ledger table */}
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
