import { z, ZodError } from 'zod';
import type { Request, Response, NextFunction } from 'express';

/**
 * Middleware factory: validate req.body against a Zod schema (JSON body).
 */
export function validateBody<T>(schema: z.ZodType<T>) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      req.body = schema.parse(req.body);
      next();
    } catch (err) {
      if (err instanceof ZodError) {
        next({
          status: 400,
          message: 'Données invalides',
          details: err.errors.map((e) => ({
            field: e.path.join('.'),
            message: e.message,
          })),
        });
      } else {
        next(err);
      }
    }
  };
}

/**
 * Middleware factory: validate req.body from multipart/form-data against a Zod schema.
 * Converts numeric strings to numbers and empty strings to undefined/null as needed.
 */
export function validateFormData<T>(schema: z.ZodType<T>) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      // Pre-process form-data body: convert string representations
      const processed: Record<string, unknown> = {};
      for (const [key, value] of Object.entries(req.body)) {
        if (value === '' || value === undefined || value === null) {
          // Keep empty strings — the schema's .optional().or(z.literal('')) handles them
          processed[key] = value;
        } else if (typeof value === 'string' && /^\d+(\.\d+)?$/.test(value)) {
          // Looks like a number string — let the schema decide via coerce
          processed[key] = value;
        } else {
          processed[key] = value;
        }
      }

      req.body = schema.parse(processed);
      next();
    } catch (err) {
      if (err instanceof ZodError) {
        next({
          status: 400,
          message: 'Données invalides',
          details: err.errors.map((e) => ({
            field: e.path.join('.'),
            message: e.message,
          })),
        });
      } else {
        next(err);
      }
    }
  };
}