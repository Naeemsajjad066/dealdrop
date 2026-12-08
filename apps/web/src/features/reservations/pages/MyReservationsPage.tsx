/**
 * Customer: My Reservations — /my-reservations
 *
 * Single-column compact list grouped by month, with URL-synced tab, search,
 * sort, Load More pagination, live expiry refresh, and reservation details dialog.
 */
import { useCallback, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { CalendarX2, Search, X } from 'lucide-react';
import { PageHeader } from '@/components/ui/page-header';
import { FilterChips, type FilterChip } from '@/components/ui/filter-chips';
import { ErrorState } from '@/components/ui/error-state';
import { Skeleton } from '@/components/ui/skeleton';
import { Button, buttonVariants } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/cn';
import { ReservationRow } from '../components/ReservationRow';
import { ReservationDetailDialog } from '../components/ReservationDetailDialog';
import { useMyReservations } from '../hooks';
import { reservationKeys } from '../keys';
import { getReferenceCode, groupReservationsByMonth } from '../utils';
import type { Reservation } from '../api';

// ─── Constants & types ────────────────────────────────────────────────────────

type TabValue = 'all' | 'active' | 'confirmed' | 'cancelled';
type SortValue = 'newest' | 'oldest';

const PAGE_SIZE = 15;

const TABS: FilterChip[] = [
  { value: 'all', label: 'All' },
  { value: 'active', label: 'Active' },
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'cancelled', label: 'Cancelled & expired' },
];

const TAB_EMPTY_COPY: Record<
  TabValue,
  { title: string; description: string; cta: 'browse' | 'all' }
> = {
  all: {
    title: "You haven't reserved anything yet",
    description: 'Browse live and upcoming deals to reserve units before they sell out.',
    cta: 'browse',
  },
  active: {
    title: 'No active reservations',
    description: 'Reservations waiting for payment or processing will appear here.',
    cta: 'browse',
  },
  confirmed: {
    title: 'No confirmed reservations yet',
    description: 'Completed reservations will appear here once payment succeeds.',
    cta: 'all',
  },
  cancelled: {
    title: 'No cancelled or expired reservations',
    description: 'Cancelled holds and expired reservations will appear here.',
    cta: 'all',
  },
};

function isValidTab(v: string | null): v is TabValue {
  return v === 'all' || v === 'active' || v === 'confirmed' || v === 'cancelled';
}

function isValidSort(v: string | null): v is SortValue {
  return v === 'newest' || v === 'oldest';
}

