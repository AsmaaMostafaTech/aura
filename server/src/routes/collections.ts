import { Router } from 'express';
import { z } from 'zod';
import type { AppContext } from '../context';
import { sqlNow } from '../utils/dates';
import { ApiError, asyncHandler } from '../utils/http';
import { optionalAuth, requireAuth } from '../middleware/auth';
import { parsedQuery, validateParams, validateQuery } from '../middleware/validate';
import { getCollection, listCollections } from '../services/catalog';

const listQuery = z.object({ featured: z.string().optional() });
const slugParams = z.object({ slug: z.string().min(1).max(80) });
const idParams = z.object({ id: z.string().min(1).max(26) });

export function collectionsRoutes(ctx: AppContext): Router {
  const router = Router();
  const { db } = ctx;
  const authDb = { db, env: ctx.env };

  router.get(
    '/',
    optionalAuth(authDb),
    validateQuery(listQuery),
    asyncHandler(async (req, res) => {
      const { featured } = parsedQuery<z.infer<typeof listQuery>>(res);
      const onlyFeatured = featured === '1' || featured === 'true';
      res.json(await listCollections(db, { featured: onlyFeatured, userId: req.user?.id ?? null }));
    }),
  );

  router.get(
    '/:slug',
    optionalAuth(authDb),
    validateParams(slugParams),
    asyncHandler(async (req, res) => {
      const collection = await getCollection(db, String(req.params.slug), req.user?.id ?? null);
      if (!collection) throw ApiError.notFound('Collection not found', 'COLLECTION_NOT_FOUND');
      res.json(collection);
    }),
  );

  router.post(
    '/:id/follow',
    requireAuth(authDb),
    validateParams(idParams),
    asyncHandler(async (req, res) => {
      const collection = await db.get<{ id: string }>('SELECT id FROM collections WHERE id = ? OR slug = ? LIMIT 1', [String(req.params.id), String(req.params.id)]);
      if (!collection) throw ApiError.notFound('Collection not found', 'COLLECTION_NOT_FOUND');
      const existing = await db.get('SELECT user_id FROM collection_follows WHERE user_id = ? AND collection_id = ? LIMIT 1', [req.user!.id, collection.id]);
      if (existing) {
        await db.run('DELETE FROM collection_follows WHERE user_id = ? AND collection_id = ?', [req.user!.id, collection.id]);
        return res.json({ following: false });
      }
      await db.run('INSERT INTO collection_follows (user_id, collection_id, created_at) VALUES (?, ?, ?)', [req.user!.id, collection.id, sqlNow()]);
      res.json({ following: true });
    }),
  );

  return router;
}
