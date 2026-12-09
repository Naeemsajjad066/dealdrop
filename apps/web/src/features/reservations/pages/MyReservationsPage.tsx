/**
 * Customer: My Reservations — /my-reservations
 */
import { useState } from 'react';
import { CalendarX2, Search } from 'lucide-react';
import { Link } from 'react-router-dom';
import { SearchInput } from '@/components/common/SearchInput';
import { Button, buttonVariants } from '@/components/ui/button';
import { ErrorState } from '@/components/ui/error-state';
import { FilterChips } from '@/components/ui/filter-chips';
import { PageHeader } from '@/components/ui/page-header';
import {
  MY_RESERVATIONS_EMPTY_COPY,
  MY_RESERVATIONS_SKELETON_COUNT,
  MY_RESERVATIONS_SORT_OPTIONS,
  type MyReservationsTabValue,
} from '@/constants/reservations.constants';
import { ROUTES } from '@/constants/routes.constants';
import { cn } from '@/lib/cn';
import type { Reservation } from '../api';
import { ReservationDetailDialog } from '../components/ReservationDetailDialog';
import { ReservationRow } from '../components/ReservationRow';
import { ReservationRowSkeleton } from '../components/ReservationRowSkeleton';
import { useMyReservationsView } from '../hooks/useMyReservationsView';

export function MyReservationsPage() {
  const [selectedReservation, setSelectedReservation] = useState<Reservation | null>(null);
  const {
    all,
    tab,
    query,
    sort,
    chipsWithCounts,
    filtered,
    visible,
    monthGroups,
    hasMore,
    isLoading,
    isError,
    error,
    refetch,
    updateParams,
    handleHoldExpired,
    loadMore,
  } = useMyReservationsView();

  const hasSearch = query.trim().length > 0;
  const emptyCopy = MY_RESERVATIONS_EMPTY_COPY[tab];

  return (
    <div className="max-w-[960px] mx-auto w-full flex flex-col gap-5">
      <PageHeader
        title="My reservations"
        description="Track holds, complete payments, and review past bookings."
      />

      <FilterChips
        chips={chipsWithCounts}
        value={tab}
        onChange={(v) => updateParams({ tab: v as MyReservationsTabValue })}
      />

      {!isLoading && !isError && all.length > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
          <SearchInput
            value={query}
            onChange={(q) => updateParams({ q })}
            onClear={() => updateParams({ q: '' })}
            placeholder="Search by deal title or reference code..."
            ariaLabel="Search reservations by deal title or reference code"
            className="flex-1 min-w-0"
            inputClassName="pr-9 min-h-[44px] sm:min-h-[36px]"
          />

          <div
            role="group"
            aria-label="Sort reservations"
            className="inline-flex items-center rounded-[var(--radius-md)] border border-divider bg-surface p-0.5 shrink-0 self-start sm:self-auto"
          >
            {MY_RESERVATIONS_SORT_OPTIONS.map((opt) => {
              const active = sort === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => updateParams({ sort: opt.value })}
                  aria-pressed={active}
                  className={cn(
                    'px-3 h-8 min-h-[40px] sm:min-h-0 rounded-[var(--radius-sm)] text-xs font-medium',
                    'transition-colors duration-[var(--duration-fast)] cursor-pointer',
                    'focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)]',
                    active
                      ? 'bg-navy-700 text-bg'
                      : 'text-ink-muted hover:text-navy-700',
                  )}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {isLoading && (
        <div className="flex flex-col gap-2.5" aria-busy="true" aria-label="Loading reservations">
          {Array.from({ length: MY_RESERVATIONS_SKELETON_COUNT }).map((_, i) => (
            <ReservationRowSkeleton key={i} />
          ))}
        </div>
      )}

      {isError && !isLoading && (
        <ErrorState error={error} onRetry={() => void refetch()} className="py-12" />
      )}

      {!isLoading && !isError && filtered.length === 0 && hasSearch && (
        <div className="rounded-[var(--radius-lg)] border border-divider bg-surface px-6 py-12 flex flex-col items-center text-center">
          <div
            className="w-10 h-10 rounded-[var(--radius-md)] bg-bg-sunken border border-divider flex items-center justify-center text-ink-muted mb-3"
            aria-hidden="true"
          >
            <Search className="h-4 w-4" />
          </div>
          <h2 className="text-base font-semibold text-navy-700">No matching reservations</h2>
          <p className="mt-1 text-sm text-ink-muted max-w-md">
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

      {!isLoading && !isError && filtered.length === 0 && !hasSearch && (
        <div className="rounded-[var(--radius-lg)] border border-divider bg-surface px-6 py-12 flex flex-col items-center text-center">
          <div
            className="w-10 h-10 rounded-[var(--radius-md)] bg-bg-sunken border border-divider flex items-center justify-center text-ink-muted mb-3"
            aria-hidden="true"
          >
            <CalendarX2 className="h-4 w-4" />
          </div>
          <h2 className="text-base font-semibold text-navy-700">{emptyCopy.title}</h2>
          <p className="mt-1 text-sm text-ink-muted max-w-md">{emptyCopy.description}</p>
          {emptyCopy.cta === 'browse' ? (
            <Link
              to={ROUTES.HOME}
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

      {!isLoading && !isError && visible.length > 0 && (
        <div className="flex flex-col gap-6">
          {monthGroups.map((group) => (
            <section key={group.key} aria-label={group.label} className="flex flex-col gap-2.5">
              <h2 className="text-xs font-semibold uppercase tracking-widest text-ink-muted px-0.5">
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

          {hasMore && (
            <div className="flex flex-col items-center gap-2 pt-2">
              <p className="text-xs text-ink-muted tabular">
                Showing {visible.length} of {filtered.length} reservations
              </p>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={loadMore}
                className="min-h-[44px] sm:min-h-[36px] px-5"
              >
                Load more
              </Button>
            </div>
          )}
        </div>
      )}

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
