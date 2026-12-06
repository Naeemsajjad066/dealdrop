import { Request, Response, NextFunction } from 'express';
import { createHash } from 'crypto';
import { paymentsService } from './payments.service.js';
import { AppError, ErrorCodes } from '@dealdrop/shared';

type ReservationIdParams = { id: string };

/**
 * POST /reservations/:id/pay
 * Customer pays a HELD reservation
 * Requires Idempotency-Key header
 */
export async function payReservation(
  req: Request<ReservationIdParams>,
  res: Response,
  next: NextFunction
) {
  try {
    const userId = req.user!.id;
    const idempotencyKey = req.headers['idempotency-key'] as string;

    if (!idempotencyKey) {
      throw new AppError(ErrorCodes.VALIDATION_ERROR, 'Idempotency-Key header is required', 400);
    }

    // Hash excludes cardNumber — AGENTS.md: "hash includes resource ID and body, never the card number"
    const requestHash = createHash('sha256')
      .update(JSON.stringify({ reservationId: req.params.id }))
      .digest('hex');

    const result = await paymentsService.payReservation(
      req.params.id,
      userId,
      req.body,
      idempotencyKey,
      requestHash
    );

    res.status(result.statusCode).json(result.body);
  } catch (error: any) {
    // Idempotency replay — return stored response directly
    if (error?.replayBody) {
      const status = error.statusCode ?? 200;
      return res.status(status).json(error.replayBody);
    }
    next(error);
  }
}
