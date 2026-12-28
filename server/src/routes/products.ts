import { Router } from 'express';
import { z } from 'zod';
import type { Paged, ProductFilters, ProductSummary, RecentlyViewed } from '../../../shared/src/types';
import type { AppContext } from '../context';
import type { Db } from '../db';
import { type ProductRow, type ReviewRow, mapReview, num } from '../db/rows';
import { toIso, sqlNow } from '../utils/dates';
import { ApiError, asyncHandler, queryBool } from '../utils/http';
import { newId } from '../utils/ids';
import { optionalAuth, requireAuth } from '../middleware/auth';
import { parsedQuery, validateBody, validateParams, validateQuery } from '../middleware/validate';
import {
  PRODUCT_SORTS,
  type ServerProductFilters,
  getFacets,
  getProductDetail,
  getProductRow,
  getRelatedProducts,
  hydrateSummaries,
  listProducts,
  searchSuggest,
} from '../services/catalog';
import { productRatingStats, toReviewSummary } from '../services/ratings';
import { recommendForUser } from '../services/recommendations';

export const STYLE_KEYS = ['modern', 'scandinavian', 'midCentury', 'minimalist', 'japandi', 'industrial', 'bohemian'] as const;
export const ROOM_KEYS = ['living', 'bedroom', 'dining', 'office', 'any'] as const;
export const MATERIAL_KEYS = [
  'boucle', 'velvet', 'linen', 'leather', 'oak', 'walnut', 'ash', 'blackMetal', 'brass', 'ceramic', 'marble', 'glass', 'wool', 'rattan', 'paper',
] as const;

const csv = (allowed: readonly string[]) =>
  z
    .string()
    .trim()
    .refine((v) => v.split(',').every((part) => allowed.includes(part.trim())), { message: 'Unknown value' })
    .optional();

const boolish = z
  .string()
  .optional()
  .transform((v) => queryBool(v));

/** Query string schema shared by `/products` and `/admin/products`. */
export const productQuerySchema = z.object({
  q: z.string().trim().max(200).optional(),
  category: z.string().trim().max(80).optional(),
  collection: z.string().trim().max(80).optional(),
  style: csv(STYLE_KEYS),
  room: csv(ROOM_KEYS),
  material: csv(MATERIAL_KEYS),
  minPrice: z.coerce.number().int().min(0).optional(),
  maxPrice: z.coerce.number().int().min(0).optional(),
  sort: z.enum(PRODUCT_SORTS).optional(),
  page: z.coerce.number().int().min(1).optional(),
  pageSize: z.coerce.number().int().min(1).optional(), // clamped to 48 below
  inStock: boolish,
  trending: boolish,
  ids: z.string().trim().max(4000).optional(),
  sku: z.string().trim().max(60).optional(),
  status: z.enum(['active', 'inactive', 'low', 'all']).optional(),
});
export type ProductQuery = z.infer<typeof productQuerySchema>;

export function toProductFilters(q: ProductQuery): ServerProductFilters {
  return {
    q: q.q,
    category: q.category,
    collection: q.collection,
    style: q.style,
    room: q.room,
    material: q.material,
    minPrice: q.minPrice,
    maxPrice: q.maxPrice,
    sort: q.sort,
    page: q.page,
    pageSize: q.pageSize,
    inStock: q.inStock,
    trending: q.trending,
    ids: q.ids,
  };
}

export function paged<T>(items: T[], total: number, page: number, pageSize: number): Paged<T> {
  return { items, total, page, pageSize, totalPages: Math.max(1, Math.ceil(total / pageSize)) };
}

const idParams = z.object({ id: z.string().min(1).max(80) });
const slugParams = z.object({ slug: z.string().min(1).max(180) });
export const reviewInputSchema = z.object({
  rating: z.coerce.number().int().min(1, 'Rating must be 1–5').max(5, 'Rating must be 1–5'),
  title: z.string().trim().max(160).optional().default(''),
  body: z.string().trim().min(4, 'Tell us a little more').max(4000),
});
const reviewQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional(),
  pageSize: z.coerce.number().int().min(1).max(50).optional(),
  sort: z.enum(['newest', 'oldest', 'highest', 'lowest', 'recent', 'rating']).optional(),
});
const limitQuery = z.object({ limit: z.coerce.number().int().min(1).max(48).optional() });

