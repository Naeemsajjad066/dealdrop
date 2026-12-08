/**
 * Ledger and reconciliation API functions.
 */
import { http } from '@/api/http';
import type { components } from '@/api/schema';

export type LedgerEntry = components['schemas']['LedgerEntry'] & {
  stockBefore?: number;
  stockAfter?: number;
};

export type ReconciliationReport = components['schemas']['ReconciliationReport'] & {
  heldFromLedger?: number;
  soldFromLedger?: number;
  adjustmentsNet?: number;
};

export interface LedgerPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface GetLedgerParams {
  page?: number;
  limit?: number;
}

export interface GetLedgerResult {
  ledger: LedgerEntry[];
  dealTitle?: string;
  pagination?: LedgerPagination;
  nextCursor?: string | null;
}

export function getLedger(dealId: string, params: GetLedgerParams = {}): Promise<GetLedgerResult> {
  const qs = new URLSearchParams();
  if (params.page !== undefined) qs.set('page', String(params.page));
  if (params.limit !== undefined) qs.set('limit', String(params.limit));
  const query = qs.toString();
  return http.get<GetLedgerResult>(`/deals/${dealId}/ledger${query ? `?${query}` : ''}`);
}

export function getReconciliation(dealId: string): Promise<{ report: ReconciliationReport }> {
  return http.get<{ report: ReconciliationReport }>(`/deals/${dealId}/reconciliation`);
}
