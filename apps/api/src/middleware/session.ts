import { Request, Response, NextFunction } from 'express';
import { createHash } from 'crypto';
import { authService } from '../modules/auth/auth.service.js';
import { AppError, ErrorCodes } from '@dealdrop/shared';

/**
 * Session middleware - loads user from session cookie
 * Does not require authentication, just loads user if session exists
 */
export async function sessionMiddleware(req: Request, res: Response, next: NextFunction) {
  try {
    const token = req.cookies.session;

    if (token) {
      const user = await authService.getUserByToken(token);
      if (user) {
        req.user = user;
        req.tokenHash = createHash('sha256').update(token).digest('hex');
      }
    }

    next();
  } catch (error) {
    // Don't fail the request if session loading fails
    // Just continue without user
    next();
  }
}

/**
 * Require authentication middleware
 * Use this to protect routes that need authentication
 */
export function requireAuth(req: Request, res: Response, next: NextFunction) {
  if (!req.user) {
    return next(new AppError(ErrorCodes.UNAUTHORIZED, 'Authentication required', 401));
  }
  next();
}

/**
 * Require specific role(s)
 * Use after requireAuth
 */
export function requireRole(...roles: string[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return next(new AppError(ErrorCodes.UNAUTHORIZED, 'Authentication required', 401));
    }

    if (!roles.includes(req.user.role)) {
      return next(new AppError(ErrorCodes.FORBIDDEN, 'Insufficient permissions', 403));
    }

    next();
  };
}
