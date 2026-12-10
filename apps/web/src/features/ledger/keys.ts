/**
 * Ledger query key factory.
 */
export const ledgerKeys = {
  all: ['ledger'] as const,
  listPrefix:     (dealId: string) => ['ledger', 'list', dealId] as const,
  list:           (dealId: string, page?: number, limit?: number) =>
    ['ledger', 'list', dealId, page ?? 'all', limit ?? 'all'] as const,
  reconciliation: (dealId: string) => ['ledger', 'reconciliation', dealId] as const,
};
