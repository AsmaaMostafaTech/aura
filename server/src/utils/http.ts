import type { NextFunction, Request, RequestHandler, Response } from 'express';

/** Application error carrying an HTTP status, a machine-readable code and optional field details. */
export class ApiError extends Error {
  status: number;
  code?: string;
  details?: Record<string, string>;

  constructor(status: number, message: string, code?: string, details?: Record<string, string>) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }

  static badRequest(message: string, code = 'BAD_REQUEST', details?: Record<string, string>): ApiError {
    return new ApiError(400, message, code, details);
  }
  static unauthorized(message = 'Authentication required', code = 'UNAUTHORIZED'): ApiError {
    return new ApiError(401, message, code);
  }
  static forbidden(message = 'Forbidden', code = 'FORBIDDEN'): ApiError {
    return new ApiError(403, message, code);
  }
  static notFound(message = 'Not found', code = 'NOT_FOUND'): ApiError {
    return new ApiError(404, message, code);
  }
  static conflict(message: string, code = 'CONFLICT', details?: Record<string, string>): ApiError {
    return new ApiError(409, message, code, details);
  }
  static unprocessable(message: string, code = 'VALIDATION_ERROR', details?: Record<string, string>): ApiError {
    return new ApiError(422, message, code, details);
  }
}

/** Express 5 already forwards rejected promises; this keeps handlers explicit and framework-agnostic. */
export function asyncHandler<P = unknown, Res = any, Q = Record<string, unknown>>(
  fn: (req: Request<P, Res, any, Q>, res: Response<Res>, next: NextFunction) => Promise<unknown>,
): RequestHandler<P, Res, any, Q> {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

/** Error body shape shared by every failure response. */
export function errorBody(err: ApiError): { error: { message: string; code?: string; details?: Record<string, string> } } {
  const body: { error: { message: string; code?: string; details?: Record<string, string> } } = {
    error: { message: err.message },
  };
  if (err.code) body.error.code = err.code;
  if (err.details && Object.keys(err.details).length > 0) body.error.details = err.details;
  return body;
}

/** Minimal cookie header parser (used for the Socket.IO handshake, where cookie-parser does not run). */
export function parseCookies(header: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    let value = part.slice(idx + 1).trim();
    if (value.startsWith('"') && value.endsWith('"')) value = value.slice(1, -1);
    try {
      out[key] = decodeURIComponent(value);
    } catch {
      out[key] = value;
    }
  }
  return out;
}

/** Normalises a query parameter that may arrive as `1`, `true`, `0`, `false`. */
export function queryBool(value: unknown): boolean | undefined {
  if (value === undefined) return undefined;
  if (typeof value === 'boolean') return value;
  const str = String(value).trim().toLowerCase();
  if (str === '' ) return undefined;
  return str === '1' || str === 'true' || str === 'yes' || str === 'on';
}

/** Parses a comma separated list into a trimmed, lower-cased set of values. */
export function parseCsv(value: unknown): string[] {
  if (value === undefined || value === null) return [];
  const arr = Array.isArray(value) ? value : String(value).split(',');
  return arr.map((v) => String(v).trim()).filter((v) => v.length > 0);
}