function filterByTab(reservations: Reservation[], tab: TabValue): Reservation[] {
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

// ─── Skeleton ─────────────────────────────────────────────────────────────────

function ReservationRowSkeleton() {
  return (
    <div className="rounded-xl border border-border bg-surface p-3.5 sm:p-4">
      <div className="flex flex-col sm:flex-row sm:items-center gap-3.5 sm:gap-4">
        <div className="flex items-start gap-3.5 flex-1 min-w-0">
          <Skeleton className="w-24 sm:w-28 aspect-[4/3] rounded-lg shrink-0" />
          <div className="flex-1 flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <Skeleton className="h-5 w-20 rounded" />
              <Skeleton className="h-4 w-16" />
            </div>
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-3.5 w-40" />
          </div>
        </div>
        <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 pt-2 sm:pt-0 border-t sm:border-t-0 border-border/70">
          <Skeleton className="h-5 w-20" />
          <Skeleton className="h-9 w-28 rounded-md" />
        </div>
      </div>
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export function MyReservationsPage() {
  const qc = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [selectedReservation, setSelectedReservation] = useState<Reservation | null>(null);

  const { data, isLoading, isError, error, refetch } = useMyReservations();
  const all = data?.reservations ?? [];

  const activeCount = useMemo(
    () => filterByTab(all, 'active').length,
    [all],
  );

  // URL-synced state: default to Active when it has items, otherwise All
  const rawTab = searchParams.get('tab');
  const tab: TabValue = isValidTab(rawTab)
    ? rawTab
    : activeCount > 0
      ? 'active'
      : 'all';

  const query = searchParams.get('q') ?? '';
  const rawSort = searchParams.get('sort');
  const sort: SortValue = isValidSort(rawSort) ? rawSort : 'newest';

  function updateParams(updates: { tab?: TabValue; q?: string; sort?: SortValue }) {
    setVisibleCount(PAGE_SIZE);
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);

        if (updates.tab !== undefined) {
          next.set('tab', updates.tab);
        }
        if (updates.q !== undefined) {
          if (updates.q.trim()) {
            next.set('q', updates.q);
          } else {
            next.delete('q');
          }
        }
        if (updates.sort !== undefined) {
          next.set('sort', updates.sort);
        }

        return next;
      },
      { replace: true },
    );
  }

  const handleHoldExpired = useCallback(() => {
    void qc.invalidateQueries({ queryKey: reservationKeys.lists() });
  }, [qc]);

  // Tab counts cover all reservations
  const chipsWithCounts: FilterChip[] = useMemo(
    () =>
      TABS.map((chip) => ({
        ...chip,
        count:
          chip.value === 'all'
            ? all.length
            : filterByTab(all, chip.value as TabValue).length,
      })),
    [all],
  );

  // Filter by tab + search across all reservations, then sort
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

  const monthGroups = useMemo(
    () => groupReservationsByMonth(visible),
    [visible],
  );

  const hasSearch = query.trim().length > 0;
  const emptyCopy = TAB_EMPTY_COPY[tab];

  return (
    <div className="max-w-[960px] mx-auto w-full flex flex-col gap-5">
      <PageHeader
        title="My reservations"
        description="Track holds, complete payments, and review past bookings."
      />

      {/* Tabs */}
      <FilterChips
        chips={chipsWithCounts}
        value={tab}
        onChange={(v) => updateParams({ tab: v as TabValue })}
      />

      {/* Search & Sort toolbar */}
      {!isLoading && !isError && all.length > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
          <div className="relative flex-1 min-w-0">
            <Search
              className="h-4 w-4 text-text-subtle absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <Input
              type="search"
              value={query}
              onChange={(e) => updateParams({ q: e.target.value })}
              placeholder="Search by deal title or reference code..."
              aria-label="Search reservations by deal title or reference code"
              className="pl-9 pr-9 min-h-[44px] sm:min-h-[36px]"
            />
            {hasSearch && (
              <button
                type="button"
                onClick={() => updateParams({ q: '' })}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1.5 rounded text-text-subtle hover:text-text focus-visible:outline-2 focus-visible:outline-accent"
                aria-label="Clear search"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div
            role="group"
            aria-label="Sort reservations"
            className="inline-flex items-center rounded-md border border-border bg-surface p-0.5 shrink-0 self-start sm:self-auto"
          >
            {(
              [
                { value: 'newest', label: 'Newest' },
                { value: 'oldest', label: 'Oldest' },
              ] as const
            ).map((opt) => {
              const active = sort === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => updateParams({ sort: opt.value })}
                  aria-pressed={active}
                  className={cn(
                    'px-3 h-8 min-h-[40px] sm:min-h-0 rounded text-xs font-medium transition-colors cursor-pointer',
                    'focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-2',
                    active
                      ? 'bg-ink text-ink-contrast'
                      : 'text-text-muted hover:text-text',
                  )}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Loading */}
      {isLoading && (
        <div className="flex flex-col gap-2.5" aria-busy="true" aria-label="Loading reservations">
          {Array.from({ length: 5 }).map((_, i) => (
            <ReservationRowSkeleton key={i} />
          ))}
        </div>
      )}

      {/* Error */}
      {isError && !isLoading && (
        <ErrorState error={error} onRetry={() => void refetch()} className="py-12" />
      )}

      {/* No search results */}
      {!isLoading && !isError && filtered.length === 0 && hasSearch && (
        <div className="rounded-xl border border-border bg-surface px-6 py-12 flex flex-col items-center text-center">
          <div
            className="w-10 h-10 rounded-lg bg-surface-subtle border border-border/80 flex items-center justify-center text-text-muted mb-3"
            aria-hidden="true"
          >
            <Search className="h-4 w-4" />
          </div>
          <h2 className="text-base font-semibold text-text">
            No matching reservations
          </h2>
          <p className="mt-1 text-sm text-text-muted max-w-md">
            No reservations matched &ldquo;{query.trim()}&rdquo; in this tab.
          </p>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => updateParams({ q: '' })}
            className="mt-4 min-h-[44px] sm:min-h-[34px]"
          >
            Clear search
          </Button>
        </div>
      )}

      {/* Empty tab state */}
      {!isLoading && !isError && filtered.length === 0 && !hasSearch && (
        <div className="rounded-xl border border-border bg-surface px-6 py-12 flex flex-col items-center text-center">
          <div
            className="w-10 h-10 rounded-lg bg-surface-subtle border border-border/80 flex items-center justify-center text-text-muted mb-3"
            aria-hidden="true"
          >
            <CalendarX2 className="h-4 w-4" />
          </div>
          <h2 className="text-base font-semibold text-text">{emptyCopy.title}</h2>
          <p className="mt-1 text-sm text-text-muted max-w-md">
            {emptyCopy.description}
          </p>
          {emptyCopy.cta === 'browse' ? (
            <Link
              to="/"
              className={cn(
                buttonVariants({ variant: 'secondary', size: 'sm' }),
                'mt-4 min-h-[44px] sm:min-h-[34px]',
              )}
            >
              Browse deals
            </Link>
          ) : (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => updateParams({ tab: 'all' })}
              className="mt-4 min-h-[44px] sm:min-h-[34px]"
            >
              View all reservations
            </Button>
          )}
        </div>
      )}

      {/* Month-grouped list */}
      {!isLoading && !isError && visible.length > 0 && (
        <div className="flex flex-col gap-6">
          {monthGroups.map((group) => (
            <section key={group.key} aria-label={group.label} className="flex flex-col gap-2.5">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-text-muted px-0.5">
                {group.label}
              </h2>
              <div className="flex flex-col gap-2.5">
                {group.items.map((reservation) => (
                  <ReservationRow
                    key={reservation.id}
                    reservation={reservation}
                    onViewDetails={setSelectedReservation}
                    onHoldExpired={handleHoldExpired}
                  />
                ))}
              </div>
            </section>
          ))}

          {/* Load more pagination */}
          {visible.length < filtered.length && (
            <div className="flex flex-col items-center gap-2 pt-2">
              <p className="text-xs text-text-muted tabular">
                Showing {visible.length} of {filtered.length} reservations
              </p>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
                className="min-h-[44px] sm:min-h-[36px] px-5"
              >
                Load more
              </Button>
            </div>
          )}
        </div>
      )}

      {/* Details dialog */}
      <ReservationDetailDialog
        reservation={selectedReservation}
        open={selectedReservation !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedReservation(null);
        }}
      />
    </div>
  );
}
