/**
 * Public surface of the reservations feature.
 * Import from here in other features (e.g. DealDetailPage, router).
 */

// API
export type { Reservation, ReservationHistoryEntry, CreateReservationInput } from './api';
export {
  listReservations,
  getReservation,
  createReservation,
  cancelReservation,
  getReservationHistory,
} from './api';

// Keys
export { reservationKeys } from './keys';
export type { ReservationListFilters } from './keys';

// Schemas
export { reserveSchema } from './schemas';
export type { ReserveFormValues } from './schemas';

// Usage helpers
export { computeUsage, maxQuantity } from './usage';

// Hooks
export {
  useMyReservations,
  useReservation,
  useReservationHistory,
  useReserveMutation,
  useCancelMutation,
} from './hooks';

// Components
export { ReservePanel } from './components/ReservePanel';
export { HoldCountdown } from './components/HoldCountdown';
export { CancelReservationDialog } from './components/CancelReservationDialog';
export { ReservationCard } from './components/ReservationCard';
export { ReservationRow } from './components/ReservationRow';
export { ReservationDetailDialog } from './components/ReservationDetailDialog';
export { ReservationHistory } from './components/ReservationHistory';

// Pages
export { MyReservationsPage } from './pages/MyReservationsPage';
