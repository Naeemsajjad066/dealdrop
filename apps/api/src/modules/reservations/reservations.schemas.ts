import { z } from 'zod';

/**
 * Schema for creating a reservation (reserving units of a deal)
 * POST /deals/:dealId/reservations
 * Requires Idempotency-Key header
 */
export const createReservationSchema = z.object({
  params: z.object({
    dealId: z.guid(),
  }),
  body: z.object({
    quantity: z.number().int().positive(),
  }),
});

/**
 * Schema for getting a single reservation
 * GET /reservations/:id
 */
export const getReservationSchema = z.object({
  params: z.object({
    id: z.guid(),
  }),
});

/**
 * Schema for cancelling a reservation
 * POST /reservations/:id/cancel
 */
export const cancelReservationSchema = z.object({
  params: z.object({
    id: z.guid(),
  }),
});

/**
 * Schema for listing reservations
 * GET /reservations?dealId=...&status=...
 * No body/params validation â€” query filters are optional
 */
export const listReservationsSchema = z.object({
  query: z.object({
    dealId: z.guid().optional(),
    status: z.enum(['HELD', 'PAYMENT_PENDING', 'CONFIRMED', 'CANCELLED', 'EXPIRED']).optional(),
  }).optional(),
});

/**
 * Schema for getting reservation history
 * GET /reservations/:id/history
 */
export const getReservationHistorySchema = z.object({
  params: z.object({
    id: z.guid(),
  }),
});

// Infer types
export type CreateReservationInput = z.infer<typeof createReservationSchema>['body'];
export type ListReservationsQuery = z.infer<typeof listReservationsSchema>['query'];
