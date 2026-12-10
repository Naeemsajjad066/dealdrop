import { Card } from '@/components/ui/card';
import { SectionHeading } from '@/components/ui/detail-list';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/cn';
import { formatMoney } from '@/lib/money';
import type { AnalyticsResult } from '../api';

interface AnalyticsChartsProps {
  data?: AnalyticsResult;
  loading?: boolean;
}

function pct(rate: number): string {
  return `${(rate * 100).toFixed(1)}%`;
}

function OutcomesDonutChart({ data }: { data: AnalyticsResult }) {
  const accounted =
    data.confirmedReservations + data.cancelledReservations + data.expiredReservations;
  const activeOrOther = Math.max(0, data.totalReservations - accounted);
  const total = data.totalReservations;

  const segments = [
    {
      key: 'confirmed',
      label: 'Confirmed',
      count: data.confirmedReservations,
      stroke: 'var(--success)',
      dotClass: 'bg-success',
    },
    {
      key: 'active',
      label: 'Held / Active',
      count: activeOrOther,
      stroke: 'var(--section-heading)',
      dotClass: 'bg-[var(--section-heading)]',
    },
    {
      key: 'cancelled',
      label: 'Cancelled',
      count: data.cancelledReservations,
      stroke: 'var(--danger)',
      dotClass: 'bg-danger',
    },
    {
      key: 'expired',
      label: 'Expired holds',
      count: data.expiredReservations,
      stroke: 'var(--ink-muted)',
      dotClass: 'bg-ink-muted/60',
    },
  ].filter((s) => s.count > 0 || s.key !== 'active');

  const size = 132;
  const strokeWidth = 16;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  let cumulativeOffset = 0;

  return (
    <Card className="p-5 sm:p-6 flex flex-col gap-4">
      <SectionHeading>Reservation outcomes</SectionHeading>

      <div className="flex flex-col sm:flex-row items-center gap-6 my-auto">
        <div className="relative shrink-0" style={{ width: size, height: size }}>
          <svg
            width={size}
            height={size}
            viewBox={`0 0 ${size} ${size}`}
            role="img"
            aria-label={`Reservation outcomes: ${data.confirmedReservations} confirmed out of ${total} total`}
          >
            {/* Track */}
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke="var(--navy-100)"
              strokeWidth={strokeWidth}
            />
            {total > 0 &&
              segments.map((seg) => {
                if (seg.count <= 0) return null;
                const fraction = seg.count / total;
                const dash = fraction * circumference;
                const offset = -cumulativeOffset;
                cumulativeOffset += dash;
                return (
                  <circle
                    key={seg.key}
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    fill="none"
                    stroke={seg.stroke}
                    strokeWidth={strokeWidth}
                    strokeDasharray={`${dash} ${circumference}`}
                    strokeDashoffset={offset}
                    strokeLinecap="butt"
                    transform={`rotate(-90 ${size / 2} ${size / 2})`}
                    opacity={seg.key === 'expired' ? 0.6 : 1}
                  />
                );
              })}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
            <span className="text-xl font-bold text-text-strong tabular-nums leading-none">
              {total}
            </span>
            <span className="text-[11px] text-ink-muted mt-1">total</span>
          </div>
        </div>

        <div className="flex-1 w-full flex flex-col gap-2.5">
          {segments.map((seg) => {
            const share = total > 0 ? ((seg.count / total) * 100).toFixed(0) : '0';
            return (
              <div
                key={seg.key}
                className="flex items-center justify-between gap-3 text-sm tabular-nums"
              >
                <span className="inline-flex items-center gap-2 text-ink-body min-w-0">
                  <span className={cn('w-2.5 h-2.5 rounded-full shrink-0', seg.dotClass)} />
                  <span className="truncate">{seg.label}</span>
                </span>
                <span className="font-semibold text-text-strong shrink-0">
                  {seg.count}{' '}
                  <span className="text-xs font-normal text-ink-muted">({share}%)</span>
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </Card>
  );
}

function RevenueComparisonChart({ data }: { data: AnalyticsResult }) {
  const maxRevenue = Math.max(data.revenuePotential, data.revenueConfirmed, 1);
  const confirmedPct = Math.min(100, (data.revenueConfirmed / maxRevenue) * 100);
  const potentialPct = Math.min(100, (data.revenuePotential / maxRevenue) * 100);
  const captureRate =
    data.revenuePotential > 0
      ? ((data.revenueConfirmed / data.revenuePotential) * 100).toFixed(1)
      : '0.0';

  return (
    <Card className="p-5 sm:p-6 flex flex-col gap-4">
      <div className="flex items-baseline justify-between gap-2">
        <SectionHeading className="flex-1">Revenue capture</SectionHeading>
      </div>

      <div className="flex flex-col gap-5 my-auto">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-xs text-ink-muted">Confirmed vs. potential revenue</span>
          <span className="inline-flex items-center px-2 py-0.5 rounded-[var(--radius-full)] bg-accent-tint text-accent-text text-xs font-semibold tabular-nums">
            {captureRate}% captured
          </span>
        </div>

        <div className="flex flex-col gap-4">
          {/* Confirmed (orange — primary metric) */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-baseline justify-between gap-2 text-sm tabular-nums">
              <span className="font-medium text-ink-body">Confirmed revenue</span>
              <span className="font-bold text-text-strong">
                {formatMoney(data.revenueConfirmed)}
              </span>
            </div>
            <div className="h-3 w-full rounded-full bg-navy-100 overflow-hidden">
              <div
                className="h-full rounded-full bg-accent transition-all duration-300"
                style={{ width: `${confirmedPct}%` }}
              />
            </div>
          </div>

          {/* Potential (navy/section-heading) */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-baseline justify-between gap-2 text-sm tabular-nums">
              <span className="font-medium text-ink-body">Potential revenue</span>
              <span className="font-semibold text-text-strong">
                {formatMoney(data.revenuePotential)}
              </span>
            </div>
            <div className="h-3 w-full rounded-full bg-navy-100 overflow-hidden">
              <div
                className="h-full rounded-full bg-[var(--section-heading)] transition-all duration-300"
                style={{ width: `${potentialPct}%` }}
              />
            </div>
          </div>
        </div>
      </div>
    </Card>
  );
}

function FunnelRatesChart({ data }: { data: AnalyticsResult }) {
  const rates = [
    {
      key: 'conversion',
      label: 'Conversion rate',
      rate: data.conversionRate,
      barClass: 'bg-success',
    },
    {
      key: 'expired',
      label: 'Expired-hold rate',
      rate: data.expiredHoldRate,
      barClass: 'bg-warning',
    },
    {
      key: 'failure',
      label: 'Payment failure rate',
      rate: data.paymentFailureRate,
      barClass: 'bg-danger',
    },
  ];

  return (
    <Card className="p-5 sm:p-6 flex flex-col gap-4 lg:col-span-2">
      <SectionHeading>Conversion &amp; drop-off rates</SectionHeading>

      <div className="relative flex flex-col gap-4 pt-1">
        {/* Subtle vertical gridlines at 25%, 50%, 75% */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {rates.map((item) => {
            const widthPct = Math.max(0, Math.min(100, item.rate * 100));
            return (
              <div
                key={item.key}
                className="flex flex-col gap-2 rounded-[var(--radius-md)] border border-divider bg-well px-4 py-3"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs font-medium text-ink-muted">{item.label}</span>
                  <span className="text-sm font-bold text-text-strong tabular-nums">
                    {pct(item.rate)}
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-navy-100 overflow-hidden">
                  <div
                    className={cn('h-full rounded-full transition-all duration-300', item.barClass)}
                    style={{ width: `${widthPct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </Card>
  );
}

export function AnalyticsCharts({ data, loading }: AnalyticsChartsProps) {
  if (loading) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="p-5 sm:p-6 flex flex-col gap-4">
          <Skeleton className="h-4 w-40" />
          <div className="flex items-center gap-6">
            <Skeleton className="w-32 h-32 rounded-full shrink-0" />
            <div className="flex-1 flex flex-col gap-2">
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-4 w-2/3" />
            </div>
          </div>
        </Card>
        <Card className="p-5 sm:p-6 flex flex-col gap-4">
          <Skeleton className="h-4 w-36" />
          <Skeleton className="h-6 w-full" />
          <Skeleton className="h-6 w-full" />
        </Card>
      </div>
    );
  }

  if (!data || data.totalReservations === 0) return null;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <OutcomesDonutChart data={data} />
      <RevenueComparisonChart data={data} />
      <FunnelRatesChart data={data} />
    </div>
  );
}
