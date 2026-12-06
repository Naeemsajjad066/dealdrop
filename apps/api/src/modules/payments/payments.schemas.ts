import { z } from 'zod';

/**
 * Schema for paying a reservation
 * POST /reservations/:id/pay
 * Requires Idempotency-Key header
 *
 * cardNumber is optional — required in normal mode,
 * omitted only when LOAD_TEST_MODE=true
 */
export const payReservationSchema = z.object({
  params: z.object({
    id: z.string().uuid(),
  }),
  body: z.object({
    cardNumber: z.string().optional(),
  }),
});

export type PayReservationInput = z.infer<typeof payReservationSchema>['body'];
