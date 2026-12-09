import { useCallback, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import type { FilterChip } from '@/components/ui/filter-chips';
import { PAGINATION } from '@/constants/app.constants';
import {
  MY_RESERVATIONS_TABS,
  type MyReservationsSortValue,
  type MyReservationsTabValue,
} from '@/constants/reservations.constants';
import type { Reservation } from '../api';
import { useMyReservations } from '../hooks';
import { reservationKeys } from '../keys';
import { getReferenceCode, groupReservationsByMonth } from '../utils';

function isValidTab(v: string | null): v is MyReservationsTabValue {
  return v === 'all' || v === 'active' || v === 'confirmed' || v === 'cancelled';
}

function isValidSort(v: string | null): v is MyReservationsSortValue {
  return v === 'newest' || v === 'oldest';
}

function filterByTab(reservations: Reservation[], tab: MyReservationsTabValue): Reservation[] {
  switch (tab) {
    case 'active':
      return reservations.filter(
        (r) => r.status === 'HELD' || r.status === 'PAYMENT_PENDING',
      );
    case 'confirmed':
      return reservations.filter((r) => r.status === 'CONFIRMED');
    case 'cancelled':
      return reservations.filter(
        (r) => r.status === 'CANCELLED' || r.status === 'EXPIRED',
      );
    default:
      return reservations;
  }
}

/**
 * Manages URL-synced tab, search, sort, month grouping, and Load More state for MyReservationsPage.
 */
export function useMyReservationsView() {
  const qc = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const [visibleCount, setVisibleCount] = useState<number>(
    PAGINATION.MY_RESERVATIONS_PAGE_SIZE,
  );

  const { data, isLoading, isError, error, refetch } = useMyReservations();
  const all = data?.reservations ?? [];

  const activeCount = useMemo(() => filterByTab(all, 'active').length, [all]);

  const rawTab = searchParams.get('tab');
  const tab: MyReservationsTabValue = isValidTab(rawTab)
    ? rawTab
    : activeCount > 0
      ? 'active'
      : 'all';

  const query = searchParams.get('q') ?? '';
  const rawSort = searchParams.get('sort');
  const sort: MyReservationsSortValue = isValidSort(rawSort) ? rawSort : 'newest';

  const updateParams = useCallback(
    (updates: { tab?: MyReservationsTabValue; q?: string; sort?: MyReservationsSortValue }) => {
      setVisibleCount(PAGINATION.MY_RESERVATIONS_PAGE_SIZE);
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (updates.tab !== undefined) next.set('tab', updates.tab);
          if (updates.q !== undefined) {
            if (updates.q.trim()) next.set('q', updates.q);
            else next.delete('q');
          }
          if (updates.sort !== undefined) next.set('sort', updates.sort);
          return next;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  const handleHoldExpired = useCallback(() => {
    void qc.invalidateQueries({ queryKey: reservationKeys.lists() });
  }, [qc]);

  const loadMore = useCallback(() => {
    setVisibleCount((c) => c + PAGINATION.MY_RESERVATIONS_PAGE_SIZE);
  }, []);

  const chipsWithCounts: FilterChip[] = useMemo(
    () =>
      MY_RESERVATIONS_TABS.map((chip) => ({
        ...chip,
        count:
          chip.value === 'all'
            ? all.length
            : filterByTab(all, chip.value as MyReservationsTabValue).length,
      })),
    [all],
  );

  const filtered = useMemo(() => {
    const byTab = filterByTab(all, tab);
    const trimmed = query.trim().toLowerCase().replace(/^#/, '');

    const searched = trimmed
      ? byTab.filter((r) => {
          const title = (r.deal?.title ?? '').toLowerCase();
          const ref = getReferenceCode(r.id).toLowerCase();
          const fullId = r.id.toLowerCase();
          return (
            title.includes(trimmed) ||
            ref.includes(trimmed) ||
            fullId.includes(trimmed)
          );
        })
      : byTab;

    return [...searched].sort((a, b) => {
      const aTime = new Date(a.createdAt).getTime();
      const bTime = new Date(b.createdAt).getTime();
      return sort === 'oldest' ? aTime - bTime : bTime - aTime;
    });
  }, [all, tab, query, sort]);

  const visible = useMemo(
    () => filtered.slice(0, visibleCount),
    [filtered, visibleCount],
  );

  const monthGroups = useMemo(() => groupReservationsByMonth(visible), [visible]);

  return {
    all,
    tab,
    query,
    sort,
    chipsWithCounts,
    filtered,
    visible,
    monthGroups,
    hasMore: visible.length < filtered.length,
    isLoading,
    isError,
    error,
    refetch,
    updateParams,
    handleHoldExpired,
    loadMore,
  };
}
