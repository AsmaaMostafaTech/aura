import type { NextFunction, Request, Response } from 'express';
import type { Db } from '../db';
import type { Env } from '../config/env';
import { ApiError, parseCookies } from '../utils/http';
import { type AuthUser, findUserById, toAuthUser, verifyToken } from '../services/auth';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      /** Authenticated user (set by requireAuth / optionalAuth). */
      user?: AuthUser;
    }
  }
}

export interface AuthContext {
  db: Db;
  env: Pick<Env, 'jwtSecret' | 'cookieName'>;
}

/** Resolves the `aura_token` cookie (or `Authorization: Bearer`) into a fresh user record — role/status always come from the DB. */
export async function resolveUser(ctx: AuthContext, req: Request): Promise<AuthUser | null> {
  const token =
    parseCookies(req.headers.cookie)[ctx.env.cookieName] ??
    (req.headers.authorization?.startsWith('Bearer ') ? req.headers.authorization.slice(7).trim() : undefined);
  if (!token) return null;
  const payload = verifyToken(token, ctx.env);
  if (!payload) return null;
  const row = await findUserById(ctx.db, payload.sub);
  return row ? toAuthUser(row) : null;
}

/** 401 when no valid session is present. */
export function requireAuth(ctx: AuthContext) {
  return async (req: Request, _res: Response, next: NextFunction) => {
    try {
      const user = await resolveUser(ctx, req);
      if (!user) return next(ApiError.unauthorized());
      if (user.status === 'blocked') return next(ApiError.forbidden('This account has been blocked', 'ACCOUNT_BLOCKED'));
      req.user = user;
      next();
    } catch (err) {
      next(err);
    }
  };
}

/** Attaches `req.user` when a valid session exists; never fails. */
export function optionalAuth(ctx: AuthContext) {
  return async (req: Request, _res: Response, next: NextFunction) => {
    try {
      req.user = (await resolveUser(ctx, req)) ?? undefined;
    } catch {
      req.user = undefined;
    }
    next();
  };
}

/** Requires `req.user` with role admin or superadmin (run after requireAuth). */
export function requireAdmin() {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) return next(ApiError.unauthorized());
    if (!isAdmin(req.user)) return next(ApiError.forbidden('Administrator access required', 'ADMIN_REQUIRED'));
    next();
  };
}

/** Requires `req.user` with role superadmin (run after requireAuth). */
export function requireSuperadmin() {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) return next(ApiError.unauthorized());
    if (req.user.role !== 'superadmin') return next(ApiError.forbidden('Superadmin access required', 'SUPERADMIN_REQUIRED'));
    next();
  };
}

export function isAdmin(user: AuthUser | undefined): boolean {
  return Boolean(user && (user.role === 'admin' || user.role === 'superadmin'));
}
