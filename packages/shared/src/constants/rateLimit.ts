/**
 * Rate limiting configurations
 */

export const RATE_LIMIT = {
  LOGIN_WINDOW_MS: 15 * 60 * 1000, // 15 minutes
  LOGIN_MAX_REQUESTS: 5,
} as const;
