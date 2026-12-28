import { rateLimit, type Options } from 'express-rate-limit';
import type { Env } from '../config/env';

export interface RateLimiters {
  auth: ReturnType<typeof rateLimit>;
  assistant: ReturnType<typeof rateLimit>;
}

function limiter(options: Pick<Options, 'windowMs' | 'limit' | 'skip'>): ReturnType<typeof rateLimit> {
  return rateLimit({
    windowMs: options.windowMs,
    limit: options.limit,
    skip: options.skip,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skipSuccessfulRequests: false,
    // Respond with the shared error body shape.
    handler: (_req, res) => {
      res.status(429).json({ error: { message: 'Too many requests, please try again later', code: 'RATE_LIMITED' } });
    },
  });
}

/** auth: 20 requests / 15 min — assistant: 30 requests / 15 min (configurable, disable in tests). */
export function createRateLimiters(env: Pick<Env, 'rateLimit'>): RateLimiters {
  const disabled = !env.rateLimit.enabled;
  const skip = () => disabled;
  return {
    auth: limiter({ windowMs: env.rateLimit.authWindowMs, limit: env.rateLimit.authLimit, skip }),
    assistant: limiter({ windowMs: env.rateLimit.assistantWindowMs, limit: env.rateLimit.assistantLimit, skip }),
  };
}
