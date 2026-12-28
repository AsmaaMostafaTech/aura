import { Router } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import type { AdminCustomer, AdminOrderRow, AdminOverview, AdminProductRow, AdminReviewRow, Category, Collection, Coupon, Order, OrderStatus, ProductDetail, RoomScene, UserStatus, UserRole } from '../../../../shared/src/types';
import type { AppContext } from '../../context';
import { mapCoupon as mapCouponRow, num, parseJson } from '../../db/rows';
import { toIso } from '../../utils/dates';
import { addDaysSql, eachDay, sqlDay, sqlNow, toSql } from '../../utils/dates';
import { ApiError, asyncHandler } from '../../utils/http';
import { newId, slugify } from '../../utils/ids';
import { requireAdmin, requireAuth, requireSuperadmin } from '../../middleware/auth';
import { paged, productQuerySchema, toProductFilters, type ProductQuery } from '../products';
import { getProductDetail, hydrateSummaries, listProducts } from '../../services/catalog';
import { recomputeProductRating } from '../../services/ratings';
import { adminOrderRows, loadOrder, loadOrders, setOrderStatus } from '../../services/orders';

import { MATERIAL_KEYS, MODEL_KEYS, ZONE_KEYS, hexColor } from '../../services/designs';
import { roomSceneInputSchema, saveRoomScene } from '../../services/rooms';
import { MAX_UPLOAD_BYTES, storeImage } from '../../services/storage';
import multer from 'multer';
import { parsedQuery, validateBody, validateParams, validateQuery } from '../../middleware/validate';

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 } });
const STYLE_KEYS = ['modern', 'scandinavian', 'midCentury', 'minimalist', 'japandi', 'industrial', 'bohemian'] as const;
const ROOM_KEYS = ['living', 'bedroom', 'dining', 'office', 'any'] as const;
const idParams = z.object({ id: z.string().min(1).max(26) });
const dims = z.array(z.object({ label: z.string().max(80), value: z.string().max(200) })).max(30);

/* ------------------------------ products ------------------------------ */

const imageSchema = z.object({ url: z.string().trim().min(1).max(500), alt: z.string().max(255).optional().default(''), displayOrder: z.number().int().optional() });
const valueSchema = z.object({
  label: z.string().trim().min(1).max(80),
  hex: hexColor.nullable().optional(),
  swatchUrl: z.string().max(500).nullable().optional(),
  material: z.enum(MATERIAL_KEYS).nullable().optional(),
  scale: z.tuple([z.number(), z.number(), z.number()]).nullable().optional(),
  priceDelta: z.number().int().optional().default(0),
  skuSuffix: z.string().max(30).optional().default(''),
  stock: z.number().int().min(0).nullable().optional(),
  isDefault: z.boolean().optional().default(false),
  displayOrder: z.number().int().optional(),
});
const optionSchema = z.object({
  name: z.string().trim().min(1).max(80),
  kind: z.enum(['material', 'color', 'finish', 'size']),
  zone: z.enum(ZONE_KEYS),
  displayOrder: z.number().int().optional(),
  values: z.array(valueSchema).min(1),
});
export const adminProductSchema = z.object({
  name: z.string().trim().min(2).max(160),
  slug: z.string().trim().max(180).optional(),
  tagline: z.string().max(200).optional().default(''),
  description: z.string().max(20000).optional().default(''),
  details: dims.optional().default([]),
  dimensions: dims.optional().default([]),
  style: z.enum(STYLE_KEYS),
  room: z.enum(ROOM_KEYS),
  materials: z.array(z.enum(MATERIAL_KEYS)).optional().default([]),
  modelKey: z.enum(MODEL_KEYS),
  categoryId: z.string().trim().min(1).max(80),
  price: z.number().int().min(0),
  compareAtPrice: z.number().int().min(0).nullable().optional(),
  sku: z.string().trim().max(60).optional(),
  stock: z.number().int().min(0).optional().default(0),
  lowStockThreshold: z.number().int().min(0).optional().default(5),
  isActive: z.boolean().optional().default(true),
  isFeatured: z.boolean().optional().default(false),
  trendingRank: z.number().int().min(1).nullable().optional(),
  images: z.array(imageSchema).min(1, 'Add at least one image'),
  options: z.array(optionSchema).optional().default([]),
});
type AdminProductBody = z.infer<typeof adminProductSchema>;

async function uniqueSlug(db: AppContext['db'], base: string, excludeId?: string): Promise<string> {
  const root = base || `product-${newId().slice(-8).toLowerCase()}`;
  let slug = root;
  let n = 2;
  while (await db.get('SELECT id FROM products WHERE slug = ? AND id <> ? LIMIT 1', [slug, excludeId ?? ''])) slug = `${root}-${n++}`;
  return slug;
}

async function resolveCategory(db: AppContext['db'], idOrSlug: string): Promise<string> {
  const row = await db.get<{ id: string }>('SELECT id FROM categories WHERE id = ? OR slug = ? LIMIT 1', [idOrSlug, idOrSlug]);
  if (!row) throw ApiError.unprocessable('Unknown category', 'UNKNOWN_CATEGORY', { categoryId: 'Unknown category' });
  return row.id;
}

