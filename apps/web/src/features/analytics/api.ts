/**
 * Analytics API function.
 * GET /deals/:id/analytics?from=&to=
 * frontend-modules.md M10 · backend-handoff.md §18
 */
import { http } from '@/api/http';

export interface AnalyticsResult {
  dealId: string;
  period: { from: string; to: string };
  totalReservations: number;
  confirmedReservations: number;
  cancelledReservations: number;
  expiredReservations: number;
  /** Fraction 0–1. Multiply by 100 for display. */
  conversionRate: number;
  /** Fraction 0–1. */
  expiredHoldRate: number;
  /** Fraction 0–1. */
  paymentFailureRate: number;
  /** null when the deal has never sold out. */
  timeToSellOutSeconds: number | null;
  averageHoldUsedSeconds: number;
  /** 0 until waitlist feature is built. */
  waitlistConversions: number;
  revenueConfirmed: number;
  revenuePotential: number;
}

export function getDealAnalytics(
  dealId: string,
  from?: string,
  to?: string,
): Promise<{ analytics: AnalyticsResult }> {
  const params = new URLSearchParams();
  if (from) params.set('from', from);
  if (to)   params.set('to',   to);
  const qs = params.toString();
  return http.get<{ analytics: AnalyticsResult }>(
    `/deals/${dealId}/analytics${qs ? `?${qs}` : ''}`,
  );
}
