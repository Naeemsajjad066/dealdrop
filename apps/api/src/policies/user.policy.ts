import { Request, Response, NextFunction } from 'express';
import { AppError, ErrorCodes } from '@dealdrop/shared';

/**
 * Policy: Only ADMIN can manage users
 * Always use after requireAuth
 */
export function requireAdmin(req: Request, _res: Response, next: NextFunction) {
  if (req.user!.role !== 'ADMIN') {
    return next(new AppError(ErrorCodes.FORBIDDEN, 'Admin access required', 403));
  }
  next();
}

/**
 * Policy: Admin cannot modify their own account
 * Always use after requireAuth
 */
export function requireNotSelf(req: Request, _res: Response, next: NextFunction) {
  if (req.user!.id === req.params.id) {
    return next(new AppError(ErrorCodes.FORBIDDEN, 'Cannot modify your own account', 403));
  }
  next();
}
