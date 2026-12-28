import { Router } from 'express';
import { z } from 'zod';
import type { AppContext } from '../context';
import { type ProductRow, flag } from '../db/rows';
import { sqlNow } from '../utils/dates';
import { ApiError, asyncHandler } from '../utils/http';
import { requireAuth } from '../middleware/auth';
import { validateParams } from '../middleware/validate';
import { hydrateSummaries } from '../services/catalog';

const idParams = z.object({ productId: z.string().min(1).max(26) });

export function wishlistRoutes(ctx: AppContext): Router {
  const router = Router();
  const { db } = ctx;
  const authDb = { db, env: ctx.env };

  router.get(
    '/',
    requireAuth(authDb),
    asyncHandler(async (req, res) => {
      const rows = await db.query<ProductRow>(
        `SELECT p.* FROM wishlist_items w JOIN products p ON p.id = w.product_id
         WHERE w.user_id = ? ORDER BY w.created_at DESC, w.product_id DESC`,
        [req.user!.id],
      );
      res.json(await hydrateSummaries(db, rows.filter((r) => flag(r.is_active))));
    }),
  );

  router.post(
    '/:productId',
    requireAuth(authDb),
    validateParams(idParams),
    asyncHandler(async (req, res) => {
      const product = await db.get<ProductRow>('SELECT id, is_active FROM products WHERE id = ? LIMIT 1', [String(req.params.productId)]);
      if (!product || !flag(product.is_active)) throw ApiError.notFound('Product not found', 'PRODUCT_NOT_FOUND');
      const existing = await db.get('SELECT user_id FROM wishlist_items WHERE user_id = ? AND product_id = ? LIMIT 1', [req.user!.id, product.id]);
      if (existing) {
        await db.run('DELETE FROM wishlist_items WHERE user_id = ? AND product_id = ?', [req.user!.id, product.id]);
        return res.json({ wishlisted: false });
      }
      await db.run('INSERT INTO wishlist_items (user_id, product_id, created_at) VALUES (?, ?, ?)', [req.user!.id, product.id, sqlNow()]);
      res.json({ wishlisted: true });
    }),
  );

  return router;
}
