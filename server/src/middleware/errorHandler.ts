import type { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import { ZodError } from 'zod';
import { ApiError, errorBody } from '../utils/http';

export interface ErrorHandlerOptions {
  /** false in tests to keep output quiet */
  log?: boolean;
}

type UnknownError = Error & {
  status?: number;
  statusCode?: number;
  code?: string | number;
  type?: string;
  expose?: boolean;
  errors?: unknown;
};

/** Final Express error handler: always answers with `{ error: { message, code?, details? } }`. */
export function errorHandler(opts: ErrorHandlerOptions = {}) {
  const log = opts.log ?? true;
  return (err: UnknownError, _req: Request, res: Response, _next: NextFunction) => {
    if (res.headersSent) return;

    if (err instanceof ApiError) {
      return res.status(err.status).json(errorBody(err));
    }

    if (err instanceof ZodError) {
      const details: Record<string, string> = {};
      for (const issue of err.issues) {
        const key = issue.path.map((p) => String(p)).join('.') || '_';
        if (!(key in details)) details[key] = issue.message;
      }
      return res.status(422).json({ error: { message: 'Validation failed', code: 'VALIDATION_ERROR', details } });
    }

    if (err instanceof multer.MulterError) {
      const tooLarge = err.code === 'LIMIT_FILE_SIZE';
      return res.status(tooLarge ? 413 : 400).json({
        error: { message: tooLarge ? 'File is too large (max 8 MB)' : `Upload failed: ${err.message}`, code: tooLarge ? 'FILE_TOO_LARGE' : 'UPLOAD_ERROR' },
      });
    }

    const status = typeof err.status === 'number' ? err.status : typeof err.statusCode === 'number' ? err.statusCode : undefined;
    const type = err.type ?? '';

    // body-parser: malformed JSON / URL-encoded bodies, payload too large, unsupported charset.
    if (type === 'entity.parse.failed') {
      return res.status(400).json({ error: { message: 'Malformed JSON body', code: 'INVALID_JSON' } });
    }
    if (type === 'entity.too.large') {
      return res.status(413).json({ error: { message: 'Request body is too large', code: 'PAYLOAD_TOO_LARGE' } });
    }
    if (type === 'encoding.unsupported') {
      return res.status(415).json({ error: { message: 'Unsupported charset', code: 'UNSUPPORTED_CHARSET' } });
    }
    if (typeof status === 'number' && status >= 400 && status < 500 && err.expose) {
      return res.status(status).json({ error: { message: err.message, code: 'BAD_REQUEST' } });
    }
    if (err instanceof SyntaxError && 'body' in err) {
      return res.status(400).json({ error: { message: 'Malformed JSON body', code: 'INVALID_JSON' } });
    }

    if (log) console.error('[error]', err);
    return res.status(500).json({ error: { message: 'Internal server error', code: 'INTERNAL_ERROR' } });
  };
}

/** JSON 404 for unknown API routes. */
export function notFoundHandler() {
  return (_req: Request, res: Response) => {
    res.status(404).json({ error: { message: 'Not found', code: 'NOT_FOUND' } });
  };
}
