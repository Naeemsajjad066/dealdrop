import { Request, Response, NextFunction } from 'express';
import { prisma } from '@dealdrop/db';
import { AppError, ErrorCodes } from '@dealdrop/shared';
import type { DealStatus } from '@prisma/client';

type DealIdParams = { id: string };

/**
 * Policy: Only DEAL_MANAGER and ADMIN can manage deals
 * Always use after requireAuth
 */
export function requireDealManager(req: Request, _res: Response, next: NextFunction) {
  const role = req.user!.role;
  if (role !== 'DEAL_MANAGER' && role !== 'ADMIN') {
    return next(new AppError(ErrorCodes.FORBIDDEN, 'Deal manager access required', 403));
  }
  next();
}

/**
 * Policy: User can only manage their own deals (unless ADMIN)
 * Always use after requireAuth
 * @param allowedStatuses - Optional array of statuses. If provided, also check deal is in one of these states
 */
export function requireDealOwnership(allowedStatuses?: DealStatus[]) {
  return async (req: Request<DealIdParams>, _res: Response, next: NextFunction) => {
    const dealId = req.params.id;
    const userId = req.user!.id;
    const isAdmin = req.user!.role === 'ADMIN';

    try {
      const deal = await prisma.deal.findUnique({
        where: { id: dealId },
        select: { id: true, ownerId: true, status: true },
      });

      if (!deal) {
        throw new AppError(ErrorCodes.NOT_FOUND, 'Deal not found', 404);
      }

      // Admin can manage any deal
      if (!isAdmin && deal.ownerId !== userId) {
        throw new AppError(ErrorCodes.FORBIDDEN, 'You can only manage your own deals', 403);
      }

      // Check status if specified
      if (allowedStatuses && !allowedStatuses.includes(deal.status)) {
        throw new AppError(
          ErrorCodes.INVALID_STATE,
          `Deal must be in ${allowedStatuses.join(' or ')} state`,
          400
        );
      }

      next();
    } catch (error) {
      next(error);
    }
  };
}

/**
 * State machine: Valid state transitions for deals
 */
export const DealStateTransitions: Record<DealStatus, DealStatus[]> = {
  DRAFT: ['SCHEDULED'],
  SCHEDULED: ['DRAFT', 'LIVE'], // Can unschedule back to DRAFT, or worker transitions to LIVE
  LIVE: ['SOLD_OUT', 'ENDED'], // Worker or reservation service transitions
  SOLD_OUT: ['LIVE', 'ENDED'], // Can return to LIVE if stock becomes available, or worker ends
  ENDED: [], // Terminal state
};

/**
 * Check if a state transition is valid
 */
export function isValidStateTransition(from: DealStatus, to: DealStatus): boolean {
  return DealStateTransitions[from].includes(to);
}

/**
 * States where deal fields can be edited
 * Once scheduled or live, customer-affecting fields are locked
 */
export const EDITABLE_STATES: DealStatus[] = ['DRAFT'];

/**
 * Check if deal can be edited in its current state
 */
export function canEditDeal(status: DealStatus): boolean {
  return EDITABLE_STATES.includes(status);
}
