import type { Server } from 'socket.io';
import type { Env } from './config/env';
import type { Db } from './db';
import type { RateLimiters } from './middleware/rateLimit';

/** Shared dependencies handed to every route module. */
export interface AppContext {
  db: Db;
  env: Env;
  io: Server | null;
  limiters: RateLimiters;
}
