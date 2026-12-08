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

    res.status(result!.statusCode).json(result!.body);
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

    const filters = {
      dealId: req.query.dealId as string | undefined,
      status: req.query.status as 'HELD' | 'PAYMENT_PENDING' | 'CONFIRMED' | 'CANCELLED' | 'EXPIRED' | undefined,
      q: typeof req.query.q === 'string' ? req.query.q : undefined,
      from: typeof req.query.from === 'string' ? req.query.from : undefined,
      to: typeof req.query.to === 'string' ? req.query.to : undefined,
      sortBy: req.query.sortBy as 'createdAt' | 'total' | undefined,
      sortDir: req.query.sortDir as 'asc' | 'desc' | undefined,
      page: req.query.page ? Number(req.query.page) : undefined,
      limit: req.query.limit ? Number(req.query.limit) : undefined,
    };

    const result = await reservationsService.listReservations(userId, userRole, filters);
    res.json(result);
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
 * GET /reservations/:id/history
 * Get status change history for a reservation
 */
export async function getReservationHistory(
  req: Request<ReservationIdParams>,
  res: Response,
  next: NextFunction
) {
  try {
    const history = await reservationsService.getReservationHistory(req.params.id);
    res.json({ history });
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
