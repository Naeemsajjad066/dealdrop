/**
 * Customer: My Reservations — /my-reservations
 * requirements.md 7.6 · modules.md 7.3 steps 7–9
 *
 * Tabs: All · Active (HELD + PAYMENT_PENDING) · Confirmed · Cancelled & expired
 * States: loading skeletons · empty with link to deals · error with retry · list
 */
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { PageHeader } from '@/components/ui/page-header';
import { FilterChips, type FilterChip } from '@/components/ui/filter-chips';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { ReservationCard } from '../components/ReservationCard';
import { useMyReservations } from '../hooks';
import type { Reservation } from '../api';

// ─── Filter tabs ──────────────────────────────────────────────────────────────

type TabValue = 'all' | 'active' | 'confirmed' | 'cancelled';

const TABS: FilterChip[] = [
  { value: 'all', label: 'All' },
  { value: 'active', label: 'Active' },
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'cancelled', label: 'Cancelled & expired' },
];

function filterReservations(reservations: Reservation[], tab: TabValue): Reservation[] {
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

function ReservationCardSkeleton() {
  return (
    <div className="rounded-lg border border-border bg-surface p-4 flex gap-3">
      <Skeleton className="w-16 h-16 rounded-md shrink-0" />
      <div className="flex-1 flex flex-col gap-2">
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-3 w-1/2" />
        <Skeleton className="h-3 w-1/3" />
      </div>
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export function MyReservationsPage() {
  const [tab, setTab] = useState<TabValue>('all');
  const { data, isLoading, isError, error, refetch } = useMyReservations();

  const all = data?.reservations ?? [];
  const visible = filterReservations(all, tab);

  // Inject per-tab counts into chips
  const chipsWithCounts: FilterChip[] = TABS.map((chip) => ({
    ...chip,
    count: chip.value === 'all'
      ? all.length
      : filterReservations(all, chip.value as TabValue).length,
  }));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="My reservations"
        description="All deals you have reserved."
      />

      {/* Filter tabs */}
      <FilterChips
        chips={chipsWithCounts}
        value={tab}
        onChange={(v) => setTab(v as TabValue)}
      />

      {/* Loading */}
      {isLoading && (
        <div className="flex flex-col gap-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <ReservationCardSkeleton key={i} />
          ))}
        </div>
      )}

      {/* Error */}
      {isError && !isLoading && (
        <ErrorState error={error} onRetry={() => void refetch()} className="py-12" />
      )}

      {/* Empty */}
      {!isLoading && !isError && visible.length === 0 && (
        <EmptyState
          title={
            tab === 'all'
              ? "You haven't reserved anything yet."
              : `No ${TABS.find((t) => t.value === tab)?.label.toLowerCase()} reservations.`
          }
          description={
            tab === 'all'
              ? 'Browse deals and reserve units before they sell out.'
              : undefined
          }
          action={
            tab === 'all' ? (
              <Button variant="secondary" size="sm" asChild>
                <Link to="/">Browse deals</Link>
              </Button>
            ) : undefined
          }
        />
      )}

      {/* List */}
      {!isLoading && !isError && visible.length > 0 && (
        <div className="flex flex-col gap-3">
          {visible.map((reservation) => (
            <ReservationCard key={reservation.id} reservation={reservation} />
          ))}
        </div>
      )}
    </div>
  );
}
