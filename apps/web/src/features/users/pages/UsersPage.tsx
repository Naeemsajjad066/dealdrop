/**
 * Admin: Users — /staff/users
 */
import { useMemo, useState } from 'react';
import { PaginationBar } from '@/components/common/PaginationBar';
import { SearchInput } from '@/components/common/SearchInput';
import { Button } from '@/components/ui/button';
import { ErrorState } from '@/components/ui/error-state';
import { FilterChips, type FilterChip } from '@/components/ui/filter-chips';
import { PageHeader } from '@/components/ui/page-header';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ROLES } from '@/constants/app.constants';
import { USER_TABS } from '@/constants/users.constants';
import { useSession } from '@/features/auth/session';
import type { UserRole } from '@/lib/status';
import { CreateStaffDialog } from '../components/CreateStaffDialog';
import { UsersTable } from '../components/UsersTable';
import { useUsers } from '../hooks';
import { useUsersParams, type UserStatusFilter } from '../hooks/useUsersParams';
import type { UsersTab } from '../keys';

export function UsersPage() {
  const { user: currentUser } = useSession();
  const [createOpen, setCreateOpen] = useState(false);

  const {
    tab,
    urlQuery,
    searchInput,
    setSearchInput,
    roleFilter,
    statusFilter,
    sortBy,
    sortDir,
    page,
    pageSize,
    updateParams,
    clearFilters,
    clearSearch,
    handleSortChange,
  } = useUsersParams();

  const { data, isLoading, isError, error, refetch } = useUsers({
    tab,
    q: urlQuery || undefined,
    role: roleFilter !== 'all' ? roleFilter : undefined,
    status: statusFilter !== 'all' ? statusFilter : undefined,
    sortBy,
    sortDir,
    page,
    limit: pageSize,
  });

  const users = data?.users ?? [];
  const pagination = data?.pagination;
  const counts = data?.counts;

  const chipsWithCounts: FilterChip[] = useMemo(
    () =>
      USER_TABS.map((chip) => ({
        ...chip,
        count: counts ? counts[chip.value as UsersTab] : undefined,
      })),
    [counts],
  );

  if (!currentUser) return null;

  const hasActiveFilters = Boolean(
    urlQuery || roleFilter !== 'all' || statusFilter !== 'all',
  );

  const total = pagination?.total ?? users.length;
  const totalPages = pagination?.totalPages ?? 1;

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

      <FilterChips
        chips={chipsWithCounts}
        value={tab}
        onChange={(v) => updateParams({ tab: v as UsersTab, page: 1 })}
      />

      <div className="flex flex-wrap items-center gap-2.5">
        <SearchInput
          value={searchInput}
          onChange={setSearchInput}
          onClear={clearSearch}
          placeholder="Search by name or email..."
          ariaLabel="Search users by name or email"
          className="flex-1 min-w-[200px] sm:max-w-xs"
        />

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
              <SelectItem value={ROLES.ADMIN}>Admin</SelectItem>
              <SelectItem value={ROLES.DEAL_MANAGER}>Manager</SelectItem>
              {tab === 'all' && <SelectItem value={ROLES.CUSTOMER}>Customer</SelectItem>}
            </SelectContent>
          </Select>
        )}

        <Select
          value={statusFilter}
          onValueChange={(v) => updateParams({ status: v as UserStatusFilter, page: 1 })}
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
            className="text-ink-muted hover:text-navy-700"
          >
            Clear filters
          </Button>
        )}
      </div>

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

      {!isLoading && !isError && (
        <PaginationBar
          page={page}
          totalPages={totalPages}
          totalItems={total}
          pageSize={pageSize}
          showPrefix={false}
          onPageChange={(nextPage) => updateParams({ page: nextPage })}
        />
      )}

      <CreateStaffDialog open={createOpen} onOpenChange={setCreateOpen} />
    </div>
  );
}