export async function reviewSummary(db: Db, productId: string) {
  return toReviewSummary(await productRatingStats(db, productId));
}

/** Accepts a product id or slug; 404 when missing or inactive. */
export async function resolveProductOr404(db: Db, idOrSlug: string): Promise<{ id: string; slug: string; is_active: number | boolean }> {
  const row = await db.get<{ id: string; slug: string; is_active: number | boolean }>(
    'SELECT id, slug, is_active FROM products WHERE id = ? OR slug = ? LIMIT 1',
    [idOrSlug, idOrSlug],
  );
  if (!row || !row.is_active) throw ApiError.notFound('Product not found', 'PRODUCT_NOT_FOUND');
  return row;
}

const REVIEW_SELECT = 'SELECT r.*, u.name AS user_name FROM reviews r JOIN users u ON u.id = r.user_id';

export function productsRoutes(ctx: AppContext): Router {
  const router = Router();
  const { db } = ctx;
  const authDb = { db, env: ctx.env };

  router.get(
    '/',
    optionalAuth(authDb),
    validateQuery(productQuerySchema),
    asyncHandler(async (_req, res) => {
      const q = parsedQuery<ProductQuery>(res);
      const pageSize = Math.min(48, q.pageSize ?? (q.ids ? 48 : 12));
      const page = q.page ?? 1;
      const { rows, total } = await listProducts(db, { filters: { ...toProductFilters(q), page, pageSize } });
      res.json(paged(await hydrateSummaries(db, rows), total, page, pageSize));
    }),
  );

  router.get('/facets', asyncHandler(async (_req, res) => res.json(await getFacets(db))));

  router.get(
    '/:slug',
    validateParams(slugParams),
    asyncHandler(async (req, res) => {
      res.json(await getProductDetail(db, String(req.params.slug)));
    }),
  );

  router.get(
    '/:slug/related',
    validateParams(slugParams),
    validateQuery(limitQuery),
    asyncHandler(async (req, res) => {
      const { limit } = parsedQuery<z.infer<typeof limitQuery>>(res);
      const row = await getProductRow(db, String(req.params.slug));
      res.json(await getRelatedProducts(db, row, limit ?? 4));
    }),
  );

  router.get(
    '/:id/reviews',
    validateParams(idParams),
    validateQuery(reviewQuerySchema),
    asyncHandler(async (req, res) => {
      const product = await resolveProductOr404(db, String(req.params.id));
      const q = parsedQuery<z.infer<typeof reviewQuerySchema>>(res);
      const page = q.page ?? 1;
      const pageSize = q.pageSize ?? 10;
      const sortKey = q.sort === 'recent' ? 'newest' : q.sort === 'rating' ? 'highest' : (q.sort ?? 'newest');
      const sortSql = {
        newest: 'r.created_at DESC, r.id DESC',
        oldest: 'r.created_at ASC, r.id ASC',
        highest: 'r.rating DESC, r.created_at DESC',
        lowest: 'r.rating ASC, r.created_at DESC',
      }[sortKey];
      const totalRow = await db.get<{ n: number }>("SELECT COUNT(*) AS n FROM reviews WHERE product_id = ? AND status = 'approved'", [product.id]);
      const rows = await db.query<ReviewRow>(
        `${REVIEW_SELECT} WHERE r.product_id = ? AND r.status = 'approved' ORDER BY ${sortSql} LIMIT ? OFFSET ?`,
        [product.id, pageSize, (page - 1) * pageSize],
      );
      const total = num(totalRow?.n);
      res.json({
        items: rows.map(mapReview),
        total,
        page,
        pageSize,
        totalPages: Math.max(1, Math.ceil(total / pageSize)),
        summary: await reviewSummary(db, product.id),
      });
    }),
  );

  router.post(
    '/:id/reviews',
    requireAuth(authDb),
    validateParams(idParams),
    validateBody(reviewInputSchema),
    asyncHandler(async (req, res) => {
      const product = await resolveProductOr404(db, String(req.params.id));
      const input = req.body as z.infer<typeof reviewInputSchema>;
      const user = req.user!;
      const duplicate = await db.get('SELECT id FROM reviews WHERE product_id = ? AND user_id = ? LIMIT 1', [product.id, user.id]);
      if (duplicate) throw ApiError.conflict('You have already reviewed this product', 'REVIEW_EXISTS');
      const purchase = await db.get(
        `SELECT o.id FROM orders o JOIN order_items oi ON oi.order_id = o.id
         WHERE o.user_id = ? AND oi.product_id = ? AND o.status <> 'cancelled' LIMIT 1`,
        [user.id, product.id],
      );
      const id = newId();
      await db.run(
        `INSERT INTO reviews (id, product_id, user_id, rating, title, body, status, verified_purchase, created_at)
         VALUES (?, ?, ?, ?, ?, ?, 'pending', ?, ?)`,
        [id, product.id, user.id, input.rating, input.title || null, input.body, purchase ? 1 : 0, sqlNow()],
      );
      const row = await db.get<ReviewRow>(`${REVIEW_SELECT} WHERE r.id = ?`, [id]);
      res.status(201).json(mapReview(row!));
    }),
  );

  router.get(
    '/:id/reviews/summary',
    validateParams(idParams),
    asyncHandler(async (req, res) => {
      const product = await resolveProductOr404(db, String(req.params.id));
      res.json(await reviewSummary(db, product.id));
    }),
  );

  router.post(
    '/:id/view',
    requireAuth(authDb),
    validateParams(idParams),
    asyncHandler(async (req, res) => {
      const product = await resolveProductOr404(db, String(req.params.id));
      const existing = await db.get<{ id: string }>('SELECT id FROM product_views WHERE user_id = ? AND product_id = ? LIMIT 1', [req.user!.id, product.id]);
      if (existing) {
        await db.run('UPDATE product_views SET viewed_at = ? WHERE id = ?', [sqlNow(), existing.id]);
      } else {
        await db.run('INSERT INTO product_views (id, user_id, product_id, viewed_at) VALUES (?, ?, ?, ?)', [newId(), req.user!.id, product.id, sqlNow()]);
      }
      res.json({ ok: true });
    }),
  );

  return router;
}

