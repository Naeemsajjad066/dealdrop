import { Request, Response, NextFunction } from 'express';
import { prisma } from '@dealdrop/db';
import { AppError, ErrorCodes } from '@dealdrop/shared';

type ReservationIdParams = { id: string };

/**
 * Policy: Only CUSTOMER role can create reservations
 * Always use after requireAuth
 */
export function requireCustomer(req: Request, _res: Response, next: NextFunction) {
  const role = req.user!.role;
  if (role !== 'CUSTOMER') {
    return next(new AppError(ErrorCodes.FORBIDDEN, 'Only customers can reserve deals', 403));
  }
  next();
}

/**
 * Policy: User can only manage their own reservations (unless ADMIN or deal owner)
 * Always use after requireAuth
 * 
 * Access rules:
 * - Customer: can only access their own reservations
 * - Deal Manager: can access reservations on their own deals
 * - Admin: can access any reservation
 */
export function requireReservationOwnership() {
  return async (req: Request<ReservationIdParams>, _res: Response, next: NextFunction) => {
    const reservationId = req.params.id;
    const userId = req.user!.id;
    const userRole = req.user!.role;

    try {
      const reservation = await prisma.reservation.findUnique({
        where: { id: reservationId },
        select: { 
          id: true, 
          userId: true,
          deal: {
            select: {
              id: true,
              ownerId: true,
            },
          },
        },
      });

      if (!reservation) {
        throw new AppError(ErrorCodes.NOT_FOUND, 'Reservation not found', 404);
      }

      // Admin can access any reservation
      if (userRole === 'ADMIN') {
        return next();
      }

      // Deal owner (Manager) can access reservations on their deals
      if (userRole === 'DEAL_MANAGER' && reservation.deal.ownerId === userId) {
        return next();
      }

      // Customer can only access their own reservations
      if (reservation.userId !== userId) {
        throw new AppError(ErrorCodes.NOT_FOUND, 'Reservation not found', 404);
      }

      next();
    } catch (error) {
      next(error);
    }
  };
}
