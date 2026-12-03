export class AppError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly statusCode: number = 400
  ) {
    super(message);
    this.name = 'AppError';
    Error.captureStackTrace(this, this.constructor);
  }
}

// Common error codes
export const ErrorCodes = {
  // Auth errors
  INVALID_CREDENTIALS: 'INVALID_CREDENTIALS',
  UNAUTHORIZED: 'UNAUTHORIZED',
  FORBIDDEN: 'FORBIDDEN',
  SESSION_EXPIRED: 'SESSION_EXPIRED',
  RATE_LIMITED: 'RATE_LIMITED',
  
  // Deal errors
  SOLD_OUT: 'SOLD_OUT',
  DEAL_NOT_LIVE: 'DEAL_NOT_LIVE',
  INVALID_STATE: 'INVALID_STATE',
  
  // Reservation errors
  LIMIT_REACHED: 'LIMIT_REACHED',
  HOLD_EXPIRED: 'HOLD_EXPIRED',
  INSUFFICIENT_STOCK: 'INSUFFICIENT_STOCK',
  
  // Payment errors
  PAYMENT_FAILED: 'PAYMENT_FAILED',
  INVALID_CARD: 'INVALID_CARD',
  PAYMENT_TIMEOUT: 'PAYMENT_TIMEOUT',
  
  // General errors
  NOT_FOUND: 'NOT_FOUND',
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  DUPLICATE_REQUEST: 'DUPLICATE_REQUEST',
  CONFLICT: 'CONFLICT',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
} as const;
