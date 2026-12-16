import { NextFunction, Request, Response } from 'express';
import { ZodSchema } from 'zod';
import { ValidationError } from '../errors/AppError';

interface ValidationTarget {
  body?: ZodSchema;
  query?: ZodSchema;
  params?: ZodSchema;
}

export function validateRequest(schemas: ValidationTarget) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      if (schemas.params) {
        const parsed = schemas.params.safeParse(req.params);
        if (!parsed.success) {
          throw new ValidationError(
            'Invalid route parameters',
            parsed.error.issues.map((i) => ({
              field: `params.${i.path.join('.')}`,
              issue: i.message,
            })),
          );
        }
        req.params = parsed.data;
      }

      if (schemas.query) {
        const parsed = schemas.query.safeParse(req.query);
        if (!parsed.success) {
          throw new ValidationError(
            'Invalid query parameters',
            parsed.error.issues.map((i) => ({
              field: `query.${i.path.join('.')}`,
              issue: i.message,
            })),
          );
        }
        req.query = parsed.data;
      }

      if (schemas.body) {
        const parsed = schemas.body.safeParse(req.body);
        if (!parsed.success) {
          throw new ValidationError(
            'Invalid request body',
            parsed.error.issues.map((i) => ({
              field: `body.${i.path.join('.')}`,
              issue: i.message,
            })),
          );
        }
        req.body = parsed.data;
      }

      next();
    } catch (err) {
      next(err);
    }
  };
}
