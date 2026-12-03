import { Request, Response, NextFunction } from 'express';
import { AppError, ErrorCodes } from '@dealdrop/shared';
import { getEnv } from '../env.js';

/**
 * Origin check middleware for CSRF protection
 * Verifies Origin header matches APP_ORIGIN for state-changing requests
 * Use on POST, PUT, PATCH, DELETE routes
 */
export function checkOrigin(req: Request, res: Response, next: NextFunction) {
  // Skip for GET and HEAD requests (safe methods)
  if (req.method === 'GET' || req.method === 'HEAD') {
    return next();
  }

  const origin = req.get('origin');
  const env = getEnv();

  if (!origin) {
    throw new AppError(
      ErrorCodes.FORBIDDEN,
      'Origin header is required',
      403
    );
  }

  // Compare origin with allowed APP_ORIGIN
  const allowedOrigin = env.APP_ORIGIN;
  if (origin !== allowedOrigin) {
    throw new AppError(
      ErrorCodes.FORBIDDEN,
      'Origin not allowed',
      403
    );
  }

  next();
}
