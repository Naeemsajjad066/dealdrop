/**
 * Staff: Deal List — /staff/deals
 */
import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { PaginationBar } from '@/components/common/PaginationBar';
import { SearchInput } from '@/components/common/SearchInput';
import { Button, buttonVariants } from '@/components/ui/button';
import { ErrorState } from '@/components/ui/error-state';
import { FilterChips, type FilterChip } from '@/components/ui/filter-chips';
import { PageHeader } from '@/components/ui/page-header';
import { ROUTES } from '@/constants/routes.constants';
import { cn } from '@/lib/cn';
import { StaffDealsTable } from '../components/staff/StaffDealsTable';
import { useDeals } from '../hooks';
import { type StaffDealTabValue, useStaffDealsParams } from '../hooks/useStaffDealsParams';

const STATUS_TABS: FilterChip[] = [
  { value: 'all', label: 'All' },
  { value: 'DRAFT', label: 'Draft' },
  { value: 'SCHEDULED', label: 'Scheduled' },
  { value: 'LIVE', label: 'Live' },
  { value: 'SOLD_OUT', label: 'Sold out' },
  { value: 'ENDED', label: 'Ended' },
];

const OWNER_OPTIONS = [
  { value: 'all', label: 'All deals' },
  { value: 'mine', label: 'My deals' },
] as const;

export function StaffDealsPage() {
  const {
    user,
    tab,
    owner,
    urlQuery,
    searchInput,
    setSearchInput,
    sortBy,
    sortDir,
    page,
    pageSize,
    updateParams,
    handleSortChange,
    clearSearch,
  } = useStaffDealsParams();

  const { data, isLoading, isError, error, refetch } = useDeals(
    {
      status: tab !== 'all' ? tab : undefined,
      q: urlQuery || undefined,
      owner,
      sortBy,
      sortDir,
      page,
      limit: pageSize,
    },
    { enablePolling: true },
  );

  const deals = data?.deals ?? [];
  const pagination = data?.pagination;
  const counts = data?.counts;

  const chipsWithCounts: FilterChip[] = useMemo(
    () =>
      STATUS_TABS.map((chip) => ({
        ...chip,
        count: counts ? counts[chip.value as StaffDealTabValue] : undefined,
      })),
    [counts],
  );

  if (!user) return null;

  const hasSearch = urlQuery.length > 0;
  const total = pagination?.total ?? deals.length;
  const totalPages = pagination?.totalPages ?? 1;

  const emptyTitle = hasSearch
    ? 'No matching deals'
    : tab === 'all'
      ? 'No deals found.'
      : `No ${STATUS_TABS.find((t) => t.value === tab)?.label.toLowerCase()} deals.`;

  const emptyDescription = hasSearch
    ? `No deals matched "${urlQuery}".`
    : tab === 'all'
      ? 'Create your first deal to get started.'
      : undefined;

  const emptyAction = hasSearch ? (
    <Button type="button" variant="secondary" size="sm" onClick={clearSearch}>
      Clear search
    </Button>
  ) : undefined;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Deals"
        description="Create and manage deals through their lifecycle."
        action={
          <Link to={ROUTES.STAFF_DEAL_NEW} className={buttonVariants({ variant: 'primary', size: 'md' })}>
            New deal
          </Link>
        }
      />

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <FilterChips
          chips={chipsWithCounts}
          value={tab}
          onChange={(v) => updateParams({ tab: v as StaffDealTabValue, page: 1 })}
        />

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <SearchInput
            value={searchInput}
            onChange={setSearchInput}
            onClear={clearSearch}
            placeholder="Search deals"
            ariaLabel="Search deals by title"
            className="flex-1 sm:flex-initial"
            inputClassName="w-full sm:w-56"
          />

          <div
            role="group"
            aria-label="Filter by deal ownership"
            className="inline-flex items-center rounded-[var(--radius-md)] border border-divider bg-surface p-0.5 shrink-0"
          >
            {OWNER_OPTIONS.map((opt) => {
              const active = owner === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => updateParams({ owner: opt.value, page: 1 })}
                  aria-pressed={active}
                  className={cn(
                    'px-3 h-8 rounded-[var(--radius-sm)] text-xs font-medium',
                    'transition-colors duration-[var(--duration-fast)] cursor-pointer whitespace-nowrap',
                    'focus-visible:relative focus-visible:z-10 focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)]',
                    active
                      ? 'bg-navy-700 text-on-navy font-semibold'
                      : 'text-ink-muted hover:text-text-strong',
                  )}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {isError && (
        <ErrorState error={error} onRetry={() => void refetch()} className="py-8" />
      )}

      {!isError && (
        <StaffDealsTable
          deals={deals}
          user={user}
          loading={isLoading}
          hideOwner={owner === 'mine'}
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
          itemLabel="deals"
          onPageChange={(nextPage) => updateParams({ page: nextPage })}
        />
      )}
    </div>
  );
}
