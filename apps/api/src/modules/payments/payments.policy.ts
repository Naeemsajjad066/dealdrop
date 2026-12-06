import { Request, Response, NextFunction } from 'express';
import { prisma } from '@dealdrop/db';
import { AppError, ErrorCodes } from '@dealdrop/shared';

type ReservationIdParams = { id: string };

/**
 * Policy: Only the customer who owns the reservation can pay it
 * Always use after requireAuth
 *
 * Returns 404 (not 403) when the reservation belongs to someone else —
 * consistent with AGENTS.md: "another user's resource returns 404"
 */
export function requireReservationOwner() {
  return async (req: Request<ReservationIdParams>, _res: Response, next: NextFunction) => {
    const reservationId = req.params.id;
    const userId = req.user!.id;
    const userRole = req.user!.role;

    try {
      const reservation = await prisma.reservation.findUnique({
        where: { id: reservationId },
        select: { id: true, userId: true },
      });

      if (!reservation) {
        throw new AppError(ErrorCodes.NOT_FOUND, 'Reservation not found', 404);
      }

      // Only CUSTOMER role can pay
      if (userRole !== 'CUSTOMER') {
        throw new AppError(ErrorCodes.FORBIDDEN, 'Only customers can pay for reservations', 403);
      }

      // Must own the reservation
      if (reservation.userId !== userId) {
        throw new AppError(ErrorCodes.NOT_FOUND, 'Reservation not found', 404);
      }

      next();
    } catch (error) {
      next(error);
    }
  };
}
