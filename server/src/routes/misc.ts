import { Router } from 'express';
import { z } from 'zod';
import type { AppContext } from '../context';
import { sqlNow, toIso } from '../utils/dates';
import { asyncHandler } from '../utils/http';
import { validateBody } from '../middleware/validate';
import { paymentConfig } from '../services/stripe';
import { assistantConfig } from '../services/ai';
import { googleEnabled } from '../services/google';
import { newId } from '../utils/ids';

const newsletterSchema = z.object({ email: z.email('Enter a valid email address').max(255) });

export function miscRoutes(ctx: AppContext): Router {
  const router = Router();

  router.get(
    '/health',
    asyncHandler(async (_req, res) => {
      await ctx.db.get('SELECT 1 AS ok');
      res.json({ status: 'ok', db: ctx.db.client, time: new Date().toISOString() });
    }),
  );

  router.get('/config', (_req, res) => {
    res.json({ payment: paymentConfig(ctx.env), googleAuth: googleEnabled(ctx.env), assistant: assistantConfig(ctx.env) });
  });

  router.post(
    '/newsletter',
    validateBody(newsletterSchema),
    asyncHandler(async (req, res) => {
      const { email } = req.body as z.infer<typeof newsletterSchema>;
      await ctx.db.run('INSERT INTO newsletter_subscribers (id, email, created_at) VALUES (?, ?, ?) ON CONFLICT(email) DO NOTHING', [
        newId(),
        email.trim().toLowerCase(),
        sqlNow(),
      ]).catch(async () => {
        const existing = await ctx.db.get('SELECT id FROM newsletter_subscribers WHERE email = ?', [email.trim().toLowerCase()]);
        if (!existing) await ctx.db.run('INSERT INTO newsletter_subscribers (id, email, created_at) VALUES (?, ?, ?)', [newId(), email.trim().toLowerCase(), sqlNow()]);
      });
      res.json({ ok: true });
    }),
  );

  router.get('/meta', (_req, res) => {
    res.json({ brand: 'AURA', time: toIso(sqlNow()) });
  });

  return router;
}
