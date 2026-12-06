/**
 * Ledger and reconciliation hooks.
 * modules.md 10.3 steps 2, 7 · requirements.md 7.11
 */
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { getLedger, getReconciliation } from './api';
import { ledgerKeys } from './keys';

/** Fetches all ledger entries for a deal. Manual refetch via returned `refresh`. */
export function useLedger(dealId: string) {
  return useQuery({
    queryKey: ledgerKeys.list(dealId),
    queryFn:  () => getLedger(dealId),
    enabled:  Boolean(dealId),
  });
}

/** Fetches the reconciliation report. */
export function useReconciliation(dealId: string) {
  return useQuery({
    queryKey: ledgerKeys.reconciliation(dealId),
    queryFn:  () => getReconciliation(dealId),
    enabled:  Boolean(dealId),
  });
}

/** Returns a callback that refreshes both ledger and reconciliation for a deal. */
export function useLedgerRefresh(dealId: string) {
  const qc = useQueryClient();
  return useCallback(() => {
    void qc.invalidateQueries({ queryKey: ledgerKeys.list(dealId) });
    void qc.invalidateQueries({ queryKey: ledgerKeys.reconciliation(dealId) });
  }, [qc, dealId]);
}
