/**
 * Admin: Users — /staff/users
 *
 * Tabs with counts (Staff default, Customers, All), debounced search,
 * tab-aware role filter, status filter, Clear filters, server pagination & sort,
 * URL-synced state.
 */
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Search, X } from 'lucide-react';
import { PageHeader } from '@/components/ui/page-header';
import { FilterChips, type FilterChip } from '@/components/ui/filter-chips';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { ErrorState } from '@/components/ui/error-state';
import {
  Select, SelectTrigger, SelectValue, SelectContent, SelectItem,
} from '@/components/ui/select';
import { UsersTable } from '../components/UsersTable';
import { CreateStaffDialog } from '../components/CreateStaffDialog';
import { useUsers } from '../hooks';
import { useSession } from '@/features/auth/session';
import type { UserSortBy, UserSortDir, UsersTab } from '../keys';
import type { components } from '@/api/schema';

type UserRole = components['schemas']['User']['role'];
type StatusFilter = 'all' | 'active' | 'inactive';

const PAGE_SIZE = 20;

const TABS: FilterChip[] = [
  { value: 'staff', label: 'Staff' },
  { value: 'customers', label: 'Customers' },
  { value: 'all', label: 'All' },
];

function isValidTab(v: string | null): v is UsersTab {
  return v === 'staff' || v === 'customers' || v === 'all';
}

function isValidRole(v: string | null): v is UserRole {
  return v === 'ADMIN' || v === 'DEAL_MANAGER' || v === 'CUSTOMER';
}

function isValidStatus(v: string | null): v is StatusFilter {
  return v === 'all' || v === 'active' || v === 'inactive';
}

function isValidSortBy(v: string | null): v is UserSortBy {
  return v === 'name' || v === 'createdAt';
}

function isValidSortDir(v: string | null): v is UserSortDir {
  return v === 'asc' || v === 'desc';
}

