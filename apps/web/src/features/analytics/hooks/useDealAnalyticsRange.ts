import { useState } from 'react';
import { useDeal } from '@/features/deals/hooks';
import { useAnalytics } from '../hooks';

/**
 * Manages deal-derived default date range and user-applied range for analytics.
 */
export function useDealAnalyticsRange(dealId: string) {
  const { data: dealData } = useDeal(dealId);
  const deal = dealData?.deal;

  const [mountNowIso] = useState(() => new Date().toISOString());
  const defaultFrom =
    deal?.goLiveAt && new Date(deal.goLiveAt) <= new Date(mountNowIso)
      ? deal.goLiveAt
      : deal?.createdAt ?? new Date(0).toISOString();
  const defaultTo =
    deal?.endAt && new Date(deal.endAt) <= new Date(mountNowIso)
      ? deal.endAt
      : mountNowIso;

  const [from, setFrom] = useState<string | undefined>(undefined);
  const [to, setTo] = useState<string | undefined>(undefined);

  const resolvedFrom = from ?? defaultFrom;
  const resolvedTo = to ?? defaultTo;

  const query = useAnalytics(dealId, resolvedFrom, resolvedTo);

  function applyRange(nextFrom: string, nextTo: string) {
    setFrom(nextFrom);
    setTo(nextTo);
  }

  return {
    deal,
    resolvedFrom,
    resolvedTo,
    applyRange,
    ...query,
  };
}
