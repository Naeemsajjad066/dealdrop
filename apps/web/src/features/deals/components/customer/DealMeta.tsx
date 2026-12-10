/**
 * Deal meta list — per-customer limit, hold duration, start/end times.
 * design.md 8.12 key-value pattern, 10.3.
 */
import type { Deal } from '../../api';

interface DealMetaProps {
  deal: Deal;
}

function formatHoldDuration(seconds: number): string {
  const minutes = Math.round(seconds / 60);
  return minutes === 1 ? '1 minute' : `${minutes} minutes`;
}

function formatDatetime(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

export function DealMeta({ deal }: DealMetaProps) {
  const rows = [
    {
      label: 'Per-customer limit',
      value: `${deal.perCustomerLimit} unit${deal.perCustomerLimit !== 1 ? 's' : ''}`,
    },
    {
      label: 'Hold duration',
      value: `${formatHoldDuration(deal.holdSeconds)} to pay`,
    },
    ...(deal.goLiveAt ? [{ label: 'Goes live', value: formatDatetime(deal.goLiveAt) }] : []),
    ...(deal.endAt    ? [{ label: 'Ends',      value: formatDatetime(deal.endAt) }]    : []),
  ];

  return (
    <dl className="flex flex-col">
      {rows.map(({ label, value }) => (
        <div
          key={label}
          className="flex items-baseline justify-between gap-4 py-2.5 border-b border-divider last:border-0"
        >
          <dt className="text-[13px] text-ink-muted shrink-0">{label}</dt>
          <dd className="text-[13px] text-text-strong font-medium text-right tabular">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
