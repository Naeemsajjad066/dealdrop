/**
 * Reservation query key factory.
 * requirements.md 7.4, 7.6 · modules.md 7.1
 */

export type ReservationSortBy = 'createdAt' | 'total';
export type ReservationSortDir = 'asc' | 'desc';

export interface ReservationListFilters {
  dealId?: string;
  status?: string;
  q?: string;
  from?: string;
  to?: string;
  sortBy?: ReservationSortBy;
  sortDir?: ReservationSortDir;
  page?: number;
  limit?: number;
}

export const reservationKeys = {
  all: ['reservations'] as const,
  lists: () => ['reservations', 'list'] as const,
  list: (filters: ReservationListFilters = {}) =>
    ['reservations', 'list', filters] as const,
  details: () => ['reservations', 'detail'] as const,
  detail: (id: string) => ['reservations', 'detail', id] as const,
  history: (id: string) => ['reservations', 'history', id] as const,
};
