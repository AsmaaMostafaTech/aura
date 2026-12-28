import { Router } from 'express';
import { z } from 'zod';
import type { AppContext } from '../context';
import { asyncHandler } from '../utils/http';
import { validateBody } from '../middleware/validate';
import { optionalAuth, requireAuth } from '../middleware/auth';
import {
  clearAuthCookie,
  findUserById,
  issueSession,
  loginWithEmail,
  registerLocalUser,
  requestPasswordReset,
  resetPassword,
  toPublicUser,
  updateProfile,
} from '../services/auth';
import { buildAuthUrl, exchangeGoogleCode, findOrCreateGoogleUser, googleEnabled } from '../services/google';
import { ApiError } from '../utils/http';

const name = z.string().trim().min(2, 'Name must be at least 2 characters').max(120);
const email = z.email('Enter a valid email address').max(255);
const password = z.string().min(8, 'Password must be at least 8 characters').max(128);

export const signupSchema = z.object({ name, email, password });
export const loginSchema = z.object({ email: z.string().min(1, 'Email is required'), password: z.string().min(1, 'Password is required') });
export const profileSchema = z.object({
  name: name.optional(),
  phone: z.string().trim().max(40).nullable().optional(),
  currentPassword: z.string().max(128).optional(),
  newPassword: password.optional(),
});
export const forgotSchema = z.object({ email: z.string().min(1, 'Email is required').max(255) });
export const resetSchema = z.object({ token: z.string().min(10, 'Token is required'), password });

export function authRoutes(ctx: AppContext): Router {
  const router = Router();
  const authDb = { db: ctx.db, env: ctx.env };

  router.post(
    '/signup',
    ctx.limiters.auth,
    validateBody(signupSchema),
    asyncHandler(async (req, res) => {
      const user = await registerLocalUser(ctx.db, req.body as z.infer<typeof signupSchema>);
      const body = await issueSession(res, user, ctx.env);
      res.status(201).json(body);
    }),
  );

  router.post(
    '/login',
    ctx.limiters.auth,
    validateBody(loginSchema),
    asyncHandler(async (req, res) => {
      const { email: inputEmail, password: pw } = req.body as z.infer<typeof loginSchema>;
      const user = await loginWithEmail(ctx.db, inputEmail, pw);
      res.json(await issueSession(res, user, ctx.env));
    }),
  );

  router.post('/logout', (_req, res) => {
    clearAuthCookie(res, ctx.env);
    res.json({ ok: true });
  });

  router.get(
    '/me',
    requireAuth(authDb),
    asyncHandler(async (req, res) => {
      const row = await findUserById(ctx.db, req.user!.id);
      if (!row) throw ApiError.unauthorized();
      res.json(toPublicUser(row));
    }),
  );

  router.put(
    '/profile',
    requireAuth(authDb),
    validateBody(profileSchema),
    asyncHandler(async (req, res) => {
      const user = await updateProfile(ctx.db, req.user!, req.body as z.infer<typeof profileSchema>);
      res.json(toPublicUser(user));
    }),
  );

  router.post(
    '/forgot-password',
    ctx.limiters.auth,
    validateBody(forgotSchema),
    asyncHandler(async (req, res) => {
      const { email: inputEmail } = req.body as z.infer<typeof forgotSchema>;
      const result = await requestPasswordReset(ctx.db, ctx.env, inputEmail);
      res.json({ ok: true, ...(result.devResetUrl ? { devResetUrl: result.devResetUrl } : {}) });
    }),
  );

  router.post(
    '/reset-password',
    ctx.limiters.auth,
    validateBody(resetSchema),
    asyncHandler(async (req, res) => {
      const { token, password: pw } = req.body as z.infer<typeof resetSchema>;
      await resetPassword(ctx.db, token, pw);
      res.json({ ok: true });
    }),
  );

  router.get('/google', (req, res, next) => {
    try {
      if (!googleEnabled(ctx.env)) {
        return res.status(501).json({ error: { message: 'Google sign-in is not configured', code: 'GOOGLE_NOT_CONFIGURED' } });
      }
      const redirectAfter = typeof req.query.redirect === 'string' && req.query.redirect.startsWith('/') ? req.query.redirect : '/';
      const state = Buffer.from(JSON.stringify({ redirect: redirectAfter })).toString('base64url');
      res.redirect(buildAuthUrl(ctx.env, state));
    } catch (err) {
      next(err);
    }
  });

  router.get(
    '/google/callback',
    optionalAuth(authDb),
    asyncHandler(async (req, res) => {
      const origin = ctx.env.clientOrigins[0];
      const code = typeof req.query.code === 'string' ? req.query.code : '';
      if (!code) return res.redirect(`${origin}/auth/google/error?reason=missing_code`);
      try {
        const profile = await exchangeGoogleCode(ctx.env, code);
        const user = await findOrCreateGoogleUser(ctx.db, profile);
        if (user.status === 'blocked') return res.redirect(`${origin}/auth/google/error?reason=blocked`);
        await issueSession(res, user, ctx.env);
        let redirect = '/';
        if (typeof req.query.state === 'string') {
          try {
            const parsed = JSON.parse(Buffer.from(req.query.state, 'base64url').toString('utf8')) as { redirect?: string };
            if (typeof parsed.redirect === 'string' && parsed.redirect.startsWith('/')) redirect = parsed.redirect;
          } catch {
            /* ignore malformed state */
          }
        }
        res.redirect(`${origin}/auth/google/success?redirect=${encodeURIComponent(redirect)}`);
      } catch (err) {
        console.error('[auth] google callback failed:', (err as Error).message);
        res.redirect(`${origin}/auth/google/error?reason=exchange_failed`);
      }
    }),
  );

  return router;
}
