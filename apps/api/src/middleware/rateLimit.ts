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
      const identifier = req.user?.id || req.ip || 'unknown';
      const key = `${keyPrefix}:${identifier}`;
      const now = Date.now();
      const windowStart = now - windowMs;
      const member = `${now}`;

      // Prune old entries and check current count BEFORE adding this attempt
      await redis
        .multi()
        .zremrangebyscore(key, 0, windowStart)
        .expire(key, Math.ceil(windowMs / 1000))
        .exec();

      const count = await redis.zcard(key);

      if (count >= maxRequests) {
        throw new AppError(
          ErrorCodes.RATE_LIMITED,
          'Too many requests, please try again later',
          429
        );
      }

      // Add the attempt now — remove it on success so only failures are counted
      await redis.zadd(key, now, member);

      res.on('finish', () => {
        // If the response was successful (2xx), remove this entry so it
        // doesn't count toward the failed-attempt window
        if (res.statusCode >= 200 && res.statusCode < 300) {
          redis.zrem(key, member).catch(() => {/* best effort */});
        }
      });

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
