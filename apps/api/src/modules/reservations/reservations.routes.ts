import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import { requireAuth } from '../../middleware/session.js';
import { checkOrigin } from '../../middleware/origin.js';
import { requireCustomer, requireReservationOwnership } from './reservations.policy.js';
import {
  createReservationSchema,
  getReservationSchema,
  getReservationHistorySchema,
  cancelReservationSchema,
  listReservationsSchema,
} from './reservations.schemas.js';
import {
  createReservation,
  listReservations,
  getReservation,
  getReservationHistory,
  cancelReservation,
} from './reservations.controller.js';

// ─── Deals-nested routes ──────────────────────────────────────────────────────
// Mounted under /deals by app.ts, so paths here are relative to /deals

export const dealsReservationRouter = Router({ mergeParams: true });

/**
 * @swagger
 * /deals/{dealId}/reservations:
 *   post:
 *     summary: Reserve units of a live deal (Customer only)
 *     description: >
 *       Atomically decrements availableStock and creates a HELD reservation.
 *       The hold expires after holdSeconds (set on the deal).
 *
 *       Per-customer limit: counts all existing HELD + PAYMENT_PENDING +
 *       CONFIRMED reservations for this user on this deal.
 *
 *       Idempotency: same key + same body returns the original 201 response
 *       without creating a duplicate reservation.
 *       Same key + different body returns 422 DUPLICATE_REQUEST.
 *     tags: [Reservations]
 *     parameters:
 *       - $ref: '#/components/parameters/DealIdInDeals'
 *       - $ref: '#/components/parameters/OriginHeader'
 *       - $ref: '#/components/parameters/IdempotencyKey'
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/CreateReservationBody'
 *     responses:
 *       201:
 *         description: Reservation created in HELD state
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 reservation:
 *                   $ref: '#/components/schemas/Reservation'
 *       400:
 *         description: Validation error or business rule violation
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *             examples:
 *               missingKey:
 *                 summary: No Idempotency-Key header
 *                 value:
 *                   error:
 *                     code: VALIDATION_ERROR
 *                     message: Idempotency-Key header is required
 *               notLive:
 *                 summary: Deal not live
 *                 value:
 *                   error:
 *                     code: DEAL_NOT_LIVE
 *                     message: Deal is not currently live
 *               soldOut:
 *                 summary: Deal sold out
 *                 value:
 *                   error:
 *                     code: SOLD_OUT
 *                     message: Deal is sold out
 *               insufficientStock:
 *                 summary: Not enough stock
 *                 value:
 *                   error:
 *                     code: INSUFFICIENT_STOCK
 *                     message: Only 2 units available
 *               limitReached:
 *                 summary: Per-customer limit hit
 *                 value:
 *                   error:
 *                     code: LIMIT_REACHED
 *                     message: Limit is 1 units per customer. You have 1, requesting 1 more.
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       403:
 *         description: Not a CUSTOMER or wrong Origin header
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *             example:
 *               error:
 *                 code: FORBIDDEN
 *                 message: Only customers can reserve deals
 *       404:
 *         $ref: '#/components/responses/NotFound'
 *       422:
 *         description: Same Idempotency-Key reused with a different request body
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *             example:
 *               error:
 *                 code: DUPLICATE_REQUEST
 *                 message: Idempotency key already used for a different request
 */
dealsReservationRouter.post(
  '/',
  requireAuth,
  checkOrigin,
  requireCustomer,
  validate(createReservationSchema),
  createReservation
);

// ─── Standalone reservation routes ───────────────────────────────────────────
// Mounted under /reservations by app.ts

export const reservationsRouter = Router();

/**
 * @swagger
 * /reservations:
 *   get:
 *     summary: List reservations (scoped by role)
 *     description: >
 *       CUSTOMER — own reservations only.
 *       DEAL_MANAGER — reservations on deals they own.
 *       ADMIN — all reservations.
 *       Results are ordered by createdAt desc. No pagination.
 *     tags: [Reservations]
 *     parameters:
 *       - name: dealId
 *         in: query
 *         required: false
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Filter by deal
 *       - name: status
 *         in: query
 *         required: false
 *         schema:
 *           $ref: '#/components/schemas/ReservationStatus'
 *         description: Filter by reservation status
 *     responses:
 *       200:
 *         description: Array of reservations (scoped to caller's role)
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 reservations:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/Reservation'
 *       400:
 *         $ref: '#/components/responses/ValidationError'
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 */
reservationsRouter.get(
  '/',
  requireAuth,
  validate(listReservationsSchema),
  listReservations
);