export function UsersPage() {
  const { user: currentUser } = useSession();
  const [searchParams, setSearchParams] = useSearchParams();
  const [createOpen, setCreateOpen] = useState(false);

  const rawTab = searchParams.get('tab');
  const tab: UsersTab = isValidTab(rawTab) ? rawTab : 'staff';

  const urlQuery = searchParams.get('q') ?? '';
  const [searchInput, setSearchInput] = useState(urlQuery);

  const rawRole = searchParams.get('role');
  // Prevent conflicting role options for the active tab
  const roleFilter: UserRole | 'all' = (() => {
    if (!isValidRole(rawRole)) return 'all';
    if (tab === 'staff' && rawRole === 'CUSTOMER') return 'all';
    if (tab === 'customers' && rawRole !== 'CUSTOMER') return 'all';
    return rawRole;
  })();

  const rawStatus = searchParams.get('status');
  const statusFilter: StatusFilter = isValidStatus(rawStatus) ? rawStatus : 'all';

  const rawSortBy = searchParams.get('sortBy');
  const sortBy: UserSortBy = isValidSortBy(rawSortBy) ? rawSortBy : 'createdAt';

  const rawSortDir = searchParams.get('sortDir');
  const sortDir: UserSortDir = isValidSortDir(rawSortDir) ? rawSortDir : 'desc';

  const rawPage = Number(searchParams.get('page'));
  const page = Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : 1;

  useEffect(() => {
    setSearchInput(urlQuery);
  }, [urlQuery]);

  // Debounce search -> URL ?q=
  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === urlQuery) return;

    const timer = setTimeout(() => {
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
    }, 300);

    return () => clearTimeout(timer);
  }, [searchInput, urlQuery, setSearchParams]);

  function updateParams(updates: {
    tab?: UsersTab;
    q?: string;
    role?: UserRole | 'all';
    status?: StatusFilter;
    sortBy?: UserSortBy;
    sortDir?: UserSortDir;
    page?: number;
  }) {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (updates.tab !== undefined) {
          next.set('tab', updates.tab);
          // Clear conflicting role filter when switching tabs
          const currentRole = next.get('role');
          if (updates.tab === 'customers') {
            next.delete('role');
          } else if (updates.tab === 'staff' && currentRole === 'CUSTOMER') {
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
  }

  function clearFilters() {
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
  }

  function handleSortChange(nextSortBy: UserSortBy) {
    const nextDir: UserSortDir =
      sortBy === nextSortBy
        ? sortDir === 'asc'
          ? 'desc'
          : 'asc'
        : nextSortBy === 'name'
          ? 'asc'
          : 'desc';
    updateParams({ sortBy: nextSortBy, sortDir: nextDir, page: 1 });
  }

  const { data, isLoading, isError, error, refetch } = useUsers({
    tab,
    q: urlQuery || undefined,
    role: roleFilter !== 'all' ? roleFilter : undefined,
    status: statusFilter !== 'all' ? statusFilter : undefined,
    sortBy,
    sortDir,
    page,
    limit: PAGE_SIZE,
  });

  if (!currentUser) return null;

  const users = data?.users ?? [];
  const pagination = data?.pagination;
  const counts = data?.counts;

  const chipsWithCounts: FilterChip[] = TABS.map((chip) => ({
    ...chip,
    count: counts ? counts[chip.value as UsersTab] : undefined,
  }));

  const hasActiveFilters = Boolean(
    urlQuery || roleFilter !== 'all' || statusFilter !== 'all',
  );

  const total = pagination?.total ?? users.length;
  const totalPages = pagination?.totalPages ?? 1;
  const startIdx = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const endIdx = Math.min(total, page * PAGE_SIZE);

  const emptyTitle = hasActiveFilters
    ? 'No matching users'
    : tab === 'staff'
      ? 'No staff accounts found.'
      : tab === 'customers'
        ? 'No customer accounts found.'
        : 'No users found.';

  const emptyDescription = hasActiveFilters
    ? 'Try adjusting or clearing your search or filters.'
    : tab === 'staff'
      ? 'Create a manager or admin account to get started.'
      : undefined;

  const emptyAction = hasActiveFilters ? (
    <Button type="button" variant="secondary" size="sm" onClick={clearFilters}>
      Clear filters
    </Button>
  ) : undefined;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Users"
        description="Manage accounts, roles and access."
        action={
          <Button variant="primary" size="md" onClick={() => setCreateOpen(true)}>
            Create staff account
          </Button>
        }
      />

      {/* Tabs */}
      <FilterChips
        chips={chipsWithCounts}
        value={tab}
        onChange={(v) => updateParams({ tab: v as UsersTab, page: 1 })}
      />

      {/* Search & filters */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[200px] sm:max-w-xs">
          <Search
            className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-text-subtle pointer-events-none"
            aria-hidden="true"
          />
          <Input
            type="search"
            placeholder="Search by name or email..."
            aria-label="Search users by name or email"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            className="pl-8 pr-8 text-sm"
          />
          {searchInput && (
            <button
              type="button"
              onClick={() => {
                setSearchInput('');
                updateParams({ q: '', page: 1 });
              }}
              aria-label="Clear search"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1 rounded text-text-subtle hover:text-text focus-visible:outline-2 focus-visible:outline-accent"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Role filter — hidden on Customers tab since only Customer applies */}
        {tab !== 'customers' && (
          <Select
            value={roleFilter}
            onValueChange={(v) => updateParams({ role: v as UserRole | 'all', page: 1 })}
          >
            <SelectTrigger className="h-9 text-xs w-40" aria-label="Filter by role">
              <SelectValue placeholder="All roles" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">
                {tab === 'staff' ? 'All staff roles' : 'All roles'}
              </SelectItem>
              <SelectItem value="ADMIN">Admin</SelectItem>
              <SelectItem value="DEAL_MANAGER">Manager</SelectItem>
              {tab === 'all' && <SelectItem value="CUSTOMER">Customer</SelectItem>}
            </SelectContent>
          </Select>
        )}

        {/* Status filter */}
        <Select
          value={statusFilter}
          onValueChange={(v) => updateParams({ status: v as StatusFilter, page: 1 })}
        >
          <SelectTrigger className="h-9 text-xs w-36" aria-label="Filter by status">
            <SelectValue placeholder="All statuses" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="inactive">Inactive</SelectItem>
          </SelectContent>
        </Select>

        {hasActiveFilters && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={clearFilters}
            className="text-text-muted hover:text-text"
          >
            Clear filters
          </Button>
        )}
      </div>

      {/* Table / mobile cards / error */}
      {isError ? (
        <ErrorState error={error} onRetry={() => void refetch()} className="py-8" />
      ) : (
        <UsersTable
          users={users}
          currentUser={currentUser}
          loading={isLoading}
          sortBy={sortBy}
          sortDir={sortDir}
          onSortChange={handleSortChange}
          emptyTitle={emptyTitle}
          emptyDescription={emptyDescription}
          emptyAction={emptyAction}
        />
      )}

      {/* Server-side pagination */}
      {!isLoading && !isError && total > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          <p className="text-xs text-text-muted tabular">
            {startIdx}–{endIdx} of {total}
          </p>

          {totalPages > 1 && (
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={page <= 1}
                onClick={() => updateParams({ page: page - 1 })}
                className="gap-1"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Previous
              </Button>
              <span className="text-xs text-text-muted tabular px-1">
                Page {page} of {totalPages}
              </span>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => updateParams({ page: page + 1 })}
                className="gap-1"
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          )}
        </div>
      )}

      <CreateStaffDialog open={createOpen} onOpenChange={setCreateOpen} />
    </div>
  );
}
