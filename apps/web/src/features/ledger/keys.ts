/**
 * Ledger query key factory.
 * modules.md 10.1 · requirements.md 7.11
 */
export const ledgerKeys = {
  all: ['ledger'] as const,
  list:           (dealId: string) => ['ledger', 'list', dealId] as const,
  reconciliation: (dealId: string) => ['ledger', 'reconciliation', dealId] as const,
};
