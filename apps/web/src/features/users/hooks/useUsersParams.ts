import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { PAGINATION, ROLES } from '@/constants/app.constants';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import type { UserRole } from '@/lib/status';
import type { UserSortBy, UserSortDir, UsersTab } from '../keys';

export type UserStatusFilter = 'all' | 'active' | 'inactive';

function isValidTab(v: string | null): v is UsersTab {
  return v === 'staff' || v === 'customers' || v === 'all';
}

function isValidRole(v: string | null): v is UserRole {
  return v === ROLES.ADMIN || v === ROLES.DEAL_MANAGER || v === ROLES.CUSTOMER;
}

function isValidStatus(v: string | null): v is UserStatusFilter {
  return v === 'all' || v === 'active' || v === 'inactive';
}

function isValidSortBy(v: string | null): v is UserSortBy {
  return v === 'name' || v === 'createdAt';
}

function isValidSortDir(v: string | null): v is UserSortDir {
  return v === 'asc' || v === 'desc';
}

/**
 * Manages URL-synced tabs, debounced search, role/status filters, sort, and page for UsersPage.
 */
export function useUsersParams() {
  const [searchParams, setSearchParams] = useSearchParams();

  const rawTab = searchParams.get('tab');
  const tab: UsersTab = isValidTab(rawTab) ? rawTab : 'staff';

  const urlQuery = searchParams.get('q') ?? '';
  const [searchInput, setSearchInput] = useState(urlQuery);
  const debouncedSearch = useDebouncedValue(searchInput);

  const rawRole = searchParams.get('role');
  const roleFilter: UserRole | 'all' = (() => {
    if (!isValidRole(rawRole)) return 'all';
    if (tab === 'staff' && rawRole === ROLES.CUSTOMER) return 'all';
    if (tab === 'customers' && rawRole !== ROLES.CUSTOMER) return 'all';
    return rawRole;
  })();

  const rawStatus = searchParams.get('status');
  const statusFilter: UserStatusFilter = isValidStatus(rawStatus) ? rawStatus : 'all';

  const rawSortBy = searchParams.get('sortBy');
  const sortBy: UserSortBy = isValidSortBy(rawSortBy) ? rawSortBy : 'createdAt';

  const rawSortDir = searchParams.get('sortDir');
  const sortDir: UserSortDir = isValidSortDir(rawSortDir) ? rawSortDir : 'desc';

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
      tab?: UsersTab;
      q?: string;
      role?: UserRole | 'all';
      status?: UserStatusFilter;
      sortBy?: UserSortBy;
      sortDir?: UserSortDir;
      page?: number;
    }) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (updates.tab !== undefined) {
            next.set('tab', updates.tab);
            const currentRole = next.get('role');
            if (updates.tab === 'customers') {
              next.delete('role');
            } else if (updates.tab === 'staff' && currentRole === ROLES.CUSTOMER) {
              next.delete('role');
            }
          }
          if (updates.q !== undefined) {
            if (updates.q.trim()) next.set('q', updates.q.trim());
            else next.delete('q');
          }
          if (updates.role !== undefined) {
            if (updates.role === 'all') next.delete('role');
            else next.set('role', updates.role);
          }
          if (updates.status !== undefined) {
            if (updates.status === 'all') next.delete('status');
            else next.set('status', updates.status);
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

  const clearFilters = useCallback(() => {
    setSearchInput('');
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete('q');
        next.delete('role');
        next.delete('status');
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
    (nextSortBy: UserSortBy) => {
      const nextDir: UserSortDir =
        sortBy === nextSortBy
          ? sortDir === 'asc'
            ? 'desc'
            : 'asc'
          : nextSortBy === 'name'
            ? 'asc'
            : 'desc';
      updateParams({ sortBy: nextSortBy, sortDir: nextDir, page: 1 });
    },
    [sortBy, sortDir, updateParams],
  );

  return {
    tab,
    urlQuery,
    searchInput,
    setSearchInput,
    roleFilter,
    statusFilter,
    sortBy,
    sortDir,
    page,
    pageSize: PAGINATION.STAFF_PAGE_SIZE,
    updateParams,
    clearFilters,
    clearSearch,
    handleSortChange,
  };
}
