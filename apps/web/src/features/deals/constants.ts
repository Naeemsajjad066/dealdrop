import type { FilterChip } from '@/components/ui/filter-chips';
import type { DealStatus } from '@/lib/status';

export const DEAL_FILTER_ALL = 'all' as const;
export const DEAL_LIST_SKELETON_COUNT = 6;

/** Filter tabs shown on the deal list page. */
export const DEAL_FILTER_CHIPS: FilterChip[] = [
  { value: DEAL_FILTER_ALL, label: 'All' },
  { value: 'LIVE', label: 'Live' },
  { value: 'SCHEDULED', label: 'Upcoming' },
  { value: 'SOLD_OUT', label: 'Sold out' },
  { value: 'ENDED', label: 'Ended' },
];

/** Sort priority: lower = earlier in list. */
const STATUS_ORDER: Record<DealStatus, number> = {
  LIVE: 0,
  SCHEDULED: 1,
  SOLD_OUT: 2,
  ENDED: 3,
  DRAFT: 4, // customers never see drafts; included for completeness
};

export { STATUS_ORDER };

/** Polling interval when any visible deal is LIVE or SOLD_OUT (ms). */
export const POLL_FAST_MS = 3_000;

/** Polling interval when no deal is LIVE or SOLD_OUT (ms). */
export const POLL_SLOW_MS = 5_000;

/** Polling interval while a scheduled countdown is at zero (ms). */
export const POLL_GO_LIVE_MS = 2_000;

/**
 * Polling interval when SSE is connected.
 * Acts as a background safety-net only — SSE pushes the actual updates.
 * Catches any event missed during a brief SSE reconnect window.
 */
export const POLL_SSE_BACKGROUND_MS = 30_000;
