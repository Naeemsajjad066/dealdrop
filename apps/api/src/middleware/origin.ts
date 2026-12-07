import { Request, Response, NextFunction } from 'express';
import { AppError, ErrorCodes } from '@dealdrop/shared';
import { getEnv } from '../env.js';

/**
 * Origin check middleware for CSRF protection.
 * Verifies the Origin header matches one of the allowed origins for
 * state-changing requests (POST, PUT, PATCH, DELETE).
 *
 * Allowed origins:
 *   - APP_ORIGIN    — the React frontend (default http://localhost:5173)
 *   - SWAGGER_ORIGIN — the Swagger UI served by the API itself
 *                      (default http://localhost:3000, set to "" to disable)
 */
export function checkOrigin(req: Request, res: Response, next: NextFunction) {
  // Safe methods never carry CSRF risk — skip the check entirely.
  if (req.method === 'GET' || req.method === 'HEAD') {
    return next();
  }

  const origin = req.get('origin');
  const env = getEnv();

  if (!origin) {
    return next(new AppError(
      ErrorCodes.FORBIDDEN,
      'Origin header is required',
      403
    ));
  }

  // Build the set of allowed origins, filtering out any empty strings.
  const allowed = [env.APP_ORIGIN, env.SWAGGER_ORIGIN].filter(Boolean);

  if (!allowed.includes(origin)) {
    return next(new AppError(
      ErrorCodes.FORBIDDEN,
      'Origin not allowed',
      403
    ));
  }

  next();
}
