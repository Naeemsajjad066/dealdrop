import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { AppError, ErrorCodes } from '@dealdrop/shared';

// Validate request body, query, or params using Zod schema
export function validate(schema: z.ZodTypeAny) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      await schema.parseAsync({
        body: req.body,
        query: req.query,
        params: req.params,
      });
      next();
    } catch (error) {
      if (error instanceof z.ZodError) {
        next(error); // Will be caught by error handler
      } else {
        next(new AppError(ErrorCodes.VALIDATION_ERROR, 'Validation failed', 400));
      }
    }
  };
}
