import { Request, Response, NextFunction } from 'express';
import { AppError } from '@dealdrop/shared';
import { logger } from './logger.js';
import { z } from 'zod';

// Standard error response shape
interface ErrorResponse {
  error: {
    code: string;
    message: string;
  };
}

// Global error handler middleware
export function errorHandler(
  err: Error,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  const requestId = req.requestId;

  // Handle AppError (our custom errors)
  if (err instanceof AppError) {
    const response: ErrorResponse = {
      error: {
        code: err.code,
        message: err.message,
      },
    };

    logger.warn({
      requestId,
      code: err.code,
      message: err.message,
      statusCode: err.statusCode,
    });

    res.status(err.statusCode).json(response);
    return;
  }

  // Handle Zod validation errors
  if (err instanceof z.ZodError) {
    const response: ErrorResponse = {
      error: {
        code: 'VALIDATION_ERROR',
        message: err.issues.map(e => `${e.path.join('.')}: ${e.message}`).join(', '),
      },
    };

    logger.warn({
      requestId,
      code: 'VALIDATION_ERROR',
      issues: err.issues,
    });

    res.status(400).json(response);
    return;
  }

  // Handle unexpected errors
  logger.error('Unhandled error', {
    requestId,
    error: err.message,
    stack: err.stack,
  });

  const response: ErrorResponse = {
    error: {
      code: 'INTERNAL_ERROR',
      message: process.env.NODE_ENV === 'production' 
        ? 'An unexpected error occurred' 
        : err.message,
    },
  };

  res.status(500).json(response);
}

// 404 handler for undefined routes
export function notFoundHandler(req: Request, res: Response): void {
  const response: ErrorResponse = {
    error: {
      code: 'NOT_FOUND',
      message: `Route ${req.method} ${req.path} not found`,
    },
  };

  logger.warn("Route not found",{
    requestId: req.requestId,
    method: req.method,
    path: req.path,
  });

  res.status(404).json(response);
}
