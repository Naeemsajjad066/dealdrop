import type { Deal } from './api';
import { STATUS_ORDER } from './constants';

/**
 * Sort deals per design.md / requirements.md 7.3:
 *   1. LIVE (all, any order among themselves)
 *   2. SCHEDULED — soonest goLiveAt first
 *   3. SOLD_OUT
 *   4. ENDED
 *   5. DRAFT (customers never see, but included for safety)
 */
export function sortDeals(deals: Deal[]): Deal[] {
  return [...deals].sort((a, b) => {
    const orderDiff = STATUS_ORDER[a.status] - STATUS_ORDER[b.status];
    if (orderDiff !== 0) return orderDiff;

    // Within SCHEDULED: soonest go-live first
    if (a.status === 'SCHEDULED' && b.status === 'SCHEDULED') {
      const aTime = a.goLiveAt ? new Date(a.goLiveAt).getTime() : Infinity;
      const bTime = b.goLiveAt ? new Date(b.goLiveAt).getTime() : Infinity;
      return aTime - bTime;
    }

    return 0;
  });
}
