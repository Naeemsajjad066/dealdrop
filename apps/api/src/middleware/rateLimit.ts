import { Request, Response, NextFunction } from 'express';
import { AppError, ErrorCodes, RATE_LIMIT } from '@dealdrop/shared';
import { redis } from '../lib/redis.js';

interface RateLimitOptions {
  windowMs: number;  // Time window in milliseconds
  maxRequests: number;  // Max requests per window
  keyPrefix: string;  // Redis key prefix
}

/**
 * Rate limiting middleware using Redis
 * Uses sliding window algorithm
 */
export function rateLimit(options: RateLimitOptions) {
  const { windowMs, maxRequests, keyPrefix } = options;

  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      // Use IP address or user ID as identifier
      const identifier = req.user?.id || req.ip || 'unknown';
      const key = `${keyPrefix}:${identifier}`;
      const now = Date.now();
      const windowStart = now - windowMs;

      // Remove old entries and add current request
      await redis
        .multi()
        .zremrangebyscore(key, 0, windowStart)
        .zadd(key, now, `${now}`)
        .zcard(key)
        .expire(key, Math.ceil(windowMs / 1000))
        .exec();

      // Get request count
      const count = await redis.zcard(key);

      if (count > maxRequests) {
        throw new AppError(
          ErrorCodes.RATE_LIMITED,
          'Too many requests, please try again later',
          429
        );
      }

      next();
    } catch (error) {
      next(error);
    }
  };
}

/**
 * Login rate limiter - 5 attempts per 15 minutes
 */
export const loginRateLimit = rateLimit({
  windowMs: RATE_LIMIT.LOGIN_WINDOW_MS,
  maxRequests: RATE_LIMIT.LOGIN_MAX_REQUESTS,
  keyPrefix: 'ratelimit:login',
});