async function deleteChildren(db: AppContext['db'], productId: string): Promise<void> {
  await db.run('DELETE FROM product_option_values WHERE option_id IN (SELECT id FROM product_options WHERE product_id = ?)', [productId]);
  await db.run('DELETE FROM product_options WHERE product_id = ?', [productId]);
  await db.run('DELETE FROM product_images WHERE product_id = ?', [productId]);
}

async function adminProductRow(db: AppContext['db'], id: string): Promise<AdminProductRow> {
  const detail = await productDetail(db, id);
  const row = await db.get<{ sku: string; low_stock_threshold: number; is_active: number | boolean; trending_rank: number | null; category_id: string; updated_at: string }>(
    'SELECT sku, low_stock_threshold, is_active, trending_rank, category_id, updated_at FROM products WHERE id = ?',
    [id],
  );
  const summary = (await hydrateSummaries(db, [await db.get<any>('SELECT * FROM products WHERE id = ?', [id])]))[0];
  return {
    ...summary,
    sku: row!.sku,
    lowStockThreshold: num(row!.low_stock_threshold),
    isActive: Boolean(row!.is_active),
    trendingRank: row!.trending_rank ?? null,
    categoryId: row!.category_id,
    updatedAt: toIso(row!.updated_at)!,
  };
}

async function productDetail(db: AppContext['db'], id: string): Promise<ProductDetail> {
  return getProductDetail(db, id, { includeInactive: true });
}

