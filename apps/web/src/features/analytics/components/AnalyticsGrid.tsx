/**
 * Analytics stats grid — 3 cols desktop, 2 tablet, 1 mobile.
 * Renders MetricCard for each of the 10–11 metrics.
 * Rates arrive as fractions (0–1); multiply by 100 for display.
 * frontend-requirements.md 7.15
 */
import { MetricCard } from './MetricCard';
import { formatMoney } from '@/lib/money';
import type { AnalyticsResult } from '../api';

/** Convert seconds to a readable duration string. */
function duration(seconds: number | null): string {
  if (seconds === null) return '—';
  if (seconds < 60)   return `${seconds} s`;
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  if (m < 60) return `${m} min ${s} s`;
  const h = Math.floor(m / 60);
  return `${h} h ${m % 60} min`;
}

/** Format a fraction as a percent string with 1 decimal place. */
function pct(rate: number): string {
  return `${(rate * 100).toFixed(1)}%`;
}

interface AnalyticsGridProps {
  data?: AnalyticsResult;
  loading?: boolean;
}

export function AnalyticsGrid({ data, loading }: AnalyticsGridProps) {
  const L = loading;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      <MetricCard
        label="Total reservations"
        value={data?.totalReservations ?? 0}
        loading={L}
      />
      <MetricCard
        label="Confirmed"
        value={data?.confirmedReservations ?? 0}
        subLabel={data ? `Conversion ${pct(data.conversionRate)}` : undefined}
        variant="success"
        loading={L}
      />
      <MetricCard
        label="Cancelled"
        value={data?.cancelledReservations ?? 0}
        loading={L}
      />
      <MetricCard
        label="Expired holds"
        value={data?.expiredReservations ?? 0}
        subLabel={data ? `Expired-hold rate ${pct(data.expiredHoldRate)}` : undefined}
        variant={data && data.expiredHoldRate > 0.3 ? 'warning' : 'neutral'}
        loading={L}
      />
      <MetricCard
        label="Payment failures"
        value={data
          ? Math.round(data.paymentFailureRate * (data.confirmedReservations || 1))
          : 0}
        subLabel={data ? `Failure rate ${pct(data.paymentFailureRate)}` : undefined}
        variant={data && data.paymentFailureRate > 0.1 ? 'danger' : 'neutral'}
        loading={L}
      />
      <MetricCard
        label="Time to sell out"
        value={duration(data?.timeToSellOutSeconds ?? null)}
        subLabel={data?.timeToSellOutSeconds === null ? 'Not sold out' : undefined}
        loading={L}
      />
      <MetricCard
        label="Avg hold used"
        value={duration(data?.averageHoldUsedSeconds ?? 0)}
        loading={L}
      />
      <MetricCard
        label="Revenue confirmed"
        value={data ? formatMoney(data.revenueConfirmed) : '—'}
        variant="success"
        loading={L}
      />
      <MetricCard
        label="Revenue potential"
        value={data ? formatMoney(data.revenuePotential) : '—'}
        loading={L}
      />
      {/* Waitlist conversions — hidden when 0 and waitlist not built */}
      {data && data.waitlistConversions > 0 && (
        <MetricCard
          label="Waitlist conversions"
          value={data.waitlistConversions}
          variant="success"
        />
      )}
    </div>
  );
}
