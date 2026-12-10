import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { PAGINATION, ROLES } from '@/constants/app.constants';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useSession } from '@/features/auth/session';
import type { DealStatus } from '@/lib/status';
import type { DealSortBy, DealSortDir } from '../keys';

export type StaffDealTabValue = 'all' | DealStatus;
export type DealOwnerFilter = 'all' | 'mine';

function isValidTab(v: string | null): v is StaffDealTabValue {
  return (
    v === 'all' ||
    v === 'DRAFT' ||
    v === 'SCHEDULED' ||
    v === 'LIVE' ||
    v === 'SOLD_OUT' ||
    v === 'ENDED'
  );
}

function isValidSortBy(v: string | null): v is DealSortBy {
  return v === 'schedule' || v === 'price' || v === 'stock' || v === 'createdAt';
}

function isValidSortDir(v: string | null): v is DealSortDir {
  return v === 'asc' || v === 'desc';
}

/**
 * Manages URL-synced tabs, owner filter, debounced search, sort, and page for StaffDealsPage.
 */
export function useStaffDealsParams() {
  const { user } = useSession();
  const isManager = user?.role === ROLES.DEAL_MANAGER;
  const [searchParams, setSearchParams] = useSearchParams();

  const rawTab = searchParams.get('tab');
  const tab: StaffDealTabValue = isValidTab(rawTab) ? rawTab : 'all';

  const rawOwner = searchParams.get('owner');
  const owner: DealOwnerFilter =
    rawOwner === 'all' || rawOwner === 'mine'
      ? rawOwner
      : isManager
        ? 'mine'
        : 'all';

  const urlQuery = searchParams.get('q') ?? '';
  const [searchInput, setSearchInput] = useState(urlQuery);
  const debouncedSearch = useDebouncedValue(searchInput);

  const rawSortBy = searchParams.get('sortBy');
  const sortBy: DealSortBy = isValidSortBy(rawSortBy) ? rawSortBy : 'createdAt';

  const rawSortDir = searchParams.get('sortDir');
  const sortDir: DealSortDir = isValidSortDir(rawSortDir) ? rawSortDir : 'desc';

  const rawPage = Number(searchParams.get('page'));
  const page = Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : 1;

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
      tab?: StaffDealTabValue;
      owner?: DealOwnerFilter;
      q?: string;
      sortBy?: DealSortBy;
      sortDir?: DealSortDir;
      page?: number;
    }) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (updates.tab !== undefined) next.set('tab', updates.tab);
          if (updates.owner !== undefined) next.set('owner', updates.owner);
          if (updates.q !== undefined) {
            if (updates.q.trim()) next.set('q', updates.q.trim());
            else next.delete('q');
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

  const handleSortChange = useCallback(
    (nextSortBy: DealSortBy) => {
      const nextDir: DealSortDir =
        sortBy === nextSortBy ? (sortDir === 'asc' ? 'desc' : 'asc') : 'desc';
      updateParams({ sortBy: nextSortBy, sortDir: nextDir, page: 1 });
    },
    [sortBy, sortDir, updateParams],
  );

  const clearSearch = useCallback(() => {
    setSearchInput('');
    updateParams({ q: '', page: 1 });
  }, [updateParams]);

  return {
    user,
    tab,
    owner,
    urlQuery,
    searchInput,
    setSearchInput,
    sortBy,
    sortDir,
    page,
    pageSize: PAGINATION.STAFF_PAGE_SIZE,
    updateParams,
    handleSortChange,
    clearSearch,
  };
}
