import { Request, Response, NextFunction } from 'express';
import { createHash } from 'crypto';
import { reservationsService } from './reservations.service.js';
import { AppError, ErrorCodes } from '@dealdrop/shared';

type DealIdParams = { dealId: string };
type ReservationIdParams = { id: string };

/**
 * POST /deals/:dealId/reservations
 * Create a reservation (reserve units of a deal)
 * Requires Idempotency-Key header
 */
export async function createReservation(
  req: Request<DealIdParams>,
  res: Response,
  next: NextFunction
) {
  try {
    const userId = req.user!.id;
    const { dealId } = req.params;
    const idempotencyKey = req.headers['idempotency-key'] as string;

    if (!idempotencyKey) {
      throw new AppError(ErrorCodes.VALIDATION_ERROR, 'Idempotency-Key header is required', 400);
    }

    // Create request hash (dealId + body, never includes sensitive data)
    const requestHash = createHash('sha256')
      .update(JSON.stringify({ dealId, body: req.body }))
      .digest('hex');

    const result = await reservationsService.createReservation(
      userId,
      dealId,
      req.body,
      idempotencyKey,
      requestHash
    );

    res.status(result.statusCode).json(result.body);
  } catch (error) {
    next(error);
  }
}

/**
 * GET /reservations
 * List reservations (scoped by role)
 */
export async function listReservations(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = req.user!.id;
    const userRole = req.user!.role;

    // Pull only the validated fields — req.query is ParsedQs, not ListReservationsQuery
    const filters = {
      dealId: req.query.dealId as string | undefined,
      status: req.query.status as string | undefined,
    };

    const reservations = await reservationsService.listReservations(userId, userRole, filters);
    res.json({ reservations });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /reservations/:id
 * Get a single reservation by ID
 */
export async function getReservation(
  req: Request<ReservationIdParams>,
  res: Response,
  next: NextFunction
) {
  try {
    const reservation = await reservationsService.getReservationById(req.params.id);
    res.json({ reservation });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /reservations/:id/cancel
 * Cancel a reservation (customer cancels their HELD reservation)
 */
export async function cancelReservation(
  req: Request<ReservationIdParams>,
  res: Response,
  next: NextFunction
) {
  try {
    const userId = req.user!.id;
    const reservation = await reservationsService.cancelReservation(req.params.id, userId);
    res.json({ reservation });
  } catch (error) {
    next(error);
  }
}
