/**
 * Deal meta list — per-customer limit, hold duration, start/end times.
 * design.md 8.12 key-value pattern, 10.3.
 */
import { KeyValueList, type KeyValueItem } from '@/components/ui/key-value-list';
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
  const items: KeyValueItem[] = [
    {
      label: 'Per-customer limit',
      value: `${deal.perCustomerLimit} unit${deal.perCustomerLimit !== 1 ? 's' : ''}`,
    },
    {
      label: 'Hold duration',
      value: `You will have ${formatHoldDuration(deal.holdSeconds)} to pay after reserving`,
    },
  ];

  if (deal.goLiveAt) {
    items.push({ label: 'Goes live', value: formatDatetime(deal.goLiveAt) });
  }
  if (deal.endAt) {
    items.push({ label: 'Ends', value: formatDatetime(deal.endAt) });
  }

  return <KeyValueList items={items} />;
}
