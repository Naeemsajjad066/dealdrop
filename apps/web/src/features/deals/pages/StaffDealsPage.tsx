/**
 * Staff: Deal List — /staff/deals
 *
 * URL-synced status tabs with server counts, All deals / My deals segmented control,
 * debounced search with clear button, sortable columns, and server-side pagination.
 */
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Search, X } from 'lucide-react';
import { PageHeader } from '@/components/ui/page-header';
import { FilterChips, type FilterChip } from '@/components/ui/filter-chips';
import { Input } from '@/components/ui/input';
import { ErrorState } from '@/components/ui/error-state';
import { Button, buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/cn';
import { useDeals } from '../hooks';
import { StaffDealsTable } from '../components/staff/StaffDealsTable';
import { useSession } from '@/features/auth/session';
import type { DealSortBy, DealSortDir } from '../keys';
import type { DealStatus } from '@/lib/status';

type TabValue = 'all' | DealStatus;
type OwnerFilter = 'all' | 'mine';

const PAGE_SIZE = 20;

const STATUS_TABS: FilterChip[] = [
  { value: 'all',       label: 'All' },
  { value: 'DRAFT',     label: 'Draft' },
  { value: 'SCHEDULED', label: 'Scheduled' },
  { value: 'LIVE',      label: 'Live' },
  { value: 'SOLD_OUT',  label: 'Sold out' },
  { value: 'ENDED',     label: 'Ended' },
];

function isValidTab(v: string | null): v is TabValue {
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

export function StaffDealsPage() {
  const { user } = useSession();
  const isManager = user?.role === 'DEAL_MANAGER';
  const [searchParams, setSearchParams] = useSearchParams();

  const rawTab = searchParams.get('tab');
  const tab: TabValue = isValidTab(rawTab) ? rawTab : 'all';

  const rawOwner = searchParams.get('owner');
  const owner: OwnerFilter =
    rawOwner === 'all' || rawOwner === 'mine'
      ? rawOwner
      : isManager
        ? 'mine'
        : 'all';

  const urlQuery = searchParams.get('q') ?? '';
  const [searchInput, setSearchInput] = useState(urlQuery);

  const rawSortBy = searchParams.get('sortBy');
  const sortBy: DealSortBy = isValidSortBy(rawSortBy) ? rawSortBy : 'createdAt';

  const rawSortDir = searchParams.get('sortDir');
  const sortDir: DealSortDir = isValidSortDir(rawSortDir) ? rawSortDir : 'desc';

  const rawPage = Number(searchParams.get('page'));
  const page = Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : 1;

  // Keep local input in sync with back/forward URL navigation
  useEffect(() => {
    setSearchInput(urlQuery);
  }, [urlQuery]);

  // Debounce search input -> URL ?q=
  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === urlQuery) return;

    const timer = setTimeout(() => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (trimmed) {
            next.set('q', trimmed);
          } else {
            next.delete('q');
          }
          next.set('page', '1');
          return next;
        },
        { replace: true },
      );
    }, 300);

    return () => clearTimeout(timer);
  }, [searchInput, urlQuery, setSearchParams]);

  function updateParams(updates: {
    tab?: TabValue;
    owner?: OwnerFilter;
    q?: string;
    sortBy?: DealSortBy;
    sortDir?: DealSortDir;
    page?: number;
  }) {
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
  }

  function handleSortChange(nextSortBy: DealSortBy) {
    const nextDir: DealSortDir =
      sortBy === nextSortBy ? (sortDir === 'asc' ? 'desc' : 'asc') : 'desc';
    updateParams({ sortBy: nextSortBy, sortDir: nextDir, page: 1 });
  }

  const { data, isLoading, isError, error, refetch } = useDeals({
    status: tab !== 'all' ? tab : undefined,
    q: urlQuery || undefined,
    owner,
    sortBy,
    sortDir,
    page,
    limit: PAGE_SIZE,
  }, { enablePolling: true });

  if (!user) return null;

  const deals = data?.deals ?? [];
  const pagination = data?.pagination;
  const counts = data?.counts;

  const chipsWithCounts: FilterChip[] = STATUS_TABS.map((chip) => ({
    ...chip,
    count: counts ? counts[chip.value as TabValue] : undefined,
  }));

  const hasSearch = urlQuery.length > 0;
  const total = pagination?.total ?? deals.length;
  const totalPages = pagination?.totalPages ?? 1;
  const startIdx = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const endIdx = Math.min(total, page * PAGE_SIZE);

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
    <Button
      type="button"
      variant="secondary"
      size="sm"
      onClick={() => {
        setSearchInput('');
        updateParams({ q: '', page: 1 });
      }}
    >
      Clear search
    </Button>
  ) : undefined;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Deals"
        description="Create and manage deals through their lifecycle."
        action={
          <Link to="/staff/deals/new" className={buttonVariants({ variant: 'primary', size: 'md' })}>
            New deal
          </Link>
        }
      />

      {/* Controls row */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <FilterChips
          chips={chipsWithCounts}
          value={tab}
          onChange={(v) => updateParams({ tab: v as TabValue, page: 1 })}
        />

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Debounced search with clear button */}
          <div className="relative flex-1 sm:flex-initial">
            <Search
              className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-text-subtle pointer-events-none"
              aria-hidden="true"
            />
            <Input
              type="search"
              placeholder="Search deals"
              aria-label="Search deals by title"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="w-full sm:w-56 pl-8 pr-8 text-sm"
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

          {/* All deals / My deals segmented control */}
          <div
            role="group"
            aria-label="Filter by deal ownership"
            className="inline-flex items-center rounded-md border border-border bg-surface p-0.5 shrink-0"
          >
            {(
              [
                { value: 'all', label: 'All deals' },
                { value: 'mine', label: 'My deals' },
              ] as const
            ).map((opt) => {
              const active = owner === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => updateParams({ owner: opt.value, page: 1 })}
                  aria-pressed={active}
                  className={cn(
                    'px-3 h-8 rounded text-xs font-medium transition-colors cursor-pointer whitespace-nowrap',
                    'focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-2',
                    active
                      ? 'bg-surface-subtle text-text font-semibold'
                      : 'text-text-muted hover:text-text',
                  )}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Error */}
      {isError && (
        <ErrorState error={error} onRetry={() => void refetch()} className="py-8" />
      )}

      {/* Table / mobile cards */}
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

      {/* Server-side pagination */}
      {!isLoading && !isError && total > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          <p className="text-xs text-text-muted tabular">
            Showing {startIdx}–{endIdx} of {total} deals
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
    </div>
  );
}
