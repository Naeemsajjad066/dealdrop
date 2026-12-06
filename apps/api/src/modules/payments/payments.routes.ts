import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import { requireAuth } from '../../middleware/session.js';
import { checkOrigin } from '../../middleware/origin.js';
import { requireReservationOwner } from './payments.policy.js';
import { payReservationSchema } from './payments.schemas.js';
import { payReservation } from './payments.controller.js';

const router = Router({ mergeParams: true });

/**
 * @swagger
 * /reservations/{id}/pay:
 *   post:
 *     summary: Pay for a HELD reservation (Customer only)
 *     description: >
 *       Three-step flow:
 *
 *       1. Transaction 1 — claims the idempotency key, locks the reservation,
 *          validates hold hasn't expired, inserts a PENDING payment record,
 *          and sets the reservation to PAYMENT_PENDING. Stores a 202 response
 *          in the idempotency table so a crash in step 2 is recoverable.
 *
 *       2. Calls the mock payment service (POST /charges) with a
 *          PAYMENT_TIMEOUT_MS timeout (default 5 s).
 *
 *       3. Transaction 2 — applies the result:
 *          - APPROVED → reservation CONFIRMED, 200
 *          - DECLINED / INVALID_CARD + hold valid → back to HELD, 402
 *          - DECLINED / INVALID_CARD + hold expired → EXPIRED, 400
 *          - Timeout / no response → stays PAYMENT_PENDING, 202
 *            (worker resolves via GET /charges/:key every 15 s)
 *
 *       After a 402 decline the customer must use a **new** Idempotency-Key
 *       to retry; the original key is consumed.
 *
 *       Test cards:
 *       - 4242 4242 4242 4242 → APPROVED
 *       - 4000 0000 0000 0002 → DECLINED
 *       - 4000 0000 0000 0119 → timeout (hold HTTP for 15 s; API aborts at 5 s → 202)
 *       - anything else → INVALID_CARD
 *     tags: [Payments]
 *     parameters:
 *       - $ref: '#/components/parameters/ReservationId'
 *       - $ref: '#/components/parameters/OriginHeader'
 *       - $ref: '#/components/parameters/IdempotencyKey'
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/PayReservationBody'
 *     responses:
 *       200:
 *         description: Payment approved — reservation is CONFIRMED
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 reservation:
 *                   $ref: '#/components/schemas/Reservation'
 *       202:
 *         description: >
 *           Payment in progress — card timed out or mock is processing.
 *           Poll GET /reservations/{id} until status changes from PAYMENT_PENDING.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: Payment in progress
 *                 reservation:
 *                   $ref: '#/components/schemas/Reservation'
 *       400:
 *         description: Hold has expired (during or before payment)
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
 *               holdExpired:
 *                 summary: Hold expired
 *                 value:
 *                   error:
 *                     code: HOLD_EXPIRED
 *                     message: Hold has expired
 *               invalidState:
 *                 summary: Not in HELD state
 *                 value:
 *                   error:
 *                     code: INVALID_STATE
 *                     message: Cannot pay reservation in CONFIRMED state
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       402:
 *         description: Payment declined or invalid card (hold still active — retry with new key)
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *             examples:
 *               declined:
 *                 summary: Card declined
 *                 value:
 *                   error:
 *                     code: PAYMENT_FAILED
 *                     message: Payment declined — retry with a new Idempotency-Key
 *               invalidCard:
 *                 summary: Invalid card number
 *                 value:
 *                   error:
 *                     code: INVALID_CARD
 *                     message: Invalid card — retry with a new Idempotency-Key
 *       403:
 *         description: Not a CUSTOMER, wrong Origin, or reservation belongs to another user
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *             example:
 *               error:
 *                 code: FORBIDDEN
 *                 message: Only customers can pay for reservations
 *       404:
 *         $ref: '#/components/responses/NotFound'
 *       422:
 *         description: Same Idempotency-Key reused with a different body
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *             example:
 *               error:
 *                 code: DUPLICATE_REQUEST
 *                 message: Idempotency key already used for a different request
 */
router.post(
  '/:id/pay',
  requireAuth,
  checkOrigin,
  validate(payReservationSchema),
  requireReservationOwner(),
  payReservation
);

export default router;
