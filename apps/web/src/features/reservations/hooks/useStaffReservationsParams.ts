import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { PAGINATION } from '@/constants/app.constants';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import type { ReservationSortBy, ReservationSortDir } from '../keys';

export type StaffReservationTabValue =
  | 'all'
  | 'HELD'
  | 'PAYMENT_PENDING'
  | 'CONFIRMED'
  | 'CANCELLED'
  | 'EXPIRED';

function isValidTab(v: string | null): v is StaffReservationTabValue {
  return (
    v === 'all' ||
    v === 'HELD' ||
    v === 'PAYMENT_PENDING' ||
    v === 'CONFIRMED' ||
    v === 'CANCELLED' ||
    v === 'EXPIRED'
  );
}

function isValidSortBy(v: string | null): v is ReservationSortBy {
  return v === 'createdAt' || v === 'total';
}

function isValidSortDir(v: string | null): v is ReservationSortDir {
  return v === 'asc' || v === 'desc';
}

export function parseFilterIsoBound(val: string, boundary: 'start' | 'end'): string | undefined {
  if (!val) return undefined;
  if (/^\d{4}-\d{2}-\d{2}$/.test(val)) {
    const [y, m, d] = val.split('-').map(Number);
    const date =
      boundary === 'start'
        ? new Date(y, m - 1, d, 0, 0, 0, 0)
        : new Date(y, m - 1, d, 23, 59, 59, 999);
    return date.toISOString();
  }
  const parsed = new Date(val);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed.toISOString();
}

/**
 * Manages URL-synced tab, deal/scope, debounced search, date range, sort, and pagination
 * for StaffReservationsPage.
 */
export function useStaffReservationsParams() {
  const [searchParams, setSearchParams] = useSearchParams();

  const rawTab = searchParams.get('tab');
  const tab: StaffReservationTabValue = isValidTab(rawTab) ? rawTab : 'all';

  const dealIdFilter = searchParams.get('dealId') ?? '';
  const scopeAll = searchParams.get('scope') === 'all';
  const showReservations = Boolean(dealIdFilter || scopeAll);

  const urlQuery = searchParams.get('q') ?? '';
  const fromDate = searchParams.get('from') ?? '';
  const toDate = searchParams.get('to') ?? '';

  const rawSortBy = searchParams.get('sortBy');
  const sortBy: ReservationSortBy = isValidSortBy(rawSortBy) ? rawSortBy : 'createdAt';

  const rawSortDir = searchParams.get('sortDir');
  const sortDir: ReservationSortDir = isValidSortDir(rawSortDir) ? rawSortDir : 'desc';

  const rawPage = Number(searchParams.get('page'));
  const page = Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : 1;

  const [searchInput, setSearchInput] = useState(urlQuery);
  const debouncedSearch = useDebouncedValue(searchInput);

  useEffect(() => {
    setSearchInput(urlQuery);
  }, [urlQuery]);

  useEffect(() => {
    const trimmed = debouncedSearch.trim();
    if (trimmed === urlQuery) return;
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (trimmed) next.set('q', trimmed);
        else next.delete('q');
        next.set('page', '1');
        return next;
      },
      { replace: true },
    );
  }, [debouncedSearch, urlQuery, setSearchParams]);

  const updateParams = useCallback(
    (updates: {
      tab?: StaffReservationTabValue;
      dealId?: string;
      scope?: 'all' | null;
      q?: string;
      from?: string;
      to?: string;
      sortBy?: ReservationSortBy;
      sortDir?: ReservationSortDir;
      page?: number;
    }) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (updates.tab !== undefined) next.set('tab', updates.tab);
          if (updates.dealId !== undefined) {
            if (updates.dealId) {
              next.set('dealId', updates.dealId);
              next.delete('scope');
            } else {
              next.delete('dealId');
            }
          }
          if (updates.scope !== undefined) {
            if (updates.scope === 'all') {
              next.set('scope', 'all');
              next.delete('dealId');
            } else {
              next.delete('scope');
            }
          }
          if (updates.q !== undefined) {
            if (updates.q.trim()) next.set('q', updates.q.trim());
            else next.delete('q');
          }
          if (updates.from !== undefined) {
            if (updates.from) next.set('from', updates.from);
            else next.delete('from');
          }
          if (updates.to !== undefined) {
            if (updates.to) next.set('to', updates.to);
            else next.delete('to');
          }
          if (updates.sortBy !== undefined) next.set('sortBy', updates.sortBy);
          if (updates.sortDir !== undefined) next.set('sortDir', updates.sortDir);
          if (updates.page !== undefined) next.set('page', String(updates.page));
          return next;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  const returnToDealPicker = useCallback(() => {
    setSearchInput('');
    setSearchParams(new URLSearchParams(), { replace: true });
  }, [setSearchParams]);

  const clearFilters = useCallback(() => {
    setSearchInput('');
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete('q');
        next.delete('dealId');
        next.set('scope', 'all');
        next.delete('from');
        next.delete('to');
        next.set('page', '1');
        return next;
      },
      { replace: true },
    );
  }, [setSearchParams]);

  const clearSearch = useCallback(() => {
    setSearchInput('');
    updateParams({ q: '', page: 1 });
  }, [updateParams]);

  const handleSortChange = useCallback(
    (nextSortBy: ReservationSortBy) => {
      const nextDir: ReservationSortDir =
        sortBy === nextSortBy ? (sortDir === 'asc' ? 'desc' : 'asc') : 'desc';
      updateParams({ sortBy: nextSortBy, sortDir: nextDir, page: 1 });
    },
    [sortBy, sortDir, updateParams],
  );

  return {
    tab,
    dealIdFilter,
    showReservations,
    urlQuery,
    fromDate,
    toDate,
    sortBy,
    sortDir,
    page,
    pageSize: PAGINATION.STAFF_PAGE_SIZE,
    searchInput,
    setSearchInput,
    updateParams,
    returnToDealPicker,
    clearFilters,
    clearSearch,
    handleSortChange,
  };
}