async function saveProduct(ctx: AppContext, body: AdminProductBody, id?: string): Promise<ProductDetail> {
  const { db } = ctx;
  const categoryId = await resolveCategory(db, body.categoryId);
  const productId = id ?? newId();
  const now = sqlNow();
  const slug = await uniqueSlug(db, body.slug?.trim() ? slugify(body.slug) : slugify(body.name), id);
  let sku = body.sku?.trim().toUpperCase();
  if (!sku) sku = `AU-${slug.replace(/[^a-z0-9]/gi, '').slice(0, 8).toUpperCase()}-${newId().slice(-4).toUpperCase()}`;
  const skuOwner = await db.get<{ id: string }>('SELECT id FROM products WHERE sku = ? AND id <> ? LIMIT 1', [sku, productId]);
  if (skuOwner) throw ApiError.conflict('Another product uses this SKU', 'SKU_IN_USE');
  const values = [
    body.name, slug, body.tagline || null, body.description || null, JSON.stringify(body.details ?? []), JSON.stringify(body.dimensions ?? []),
    body.style, body.room, JSON.stringify(body.materials), body.modelKey, categoryId, body.price, body.compareAtPrice ?? null, sku, body.stock,
    body.lowStockThreshold, body.isActive ? 1 : 0, body.isFeatured ? 1 : 0, body.trendingRank ?? null, now,
  ];
  return db.transaction(async (tx) => {
    if (!id) {
      await tx.run(
        `INSERT INTO products (name, slug, tagline, description, details, dimensions, style, room, materials, model_key, category_id, price, compare_at_price, sku, stock, low_stock_threshold, is_active, is_featured, trending_rank, updated_at, id, rating_average, rating_count, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?)`,
        [...values, productId, now],
      );
    } else {
      const existing = await tx.get<{ id: string; created_at: string }>('SELECT id, created_at FROM products WHERE id = ?', [id]);
      if (!existing) throw ApiError.notFound('Product not found', 'PRODUCT_NOT_FOUND');
      await tx.run(
        `UPDATE products SET name = ?, slug = ?, tagline = ?, description = ?, details = ?, dimensions = ?, style = ?, room = ?, materials = ?, model_key = ?, category_id = ?, price = ?, compare_at_price = ?, sku = ?, stock = ?, low_stock_threshold = ?, is_active = ?, is_featured = ?, trending_rank = ?, updated_at = ? WHERE id = ?`,
        [...values, id],
      );
      await tx.run('DELETE FROM product_option_values WHERE option_id IN (SELECT id FROM product_options WHERE product_id = ?)', [id]);
      await tx.run('DELETE FROM product_options WHERE product_id = ?', [id]);
      await tx.run('DELETE FROM product_images WHERE product_id = ?', [id]);
    }
    for (let i = 0; i < body.images.length; i++) {
      const img = body.images[i];
      await tx.run('INSERT INTO product_images (id, product_id, url, alt, display_order) VALUES (?, ?, ?, ?, ?)', [newId(), productId, img.url, img.alt || null, img.displayOrder ?? i]);
    }
    for (let i = 0; i < body.options.length; i++) {
      const opt = body.options[i];
      const optionId = newId();
      await tx.run('INSERT INTO product_options (id, product_id, name, kind, zone, display_order) VALUES (?, ?, ?, ?, ?, ?)', [optionId, productId, opt.name, opt.kind, opt.zone, opt.displayOrder ?? i]);
      for (let j = 0; j < opt.values.length; j++) {
        const v = opt.values[j];
        await tx.run(
          `INSERT INTO product_option_values (id, option_id, label, hex, swatch_url, material, scale, price_delta, sku_suffix, stock, is_default, display_order)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [newId(), optionId, v.label, v.hex ?? null, v.swatchUrl ?? null, v.material ?? null, v.scale ? JSON.stringify(v.scale) : null, v.priceDelta, v.skuSuffix ?? '', v.stock ?? null, v.isDefault ? 1 : 0, v.displayOrder ?? j],
        );
      }
    }
    return getProductDetail(tx as unknown as AppContext['db'], productId, { includeInactive: true });
  });
}

/* ------------------------------ overview ------------------------------ */

async function overview(db: AppContext['db'], days: number): Promise<AdminOverview> {
  const to = new Date();
  const from = new Date(to.getTime() - days * 86_400_000);
  const prevFrom = new Date(from.getTime() - days * 86_400_000);
  const rows = await db.query<{ id: string; number: string; total: number; status: string; payment_status: string; placed_at: string; email: string; user_id: string | null; shipping_address: string; items_count: number; product_id: string | null; quantity: number; line_total: number; name: string; slug: string | null; category_name: string | null; style: string | null }>(
    `SELECT o.id, o.number, o.total, o.status, o.payment_status, o.placed_at, o.email, o.user_id, o.shipping_address,
       (SELECT COUNT(*) FROM order_items oi WHERE oi.order_id = o.id) AS items_count,
       oi.product_id, oi.quantity, oi.unit_price * oi.quantity AS line_total, oi.name, oi.slug, c.name AS category_name, p.style
     FROM orders o
     LEFT JOIN order_items oi ON oi.order_id = o.id
     LEFT JOIN products p ON p.id = oi.product_id
     LEFT JOIN categories c ON c.id = p.category_id
     WHERE o.placed_at >= ?`,
    [toSql(prevFrom)],
  );
  const inWindow = (placed: string, start: Date, end: Date) => placed >= toSql(start) && placed < toSql(end);
  const seen = new Set<string>();
  let revenue = 0, orders = 0, prevRevenue = 0, prevOrders = 0, pendingOrders = 0;
  const revenueByDay = new Map<string, { revenue: number; orders: number }>();
  const byCategory = new Map<string, { revenue: number; orders: number }>();
  const byStyle = new Map<string, number>();
  const topProducts = new Map<string, { id: string; name: string; slug: string; units: number; revenue: number }>();
  const recent: AdminOrderRow[] = [];
  for (const r of rows) {
    const cancelled = r.status === 'cancelled';
    const current = inWindow(r.placed_at, from, to);
    const previous = inWindow(r.placed_at, prevFrom, from);
    if (r.status === 'pending') pendingOrders++;
    if (!cancelled) {
      if (current) {
        revenue += num(r.total);
        orders++;
        const day = sqlDay(r.placed_at);
        const bucket = revenueByDay.get(day) ?? { revenue: 0, orders: 0 };
        bucket.revenue += num(r.total);
        bucket.orders++;
        revenueByDay.set(day, bucket);
      } else if (previous) {
        prevRevenue += num(r.total);
        prevOrders++;
      }
      if (current && r.product_id) {
        const line = num(r.line_total);
        const cat = byCategory.get(r.category_name ?? 'Other') ?? { revenue: 0, orders: 0 };
        cat.revenue += line;
        byCategory.set(r.category_name ?? 'Other', cat);
        if (r.style) byStyle.set(r.style, (byStyle.get(r.style) ?? 0) + line);
        const top = topProducts.get(r.product_id) ?? { id: r.product_id, name: r.name, slug: r.slug ?? '', units: 0, revenue: 0 };
        top.units += num(r.quantity);
        top.revenue += line;
        topProducts.set(r.product_id, top);
      }
    }
    if (!seen.has(r.id)) {
      seen.add(r.id);
      if (recent.length < 8) {
        const address = parseJson<{ fullName?: string }>(r.shipping_address, {});
        recent.push({ id: r.id, number: r.number, customer: address.fullName ?? r.email.split('@')[0], email: r.email, total: num(r.total), status: r.status as OrderStatus, paymentStatus: r.payment_status as AdminOrderRow['paymentStatus'], itemsCount: num(r.items_count), placedAt: toIso(r.placed_at)! });
      }
    }
  }
  const customers = await db.get<{ n: number }>('SELECT COUNT(*) AS n FROM users WHERE role = ? AND created_at >= ?', ['customer', toSql(from)]);
  const prevCustomers = await db.get<{ n: number }>('SELECT COUNT(*) AS n FROM users WHERE role = ? AND created_at >= ? AND created_at < ?', ['customer', toSql(prevFrom), toSql(from)]);
  const lowStock = await db.get<{ n: number }>('SELECT COUNT(*) AS n FROM products WHERE stock <= low_stock_threshold AND is_active = 1');
  const pendingReviews = await db.get<{ n: number }>('SELECT COUNT(*) AS n FROM reviews WHERE status = ?', ['pending']);
  const lowStockRows = await db.query<{ id: string; name: string; slug: string; sku: string; stock: number }>(
    'SELECT id, name, slug, sku, stock FROM products WHERE stock <= low_stock_threshold ORDER BY stock ASC, name ASC LIMIT 10',
  );
  const change = (cur: number, prev: number) => (prev === 0 ? (cur > 0 ? 100 : 0) : Math.round(((cur - prev) / prev) * 100));
  return {
    range: { from: from.toISOString(), to: to.toISOString(), days },
    kpis: {
      revenue, orders, customers: num(customers?.n), aov: orders === 0 ? 0 : Math.round(revenue / orders),
      revenueChange: change(revenue, prevRevenue), ordersChange: change(orders, prevOrders), customersChange: change(num(customers?.n), num(prevCustomers?.n)),
      pendingOrders, lowStockCount: num(lowStock?.n), pendingReviews: num(pendingReviews?.n),
    },
    revenueByDay: eachDay(from, to).map((date) => ({ date, revenue: revenueByDay.get(date)?.revenue ?? 0, orders: revenueByDay.get(date)?.orders ?? 0 })),
    salesByCategory: [...byCategory.entries()].map(([name, v]) => ({ name, revenue: v.revenue, orders: v.orders })).sort((a, b) => b.revenue - a.revenue),
    salesByStyle: [...byStyle.entries()].map(([name, revenue]) => ({ name, revenue })).sort((a, b) => b.revenue - a.revenue),
    topProducts: [...topProducts.values()].sort((a, b) => b.units - a.units).slice(0, 5),
    recentOrders: recent,
    lowStock: lowStockRows,
  };
}

/* ------------------------------ router ------------------------------ */

const statusBody = z.object({ status: z.enum(['pending', 'paid', 'shipped', 'delivered', 'cancelled']), note: z.string().max(500).optional() });
const customerBody = z.object({ status: z.enum(['active', 'blocked']) });
const roleBody = z.object({ role: z.enum(['customer', 'admin', 'superadmin']) });
const moderateBody = z.object({ status: z.enum(['approved', 'rejected']) });
const couponSchema = z.object({
  code: z.string().trim().min(1).max(40),
  type: z.enum(['percent', 'fixed', 'freeship']),
  value: z.number().int().min(0),
  minSubtotal: z.number().int().min(0).optional().default(0),
  maxDiscount: z.number().int().min(0).nullable().optional(),
  usageLimit: z.number().int().min(1).nullable().optional(),
  startsAt: z.string().nullable().optional(),
  endsAt: z.string().nullable().optional(),
  isActive: z.boolean().optional().default(true),
});
const stockBody = z.object({ stock: z.number().int().min(0), lowStockThreshold: z.number().int().min(0).optional() });
const paging = z.object({ q: z.string().trim().max(200).optional(), page: z.coerce.number().int().min(1).optional(), pageSize: z.coerce.number().int().min(1).max(100).optional(), status: z.string().trim().max(20).optional() });

export function adminRoutes(ctx: AppContext): Router {
  const router = Router();
  const { db } = ctx;
  router.use(requireAuth({ db, env: ctx.env }), requireAdmin());

  router.get('/overview', validateQuery(z.object({ days: z.coerce.number().int().min(1).max(365).optional() })), asyncHandler(async (_req, res) => {
    const { days } = res.locals.query as { days?: number };
    res.json(await overview(db, days ?? 30));
  }));

  router.get('/products', validateQuery(productQuerySchema), asyncHandler(async (_req, res) => {
    const q = parsedQuery<ProductQuery>(res);
    const filters = toProductFilters(q);
    const pageSize = q.pageSize ?? (q.ids ? 48 : 12);
    const page = q.page ?? 1;
    const { rows, total } = await listProducts(db, { filters: { ...filters, page, pageSize }, includeInactive: true, sku: q.sku, status: q.status ?? 'all' });
    const summaries = await hydrateSummaries(db, rows);
    const items: AdminProductRow[] = rows.map((r, i) => ({
      ...summaries[i],
      sku: r.sku,
      lowStockThreshold: num(r.low_stock_threshold),
      isActive: Boolean(r.is_active),
      trendingRank: r.trending_rank ?? null,
      categoryId: r.category_id,
      updatedAt: toIso(r.updated_at)!,
    }));
    res.json(paged(items, total, page, pageSize));
  }));
  router.post('/products', validateBody(adminProductSchema), asyncHandler(async (req, res) => { res.status(201).json(await saveProduct(ctx, req.body as AdminProductBody)); }));
  router.get('/products/:id', validateParams(idParams), asyncHandler(async (req, res) => { res.json(await productDetail(db, String(req.params.id))); }));
  router.put('/products/:id', validateParams(idParams), validateBody(adminProductSchema), asyncHandler(async (req, res) => { res.json(await saveProduct(ctx, req.body as AdminProductBody, String(req.params.id))); }));
  router.delete('/products/:id', validateParams(idParams), asyncHandler(async (req, res) => {
    await db.transaction(async (tx) => {
      await deleteChildren(tx, String(req.params.id));
      await tx.run('DELETE FROM collection_products WHERE product_id = ?', [String(req.params.id)]);
      await tx.run('DELETE FROM wishlist_items WHERE product_id = ?', [String(req.params.id)]);
      await tx.run('DELETE FROM product_views WHERE product_id = ?', [String(req.params.id)]);
      await tx.run('UPDATE room_items SET product_id = NULL WHERE product_id = ?', [String(req.params.id)]);
      await tx.run('DELETE FROM reviews WHERE product_id = ?', [String(req.params.id)]);
      const r = await tx.run('DELETE FROM products WHERE id = ?', [String(req.params.id)]);
      if (r.changes === 0) throw ApiError.notFound('Product not found', 'PRODUCT_NOT_FOUND');
    });
    res.json({ ok: true });
  }));
  router.put('/products/:id/stock', validateParams(idParams), validateBody(stockBody), asyncHandler(async (req, res) => {
    const { stock, lowStockThreshold } = req.body as z.infer<typeof stockBody>;
    const r = await db.run('UPDATE products SET stock = ?, low_stock_threshold = COALESCE(?, low_stock_threshold), updated_at = ? WHERE id = ?', [stock, lowStockThreshold ?? null, sqlNow(), String(req.params.id)]);
    if (r.changes === 0) throw ApiError.notFound('Product not found', 'PRODUCT_NOT_FOUND');
    res.json(await productDetail(db, String(req.params.id)));
  }));

  router.post('/uploads', upload.single('file'), asyncHandler(async (req, res) => {
    if (!req.file) throw ApiError.unprocessable('No file uploaded (field "file")', 'NO_FILE', { file: 'Required' });
    const { url } = await storeImage(ctx.env, req.file.buffer, req.file.originalname, req.file.mimetype);
    res.status(201).json({ url });
  }));

  /* categories */
  const categorySchema = z.object({ name: z.string().trim().min(1).max(80), slug: z.string().optional(), description: z.string().max(2000).nullable().optional(), imageUrl: z.string().max(500).nullable().optional(), displayOrder: z.number().int().optional().default(0) });
  router.get('/categories', asyncHandler(async (_req, res) => { res.json(await listAdminCategories(db)); }));
  router.post('/categories', validateBody(categorySchema), asyncHandler(async (req, res) => {
    const b = req.body as z.infer<typeof categorySchema>;
    const id = newId();
    await db.run('INSERT INTO categories (id, name, slug, description, image_url, display_order) VALUES (?, ?, ?, ?, ?, ?)', [id, b.name, await uniqueSlug(db, slugify(b.slug ?? b.name), 'x'), b.description ?? null, b.imageUrl ?? null, b.displayOrder]);
    res.status(201).json((await listAdminCategories(db)).find((c) => c.id === id));
  }));
  router.put('/categories/:id', validateParams(idParams), validateBody(categorySchema), asyncHandler(async (req, res) => {
    const b = req.body as z.infer<typeof categorySchema>;
    const slug = b.slug ? slugify(b.slug) : slugify(b.name);
    const r = await db.run('UPDATE categories SET name = ?, slug = ?, description = ?, image_url = ?, display_order = ? WHERE id = ?', [b.name, slug, b.description ?? null, b.imageUrl ?? null, b.displayOrder, String(req.params.id)]);
    if (r.changes === 0) throw ApiError.notFound('Category not found', 'CATEGORY_NOT_FOUND');
    res.json((await listAdminCategories(db)).find((c) => c.id === String(req.params.id)));
  }));
  router.delete('/categories/:id', validateParams(idParams), asyncHandler(async (req, res) => {
    const inUse = await db.get('SELECT id FROM products WHERE category_id = ? LIMIT 1', [String(req.params.id)]);
    if (inUse) throw ApiError.conflict('Category still has products', 'CATEGORY_IN_USE');
    const r = await db.run('DELETE FROM categories WHERE id = ?', [String(req.params.id)]);
    if (r.changes === 0) throw ApiError.notFound('Category not found', 'CATEGORY_NOT_FOUND');
    res.json({ ok: true });
  }));

  /* collections */
  const collectionSchema = z.object({ name: z.string().trim().min(1).max(80), slug: z.string().optional(), tagline: z.string().max(160).nullable().optional(), description: z.string().max(5000).nullable().optional(), imageUrl: z.string().max(500).nullable().optional(), displayOrder: z.number().int().optional().default(0), isFeatured: z.boolean().optional().default(false), productIds: z.array(z.string()).optional() });
  router.get('/collections', asyncHandler(async (_req, res) => { res.json(await listAdminCollections(db)); }));
  router.post('/collections', validateBody(collectionSchema), asyncHandler(async (req, res) => {
    const b = req.body as z.infer<typeof collectionSchema>;
    const id = newId();
    await db.run('INSERT INTO collections (id, name, slug, tagline, description, image_url, display_order, is_featured) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', [id, b.name, await uniqueSlug(db, slugify(b.slug ?? b.name), 'x'), b.tagline ?? null, b.description ?? null, b.imageUrl ?? null, b.displayOrder, b.isFeatured ? 1 : 0]);
    await syncCollectionProducts(db, id, b.productIds ?? []);
    res.status(201).json((await listAdminCollections(db)).find((c) => c.id === id));
  }));
  router.put('/collections/:id', validateParams(idParams), validateBody(collectionSchema), asyncHandler(async (req, res) => {
    const b = req.body as z.infer<typeof collectionSchema>;
    const r = await db.run('UPDATE collections SET name = ?, slug = ?, tagline = ?, description = ?, image_url = ?, display_order = ?, is_featured = ? WHERE id = ?', [b.name, b.slug ? slugify(b.slug) : slugify(b.name), b.tagline ?? null, b.description ?? null, b.imageUrl ?? null, b.displayOrder, b.isFeatured ? 1 : 0, String(req.params.id)]);
    if (r.changes === 0) throw ApiError.notFound('Collection not found', 'COLLECTION_NOT_FOUND');
    if (b.productIds) await syncCollectionProducts(db, String(req.params.id), b.productIds);
    res.json((await listAdminCollections(db)).find((c) => c.id === String(req.params.id)));
  }));
  router.delete('/collections/:id', validateParams(idParams), asyncHandler(async (req, res) => {
    await db.transaction(async (tx) => { await tx.run('DELETE FROM collection_products WHERE collection_id = ?', [String(req.params.id)]); await tx.run('DELETE FROM collection_follows WHERE collection_id = ?', [String(req.params.id)]); await tx.run('DELETE FROM collections WHERE id = ?', [String(req.params.id)]); });
    res.json({ ok: true });
  }));

  /* coupons */
  router.get('/coupons', asyncHandler(async (_req, res) => { res.json((await db.query<import('../../db/rows').CouponRow>('SELECT * FROM coupons ORDER BY code ASC')).map(mapCouponRow)); }));
  router.post('/coupons', validateBody(couponSchema), asyncHandler(async (req, res) => {
    const b = req.body as z.infer<typeof couponSchema>;
    if (await db.get('SELECT id FROM coupons WHERE UPPER(code) = UPPER(?)', [b.code])) throw ApiError.conflict('Coupon code already exists', 'COUPON_EXISTS');
    const id = newId();
    await db.run('INSERT INTO coupons (id, code, type, value, min_subtotal, max_discount, usage_limit, used_count, starts_at, ends_at, is_active) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)', [id, b.code.toUpperCase(), b.type, b.value, b.minSubtotal, b.maxDiscount ?? null, b.usageLimit ?? null, b.startsAt ? iso(b.startsAt) : null, b.endsAt ? iso(b.endsAt) : null, b.isActive ? 1 : 0]);
    res.status(201).json(mapCouponRow((await db.get<import('../../db/rows').CouponRow>('SELECT * FROM coupons WHERE id = ?', [id]))!));
  }));
  router.put('/coupons/:id', validateParams(idParams), validateBody(couponSchema), asyncHandler(async (req, res) => {
    const b = req.body as z.infer<typeof couponSchema>;
    const r = await db.run('UPDATE coupons SET code = ?, type = ?, value = ?, min_subtotal = ?, max_discount = ?, usage_limit = ?, starts_at = ?, ends_at = ?, is_active = ? WHERE id = ?', [b.code.toUpperCase(), b.type, b.value, b.minSubtotal, b.maxDiscount ?? null, b.usageLimit ?? null, b.startsAt ? iso(b.startsAt) : null, b.endsAt ? iso(b.endsAt) : null, b.isActive ? 1 : 0, String(req.params.id)]);
    if (r.changes === 0) throw ApiError.notFound('Coupon not found', 'COUPON_NOT_FOUND');
    res.json(mapCouponRow((await db.get<import('../../db/rows').CouponRow>('SELECT * FROM coupons WHERE id = ?', [String(req.params.id)]))!));
  }));
  router.delete('/coupons/:id', validateParams(idParams), asyncHandler(async (req, res) => { await db.run('DELETE FROM coupons WHERE id = ?', [String(req.params.id)]); res.json({ ok: true }); }));

  /* orders */
  router.get('/orders', validateQuery(paging), asyncHandler(async (_req, res) => {
    const q = parsedQuery<z.infer<typeof paging>>(res);
    const page = q.page ?? 1, pageSize = q.pageSize ?? 20;
    const where: string[] = [], params: unknown[] = [];
    if (q.status) { where.push('status = ?'); params.push(q.status); }
    if (q.q) { const like = `%${q.q}%`; where.push('(number LIKE ? OR email LIKE ? OR shipping_address LIKE ?)'); params.push(like, like, like); }
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const total = num((await db.get<{ n: number }>(`SELECT COUNT(*) AS n FROM orders ${whereSql}`, params))?.n);
    const ordered = await loadOrders(db, whereSql, params).then((all) => all.slice((page - 1) * pageSize, page * pageSize));
    res.json(paged(await adminOrderRows(db, ordered), total, page, pageSize));
  }));
  router.get('/orders/:id', validateParams(idParams), asyncHandler(async (req, res) => { const o = await loadOrder(db, String(req.params.id)); if (!o) throw ApiError.notFound('Order not found', 'ORDER_NOT_FOUND'); res.json(o); }));
  router.put('/orders/:id/status', validateParams(idParams), validateBody(statusBody), asyncHandler(async (req, res) => {
    const { status, note } = req.body as z.infer<typeof statusBody>;
    res.json(await setOrderStatus({ db, env: ctx.env, io: ctx.io }, String(req.params.id), status, note));
  }));

  /* customers */
  router.get('/customers', validateQuery(paging), asyncHandler(async (_req, res) => {
    const q = parsedQuery<z.infer<typeof paging>>(res);
    const page = q.page ?? 1, pageSize = q.pageSize ?? 20;
    const where = q.q ? 'WHERE (name LIKE ? OR email LIKE ?)' : '';
    const params = q.q ? [`%${q.q}%`, `%${q.q}%`] : [];
    const total = num((await db.get<{ n: number }>(`SELECT COUNT(*) AS n FROM users ${where}`, params))?.n);
    const rows = await db.query<any>(`SELECT u.*, (SELECT COUNT(*) FROM orders o WHERE o.user_id = u.id AND o.status <> 'cancelled') AS orders_count, (SELECT COALESCE(SUM(total), 0) FROM orders o WHERE o.user_id = u.id AND o.status <> 'cancelled') AS total_spent, (SELECT MAX(placed_at) FROM orders o WHERE o.user_id = u.id) AS last_order_at FROM users u ${where} ORDER BY created_at DESC LIMIT ? OFFSET ?`, [...params, pageSize, (page - 1) * pageSize]);
    res.json(paged(rows.map(adminCustomer), total, page, pageSize));
  }));
  router.get('/customers/:id', validateParams(idParams), asyncHandler(async (req, res) => {
    const row = await db.get<any>(`SELECT u.*, (SELECT COUNT(*) FROM orders o WHERE o.user_id = u.id AND o.status <> 'cancelled') AS orders_count, (SELECT COALESCE(SUM(total), 0) FROM orders o WHERE o.user_id = u.id AND o.status <> 'cancelled') AS total_spent, (SELECT MAX(placed_at) FROM orders o WHERE o.user_id = u.id) AS last_order_at FROM users u WHERE u.id = ?`, [String(req.params.id)]);
    if (!row) throw ApiError.notFound('Customer not found', 'CUSTOMER_NOT_FOUND');
    const orders = await adminOrderRows(db, await loadOrders(db, 'WHERE user_id = ?', [String(req.params.id)]));
    res.json({ ...adminCustomer(row), orders });
  }));
  router.put('/customers/:id', validateParams(idParams), validateBody(customerBody), asyncHandler(async (req, res) => {
    if (String(req.params.id) === req.user!.id) throw ApiError.forbidden('You cannot block your own account', 'CANNOT_BLOCK_SELF');
    const { status } = req.body as z.infer<typeof customerBody>;
    const r = await db.run('UPDATE users SET status = ?, updated_at = ? WHERE id = ?', [status, sqlNow(), String(req.params.id)]);
    if (r.changes === 0) throw ApiError.notFound('Customer not found', 'CUSTOMER_NOT_FOUND');
    res.json(adminCustomer((await db.get<any>('SELECT * FROM users WHERE id = ?', [String(req.params.id)]))!));
  }));
  router.put('/customers/:id/role', requireSuperadmin(), validateParams(idParams), validateBody(roleBody), asyncHandler(async (req, res) => {
    if (String(req.params.id) === req.user!.id) throw ApiError.forbidden('You cannot change your own role', 'CANNOT_CHANGE_OWN_ROLE');
    const { role } = req.body as z.infer<typeof roleBody>;
    const r = await db.run('UPDATE users SET role = ?, updated_at = ? WHERE id = ?', [role, sqlNow(), String(req.params.id)]);
    if (r.changes === 0) throw ApiError.notFound('Customer not found', 'CUSTOMER_NOT_FOUND');
    res.json(adminCustomer((await db.get<any>('SELECT * FROM users WHERE id = ?', [String(req.params.id)]))!));
  }));

  /* reviews */
  router.get('/reviews', validateQuery(paging), asyncHandler(async (_req, res) => {
    const q = parsedQuery<z.infer<typeof paging>>(res);
    const page = q.page ?? 1, pageSize = q.pageSize ?? 20;
    const where: string[] = [], params: unknown[] = [];
    if (q.status) { where.push('r.status = ?'); params.push(q.status); }
    if (q.q) { where.push('(r.title LIKE ? OR r.body LIKE ? OR p.name LIKE ?)'); params.push(`%${q.q}%`, `%${q.q}%`, `%${q.q}%`); }
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const total = num((await db.get<{ n: number }>(`SELECT COUNT(*) AS n FROM reviews r JOIN products p ON p.id = r.product_id ${whereSql}`, params))?.n);
    const rows = await db.query<any>(`SELECT r.*, u.name AS user_name, p.name AS product_name, p.slug AS product_slug FROM reviews r JOIN users u ON u.id = r.user_id JOIN products p ON p.id = r.product_id ${whereSql} ORDER BY r.created_at DESC LIMIT ? OFFSET ?`, [...params, pageSize, (page - 1) * pageSize]);
    res.json(paged(rows.map(adminReviewRow), total, page, pageSize));
  }));
  router.put('/reviews/:id/moderate', validateParams(idParams), validateBody(moderateBody), asyncHandler(async (req, res) => {
    const { status } = req.body as z.infer<typeof moderateBody>;
    const review = await db.get<any>('SELECT * FROM reviews WHERE id = ?', [String(req.params.id)]);
    if (!review) throw ApiError.notFound('Review not found', 'REVIEW_NOT_FOUND');
    await db.run('UPDATE reviews SET status = ? WHERE id = ?', [status, String(req.params.id)]);
    await recomputeProductRating(db, review.product_id);
    const row = await db.get<any>('SELECT r.*, u.name AS user_name, p.name AS product_name, p.slug AS product_slug FROM reviews r JOIN users u ON u.id = r.user_id JOIN products p ON p.id = r.product_id WHERE r.id = ?', [String(req.params.id)]);
    res.json(adminReviewRow(row!));
  }));

  /* rooms */
  router.get('/rooms', asyncHandler(async (_req, res) => { res.json(await (await import('../../services/rooms')).loadRoomScenes(db, { includeInactive: true })); }));
  router.post('/rooms', validateBody(roomSceneInputSchema), asyncHandler(async (req, res) => { res.status(201).json(await saveRoomScene(db, req.body)); }));
  router.put('/rooms/:id', validateParams(idParams), validateBody(roomSceneInputSchema), asyncHandler(async (req, res) => { res.json(await saveRoomScene(db, req.body, String(req.params.id))); }));
  router.delete('/rooms/:id', validateParams(idParams), asyncHandler(async (req, res) => { await (await import('../../services/rooms')).deleteRoomScene(db, String(req.params.id)); res.json({ ok: true }); }));

  /* inventory */
  router.get('/inventory', validateQuery(z.object({ threshold: z.string().optional() })), asyncHandler(async (_req, res) => {
    const { threshold } = res.locals.query as { threshold?: string };
    const numeric = threshold && /^\d+$/.test(threshold) ? Number(threshold) : null;
    const sql = threshold === 'all' ? 'SELECT * FROM products ORDER BY stock ASC' : numeric !== null ? 'SELECT * FROM products WHERE stock <= ? ORDER BY stock ASC' : 'SELECT * FROM products WHERE stock <= low_stock_threshold ORDER BY stock ASC';
    const rows = await db.query<any>(sql, numeric !== null ? [numeric] : []);
    const summaries = await hydrateSummaries(db, rows);
    res.json(rows.map((r, i) => ({ ...summaries[i], sku: r.sku, lowStockThreshold: num(r.low_stock_threshold), isActive: Boolean(r.is_active), trendingRank: r.trending_rank ?? null, categoryId: r.category_id, updatedAt: toIso(r.updated_at)! })));
  }));

  return router;
}

const iso = (s: string) => toSql(new Date(s));
const offsetOf = (page: number, pageSize: number) => (page - 1) * pageSize;

async function listAdminCategories(db: AppContext['db']): Promise<Category[]> {
  const rows = await db.query<any>('SELECT c.*, (SELECT COUNT(*) FROM products p WHERE p.category_id = c.id) AS product_count FROM categories c ORDER BY display_order, name');
  return rows.map((c) => ({ id: c.id, name: c.name, slug: c.slug, description: c.description ?? '', imageUrl: c.image_url ?? null, displayOrder: num(c.display_order), productCount: num(c.product_count) }));
}
async function listAdminCollections(db: AppContext['db']): Promise<Collection[]> {
  const rows = await db.query<any>('SELECT c.*, (SELECT COUNT(*) FROM collection_products cp WHERE cp.collection_id = c.id) AS product_count FROM collections c ORDER BY display_order, name');
  return rows.map((c) => ({ id: c.id, name: c.name, slug: c.slug, tagline: c.tagline ?? '', description: c.description ?? '', imageUrl: c.image_url ?? null, displayOrder: num(c.display_order), isFeatured: Boolean(c.is_featured), productCount: num(c.product_count) }));
}
async function syncCollectionProducts(db: AppContext['db'], id: string, productIds: string[]): Promise<void> {
  await db.run('DELETE FROM collection_products WHERE collection_id = ?', [id]);
  for (const pid of [...new Set(productIds)]) await db.run('INSERT INTO collection_products (collection_id, product_id) VALUES (?, ?)', [id, pid]);
}
function adminCustomer(r: any): AdminCustomer {
  return { id: r.id, name: r.name, email: r.email, role: r.role as UserRole, status: r.status as UserStatus, phone: r.phone ?? null, ordersCount: num(r.orders_count), totalSpent: num(r.total_spent), lastOrderAt: toIso(r.last_order_at), createdAt: toIso(r.created_at)!, };
}
function adminReviewRow(r: any): AdminReviewRow {
  return { id: r.id, productId: r.product_id, rating: num(r.rating), title: r.title ?? '', body: r.body ?? '', status: r.status, verifiedPurchase: Boolean(r.verified_purchase), user: { id: r.user_id, name: r.user_name }, createdAt: toIso(r.created_at)!, product: { id: r.product_id, name: r.product_name, slug: r.product_slug } };
}
