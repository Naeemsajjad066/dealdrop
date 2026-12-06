/**
 * Ledger and reconciliation API functions.
 * modules.md 10.2 · requirements.md 7.11
 */
import { http } from '@/api/http';
import type { components } from '@/api/schema';

export type LedgerEntry          = components['schemas']['LedgerEntry'];
export type ReconciliationReport = components['schemas']['ReconciliationReport'];

export interface GetLedgerResult {
  ledger: LedgerEntry[];
  /** Present only when the backend supports cursor pagination. */
  nextCursor?: string | null;
}

export function getLedger(dealId: string): Promise<GetLedgerResult> {
  return http.get<GetLedgerResult>(`/deals/${dealId}/ledger`);
}

export function getReconciliation(dealId: string): Promise<{ report: ReconciliationReport }> {
  return http.get<{ report: ReconciliationReport }>(`/deals/${dealId}/reconciliation`);
}
