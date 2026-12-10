/**
 * Ledger and reconciliation hooks.
 */
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { getLedger, getReconciliation, type GetLedgerParams } from './api';
import { ledgerKeys } from './keys';

/** Fetches ledger entries for a deal (optionally paginated). */
export function useLedger(dealId: string, params: GetLedgerParams = {}) {
  return useQuery({
    queryKey: ledgerKeys.list(dealId, params.page, params.limit),
    queryFn:  () => getLedger(dealId, params),
    enabled:  Boolean(dealId),
    placeholderData: keepPreviousData,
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

/** Refreshes both all ledger pages and reconciliation summary for a deal. */
export function useLedgerRefresh(dealId: string) {
  const qc = useQueryClient();
  return useCallback(() => {
    void qc.invalidateQueries({ queryKey: ledgerKeys.listPrefix(dealId) });
    void qc.invalidateQueries({ queryKey: ledgerKeys.reconciliation(dealId) });
  }, [qc, dealId]);
}