/**
 * @swagger
 * /reservations/{id}:
 *   get:
 *     summary: Get a single reservation by ID
 *     description: >
 *       CUSTOMER can only fetch their own reservation — another user's ID
 *       returns 404 (not 403) to avoid leaking existence.
 *       DEAL_MANAGER can fetch reservations on their own deals.
 *       ADMIN can fetch any reservation.
 *     tags: [Reservations]
 *     parameters:
 *       - $ref: '#/components/parameters/ReservationId'
 *     responses:
 *       200:
 *         description: Reservation object
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 reservation:
 *                   $ref: '#/components/schemas/Reservation'
 *       400:
 *         $ref: '#/components/responses/ValidationError'
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       404:
 *         $ref: '#/components/responses/NotFound'
 */
reservationsRouter.get(
  '/:id',
  requireAuth,
  validate(getReservationSchema),
  requireReservationOwnership(),
  getReservation
);

/**
 * @swagger
 * /reservations/{id}/history:
 *   get:
 *     summary: Get status change history for a reservation
 *     description: >
 *       Returns all status transitions for a reservation in chronological order.
 *       Same access rules as GET /reservations/:id — customer sees own only,
 *       manager sees reservations on their deals, admin sees all.
 *     tags: [Reservations]
 *     parameters:
 *       - $ref: '#/components/parameters/ReservationId'
 *     responses:
 *       200:
 *         description: Array of history events
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 history:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       id:
 *                         type: string
 *                         format: uuid
 *                       fromStatus:
 *                         $ref: '#/components/schemas/ReservationStatus'
 *                         nullable: true
 *                       toStatus:
 *                         $ref: '#/components/schemas/ReservationStatus'
 *                       actorId:
 *                         type: string
 *                         format: uuid
 *                         nullable: true
 *                       createdAt:
 *                         type: string
 *                         format: date-time
 *                       actor:
 *                         nullable: true
 *                         allOf:
 *                           - $ref: '#/components/schemas/UserRef'
 *       400:
 *         $ref: '#/components/responses/ValidationError'
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       404:
 *         $ref: '#/components/responses/NotFound'
 */
reservationsRouter.get(
  '/:id/history',
  requireAuth,
  validate(getReservationHistorySchema),
  requireReservationOwnership(),
  getReservationHistory
);

/**
 * @swagger
 * /reservations/{id}/cancel:
 *   post:
 *     summary: Cancel a HELD reservation (Customer only)
 *     description: >
 *       Returns the reserved units to the deal's availableStock.
 *       If the deal was SOLD_OUT and stock becomes > 0, the deal
 *       transitions back to LIVE automatically.
 *       Only HELD reservations can be cancelled; CONFIRMED, EXPIRED
 *       and already-CANCELLED reservations return 400 INVALID_STATE.
 *     tags: [Reservations]
 *     parameters:
 *       - $ref: '#/components/parameters/ReservationId'
 *       - $ref: '#/components/parameters/OriginHeader'
 *     responses:
 *       200:
 *         description: Reservation is now CANCELLED
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 reservation:
 *                   $ref: '#/components/schemas/Reservation'
 *       400:
 *         description: Reservation is not in HELD state
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *             example:
 *               error:
 *                 code: INVALID_STATE
 *                 message: Cannot cancel reservation in CONFIRMED state
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       403:
 *         $ref: '#/components/responses/Forbidden'
 *       404:
 *         $ref: '#/components/responses/NotFound'
 */
reservationsRouter.post(
  '/:id/cancel',
  requireAuth,
  checkOrigin,
  validate(cancelReservationSchema),
  requireReservationOwnership(),
  cancelReservation
);
