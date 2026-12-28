import type { NextFunction, Request, Response } from 'express';
import type { ZodType } from 'zod';
import { ApiError } from '../utils/http';

/** Flattens zod issues into `{ "items.0.productId": "Required" }` (422 details). */
export function zodDetails(error: { issues: { path: PropertyKey[]; message: string }[] }): Record<string, string> {
  const details: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.map((p) => String(p)).join('.') || '_';
    if (!(key in details)) details[key] = issue.message;
  }
  return details;
}

export function validationError(error: { issues: { path: PropertyKey[]; message: string }[] }, message = 'Validation failed'): ApiError {
  return ApiError.unprocessable(message, 'VALIDATION_ERROR', zodDetails(error));
}

type Parser<T> = ZodType<T, any, any>;

/** Validates `req.body` (422 with field details on failure) and replaces it with the parsed value. */
export function validateBody<T>(schema: Parser<T>) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.body ?? {});
    if (!result.success) return next(validationError(result.error));
    req.body = result.data;
    next();
  };
}

/** Validates `req.query` (422 with field details on failure); the parsed value is exposed as `res.locals.query`. */
export function validateQuery<T>(schema: Parser<T>) {
  return (req: Request, res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.query ?? {});
    if (!result.success) return next(validationError(result.error));
    res.locals.query = result.data;
    next();
  };
}

/** Validates route params; the parsed value is exposed as `res.locals.params`. */
export function validateParams<T>(schema: Parser<T>) {
  return (req: Request, res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.params ?? {});
    if (!result.success) return next(validationError(result.error));
    res.locals.params = result.data;
    next();
  };
}

/** Typed accessor for the parsed query. */
export function parsedQuery<T>(res: Response): T {
  return res.locals.query as T;
}

/** Typed accessor for the parsed params. */
export function parsedParams<T>(res: Response): T {
  return res.locals.params as T;
}
