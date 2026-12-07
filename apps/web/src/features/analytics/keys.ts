/**
 * Analytics query key factory.
 * frontend-modules.md M10 · requirements.md 7.15
 */
export const analyticsKeys = {
  all: ['analytics'] as const,
  detail: (dealId: string, from?: string, to?: string) =>
    ['analytics', 'detail', dealId, from ?? '', to ?? ''] as const,
};