/** `/me/recently-viewed`, `/me/recommendations`, `/search/suggest`. */
export function discoveryRoutes(ctx: AppContext): Router {
  const router = Router();
  const { db } = ctx;
  const authDb = { db, env: ctx.env };

  router.get(
    '/me/recently-viewed',
    requireAuth(authDb),
    validateQuery(limitQuery),
    asyncHandler(async (req, res) => {
      const { limit } = parsedQuery<z.infer<typeof limitQuery>>(res);
      const rows = await db.query<{ id: string; product_id: string; viewed_at: string }>(
        'SELECT id, product_id, viewed_at FROM product_views WHERE user_id = ? ORDER BY viewed_at DESC, id DESC LIMIT ?',
        [req.user!.id, limit ?? 12],
      );
      if (rows.length === 0) return res.json([]);
      const products = await hydrateSummaries(
        db,
        await db.query<ProductRow>(`SELECT * FROM products WHERE id IN (${rows.map(() => '?').join(', ')})`, rows.map((r) => r.product_id)),
      );
      const byId = new Map(products.map((p) => [p.id, p]));
      const items: RecentlyViewed[] = [];
      for (const r of rows) {
        const product: ProductSummary | undefined = byId.get(r.product_id);
        if (!product) continue;
        items.push({ productId: r.product_id, viewedAt: toIso(r.viewed_at) ?? new Date().toISOString(), product });
      }
      res.json(items);
    }),
  );

  router.get(
    '/me/recommendations',
    optionalAuth(authDb),
    validateQuery(limitQuery),
    asyncHandler(async (req, res) => {
      const { limit } = parsedQuery<z.infer<typeof limitQuery>>(res);
      res.json(await recommendForUser(db, req.user?.id ?? null, limit ?? 8));
    }),
  );

  router.get(
    '/search/suggest',
    validateQuery(z.object({ q: z.string().trim().max(200).optional() })),
    asyncHandler(async (_req, res) => {
      const { q } = parsedQuery<{ q?: string }>(res);
      res.json(await searchSuggest(db, q ?? ''));
    }),
  );

  return router;
}
