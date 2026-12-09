import type { FilterChip } from '@/components/ui/filter-chips';

export type MyReservationsTabValue = 'all' | 'active' | 'confirmed' | 'cancelled';
export type MyReservationsSortValue = 'newest' | 'oldest';

export const MY_RESERVATIONS_SKELETON_COUNT = 5;

export const MY_RESERVATIONS_TABS: FilterChip[] = [
  { value: 'all', label: 'All' },
  { value: 'active', label: 'Active' },
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'cancelled', label: 'Cancelled & expired' },
];

export const MY_RESERVATIONS_SORT_OPTIONS: readonly {
  value: MyReservationsSortValue;
  label: string;
}[] = [
  { value: 'newest', label: 'Newest' },
  { value: 'oldest', label: 'Oldest' },
];

export const MY_RESERVATIONS_EMPTY_COPY: Record<
  MyReservationsTabValue,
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
