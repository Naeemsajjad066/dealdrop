/**
 * Payment API function.
 * modules.md 8.2 · requirements.md 7.5
 */
import { http } from '@/api/http';
import type { components } from '@/api/schema';

export type Reservation = components['schemas']['Reservation'];

export interface PayReservationInput {
  cardNumber: string;
}

export interface PayReservationResult {
  reservation: Reservation;
}

/**
 * POST /reservations/:id/pay
 *
 * Responses mapped by the checkout state machine:
 *   200  → reservation CONFIRMED
 *   202  → reservation PAYMENT_PENDING (processing view)
 *   402 PAYMENT_FAILED  → back to HELD, inline decline message
 *   402 INVALID_CARD    → back to HELD, inline field error
 *   400 HOLD_EXPIRED    → reservation EXPIRED
 *   400 INVALID_STATE   → refetch and redirect
 *   422 DUPLICATE_REQUEST → new idempotency key, retry message
 */
export function payReservation(
  id: string,
  input: PayReservationInput,
  idempotencyKey: string,
): Promise<PayReservationResult> {
  return http.post<PayReservationResult>(
    `/reservations/${id}/pay`,
    input,
    { idempotencyKey },
  );
}
