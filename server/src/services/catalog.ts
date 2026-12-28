import { MATERIALS, ROOMS, STYLES } from '../../../shared/src/constants';
import type {
  CatalogFacets,
  Collection,
  MaterialKey,
  ProductDetail,
  ProductFilters,
  ProductSummary,
  RoomKey,
  SearchSuggestions,
  StyleKey,
} from '../../../shared/src/types';
import type { Db } from '../db';
import {
  type CollectionRow,
  type ProductCategoryRef,
  type ProductChildren,
  type ProductImageRow,
  type ProductOptionRow,
  type ProductOptionValueRow,
  type ProductRow,
  mapCollection,
  mapProductDetail,
  mapProductSummary,
  num,
  productMaterials,
} from '../db/rows';
import { ApiError, parseCsv } from '../utils/http';

export type ProductSort = NonNullable<ProductFilters['sort']>;

/**
 * `ProductFilters` as accepted by the API. Extends the shared type with an
 * `ids` parameter (comma separated product ids) used by the wishlist page:
 * it returns exactly those products (active only) in the given order and
 * bypasses the other filters. The shared type is owned by the frontend, so
 * the extension lives here.
 */
export type ServerProductFilters = ProductFilters & { ids?: string };

export const PRODUCT_SORTS: ProductSort[] = ['featured', 'newest', 'priceAsc', 'priceDesc', 'rating', 'popular'];
export const MAX_PAGE_SIZE = 48;
export const DEFAULT_PAGE_SIZE = 12;
export const IDS_DEFAULT_PAGE_SIZE = 48;

export interface ProductListOptions {
  filters: ServerProductFilters;
  /** Admin routes include inactive products. */
  includeInactive?: boolean;
  sku?: string;
  status?: 'active' | 'inactive' | 'low' | 'all';
}

export interface ProductListResult {
  rows: ProductRow[];
  total: number;
}

const UNIT_SALES_JOIN =
  'LEFT JOIN (SELECT oi.product_id AS pid, SUM(oi.quantity) AS units_sold FROM order_items oi ' +
  "JOIN orders o ON o.id = oi.order_id WHERE o.status <> 'cancelled' GROUP BY oi.product_id) s ON s.pid = p.id";

const SORT_SQL: Record<ProductSort, string> = {
  featured:
    'p.is_featured DESC, CASE WHEN p.trending_rank IS NULL THEN 1 ELSE 0 END ASC, p.trending_rank ASC, p.created_at DESC, p.id ASC',
  newest: 'p.created_at DESC, p.id DESC',
  priceAsc: 'p.price ASC, p.id ASC',
  priceDesc: 'p.price DESC, p.id ASC',
  rating: 'p.rating_average DESC, p.rating_count DESC, p.id ASC',
  // popular: trending first (rank 1 first, non-trending last), then most reviewed, then best selling.
  popular:
    'CASE WHEN p.trending_rank IS NULL THEN 1 ELSE 0 END ASC, p.trending_rank ASC, p.rating_count DESC, COALESCE(s.units_sold, 0) DESC, p.id ASC',
};

function inClause(values: unknown[]): string {
  return values.map(() => '?').join(', ');
}

/** Builds the WHERE clause + params shared by list, count and facet queries. */
export function buildProductWhere(opts: ProductListOptions): { where: string; params: unknown[] } {
  const f = opts.filters ?? {};
  const clauses: string[] = [];
  const params: unknown[] = [];

  if (opts.status === 'inactive') clauses.push('p.is_active = 0');
  else if (opts.status === 'low') clauses.push('p.stock <= p.low_stock_threshold');
  else if (opts.status === 'active' || opts.status === undefined) {
    if (!opts.includeInactive || opts.status === 'active') clauses.push('p.is_active = 1');
  }

  if (f.q && f.q.trim()) {
    const like = `%${f.q.trim()}%`;
    clauses.push('(p.name LIKE ? OR p.tagline LIKE ? OR p.description LIKE ?)');
    params.push(like, like, like);
  }
  if (f.category) {
    clauses.push('p.category_id IN (SELECT id FROM categories WHERE slug = ?)');
    params.push(f.category);
  }
  if (f.collection) {
    clauses.push(
      'p.id IN (SELECT cp.product_id FROM collection_products cp JOIN collections c ON c.id = cp.collection_id WHERE c.slug = ?)',
    );
    params.push(f.collection);
  }
  const styles = parseCsv(f.style);
  if (styles.length) {
    clauses.push(`p.style IN (${inClause(styles)})`);
    params.push(...styles);
  }
  const rooms = parseCsv(f.room);
  if (rooms.length) {
    clauses.push(`p.room IN (${inClause(rooms)})`);
    params.push(...rooms);
  }
  const materials = parseCsv(f.material);
  for (const m of materials) {
    // JSON array text: match the exact quoted key so "oak" never matches "blackMetal".
    clauses.push("p.materials LIKE ?");
    params.push(`%"${m}"%`);
  }
  if (f.minPrice !== undefined && Number.isFinite(Number(f.minPrice))) {
    clauses.push('p.price >= ?');
    params.push(Math.round(Number(f.minPrice)));
  }
  if (f.maxPrice !== undefined && Number.isFinite(Number(f.maxPrice))) {
    clauses.push('p.price <= ?');
    params.push(Math.round(Number(f.maxPrice)));
  }
  if (f.inStock) clauses.push('p.stock > 0');
  if (f.trending) clauses.push('p.trending_rank IS NOT NULL');
  if (opts.sku && opts.sku.trim()) {
    clauses.push('p.sku = ?');
    params.push(opts.sku.trim().toUpperCase());
  }
  return { where: clauses.length ? `WHERE ${clauses.join(' AND ')}` : '', params };
}

export async function listProducts(db: Db, opts: ProductListOptions): Promise<ProductListResult> {
  const f = opts.filters ?? {};
  const page = Math.max(1, Number(f.page ?? 1) || 1);

  // `ids` mode: return the requested products (respecting is_active) in the given order, ignoring other filters.
  const requestedIds = parseCsv(f.ids);
  if (requestedIds.length > 0) {
    const uniqueIds = [...new Set(requestedIds)].slice(0, 200);
    const pageSize = Math.min(MAX_PAGE_SIZE, Math.max(1, Number(f.pageSize ?? IDS_DEFAULT_PAGE_SIZE) || IDS_DEFAULT_PAGE_SIZE));
    const rows = await db.query<ProductRow>(
      `SELECT p.*, COALESCE(s.units_sold, 0) AS units_sold FROM products p ${UNIT_SALES_JOIN}
       WHERE p.is_active = 1 AND p.id IN (${inClause(uniqueIds)})`,
      uniqueIds,
    );
    const byId = new Map(rows.map((r) => [r.id, r]));
    const ordered = uniqueIds.map((id) => byId.get(id)).filter((r): r is ProductRow => Boolean(r));
    const offset = (page - 1) * pageSize;
    return { rows: ordered.slice(offset, offset + pageSize), total: ordered.length };
  }

  const pageSize = Math.min(MAX_PAGE_SIZE, Math.max(1, Number(f.pageSize ?? DEFAULT_PAGE_SIZE) || DEFAULT_PAGE_SIZE));
  const sort: ProductSort = PRODUCT_SORTS.includes(f.sort as ProductSort) ? (f.sort as ProductSort) : 'featured';
  const { where, params } = buildProductWhere(opts);

  const totalRow = await db.get<{ n: number }>(`SELECT COUNT(*) AS n FROM products p ${where}`, params);
  const total = num(totalRow?.n);
  const offset = (page - 1) * pageSize;
  const rows = await db.query<ProductRow>(
    `SELECT p.*, COALESCE(s.units_sold, 0) AS units_sold FROM products p ${UNIT_SALES_JOIN} ${where} ` +
      `ORDER BY ${SORT_SQL[sort]} LIMIT ? OFFSET ?`,
    [...params, pageSize, offset],
  );
  return { rows, total };
}

/* ------------------------------ hydration ------------------------------ */

export async function loadChildren(db: Db, ids: string[]): Promise<Map<string, ProductChildren>> {
  const map = new Map<string, ProductChildren>();
  if (ids.length === 0) return map;
  for (const id of ids) map.set(id, { images: [], options: [], values: [] });
  const placeholders = inClause(ids);
  const images = await db.query<ProductImageRow>(
    `SELECT * FROM product_images WHERE product_id IN (${placeholders}) ORDER BY display_order ASC`,
    ids,
  );
  for (const img of images) map.get(img.product_id)?.images.push(img);
  const options = await db.query<ProductOptionRow>(
    `SELECT * FROM product_options WHERE product_id IN (${placeholders}) ORDER BY display_order ASC`,
    ids,
  );
  for (const o of options) map.get(o.product_id)?.options.push(o);
  const values = await db.query<ProductOptionValueRow>(
    `SELECT v.* FROM product_option_values v JOIN product_options o ON o.id = v.option_id
     WHERE o.product_id IN (${placeholders}) ORDER BY v.display_order ASC`,
    ids,
  );
  const optionToProduct = new Map(options.map((o) => [o.id, o.product_id]));
  for (const v of values) {
    const pid = optionToProduct.get(v.option_id);
    if (pid) map.get(pid)?.values.push(v);
  }
  return map;
}

export async function loadCategories(db: Db, ids: string[]): Promise<Map<string, ProductCategoryRef>> {
  const map = new Map<string, ProductCategoryRef>();
  if (ids.length === 0) return map;
  const rows = await db.query<ProductCategoryRef & { id: string }>(
    `SELECT id, name, slug FROM categories WHERE id IN (${inClause(ids)})`,
    ids,
  );
  for (const r of rows) map.set(r.id, { id: r.id, name: r.name, slug: r.slug });
  return map;
}

export async function hydrateSummaries(db: Db, rows: ProductRow[]): Promise<ProductSummary[]> {
  if (rows.length === 0) return [];
  const ids = rows.map((r) => r.id);
  const children = await loadChildren(db, ids);
  const categories = await loadCategories(db, [...new Set(rows.map((r) => r.category_id))]);
  return rows.map((row) =>
    mapProductSummary(row, children.get(row.id) ?? { images: [], options: [], values: [] }, categories.get(row.category_id) ?? { id: row.category_id, name: '', slug: '' }),
  );
}

export async function hydrateDetail(db: Db, row: ProductRow): Promise<ProductDetail> {
  const children = (await loadChildren(db, [row.id])).get(row.id) ?? { images: [], options: [], values: [] };
  const categories = await loadCategories(db, [row.category_id]);
  const collections = await db.query<{ id: string; name: string; slug: string }>(
    `SELECT c.id, c.name, c.slug FROM collections c JOIN collection_products cp ON cp.collection_id = c.id
     WHERE cp.product_id = ? ORDER BY c.display_order ASC`,
    [row.id],
  );
  return mapProductDetail(row, children, categories.get(row.category_id) ?? { id: row.category_id, name: '', slug: '' }, collections);
}

/** Fetches a product by slug or id (404 when missing or inactive on public routes). */
export async function getProductRow(db: Db, slugOrId: string, opts: { includeInactive?: boolean } = {}): Promise<ProductRow> {
  const row = await db.get<ProductRow>('SELECT * FROM products WHERE slug = ? OR id = ? LIMIT 1', [slugOrId, slugOrId]);
  if (!row || (!opts.includeInactive && !row.is_active)) {
    throw ApiError.notFound('Product not found', 'PRODUCT_NOT_FOUND');
  }
  return row;
}

export async function getProductDetail(db: Db, slugOrId: string, opts: { includeInactive?: boolean } = {}): Promise<ProductDetail> {
  const row = await getProductRow(db, slugOrId, opts);
  return hydrateDetail(db, row);
}

/* ------------------------------ facets / related / search ------------------------------ */

export async function getFacets(db: Db): Promise<CatalogFacets> {
  const rows = await db.query<Pick<ProductRow, 'style' | 'room' | 'materials' | 'price'>>(
    'SELECT style, room, materials, price FROM products WHERE is_active = 1',
  );
  const styleCounts = new Map<string, number>();
  const roomCounts = new Map<string, number>();
  const materialCounts = new Map<string, number>();
  let min = 0;
  let max = 0;
  rows.forEach((r, i) => {
    styleCounts.set(r.style, (styleCounts.get(r.style) ?? 0) + 1);
    roomCounts.set(r.room, (roomCounts.get(r.room) ?? 0) + 1);
    for (const m of productMaterials(r)) materialCounts.set(m, (materialCounts.get(m) ?? 0) + 1);
    const price = num(r.price);
    if (i === 0 || price < min) min = price;
    if (i === 0 || price > max) max = price;
  });
  const categories = await db.query<{ id: string; name: string; slug: string; description: string | null; image_url: string | null; display_order: number; product_count: number }>(
    `SELECT c.*, (SELECT COUNT(*) FROM products p WHERE p.category_id = c.id AND p.is_active = 1) AS product_count
     FROM categories c ORDER BY c.display_order ASC, c.name ASC`,
  );
  const knownStyles = new Set(STYLES.map((s) => s.key));
  const knownRooms = new Set(ROOMS.map((r) => r.key));
  const knownMaterials = new Set(MATERIALS.map((m) => m.key));
  const styles = [
    ...STYLES.filter((s) => styleCounts.has(s.key)).map((s) => ({ key: s.key, label: s.label, count: styleCounts.get(s.key)! })),
    ...[...styleCounts.keys()].filter((k) => !knownStyles.has(k as StyleKey)).map((k) => ({ key: k as StyleKey, label: k, count: styleCounts.get(k)! })),
  ];
  const rooms = [
    ...ROOMS.filter((r) => roomCounts.has(r.key)).map((r) => ({ key: r.key, label: r.label, count: roomCounts.get(r.key)! })),
    ...[...roomCounts.keys()].filter((k) => !knownRooms.has(k as RoomKey)).map((k) => ({ key: k as RoomKey, label: k, count: roomCounts.get(k)! })),
  ];
  const materials = [
    ...MATERIALS.filter((m) => materialCounts.has(m.key)).map((m) => ({ key: m.key, label: m.label, count: materialCounts.get(m.key)! })),
    ...[...materialCounts.keys()].filter((k) => !knownMaterials.has(k as MaterialKey)).map((k) => ({ key: k as MaterialKey, label: k, count: materialCounts.get(k)! })),
  ];
  return {
    styles,
    rooms,
    materials,
    priceRange: { min, max },
    categories: categories.map((c) => ({
      id: c.id,
      name: c.name,
      slug: c.slug,
      description: c.description ?? '',
      imageUrl: c.image_url ?? null,
      displayOrder: num(c.display_order),
      productCount: num(c.product_count),
    })),
  };
}

/** Products sharing the style (preferred) or the category of `product`. */
export async function getRelatedProducts(db: Db, product: ProductRow, limit = 4): Promise<ProductSummary[]> {
  const rows = await db.query<ProductRow>(
    `SELECT * FROM products
     WHERE is_active = 1 AND id <> ? AND (style = ? OR category_id = ?)
     ORDER BY (style = ?) DESC, is_featured DESC, rating_average DESC, rating_count DESC, created_at DESC
     LIMIT ?`,
    [product.id, product.style, product.category_id, product.style, Math.min(24, Math.max(1, limit))],
  );
  return hydrateSummaries(db, rows);
}

export async function searchSuggest(db: Db, q: string): Promise<SearchSuggestions> {
  const term = q.trim();
  const like = `%${term}%`;
  const [matched, categories, collections] = await Promise.all([
    db.query<Pick<ProductRow, 'id' | 'name' | 'slug' | 'price'>>(
      'SELECT id, name, slug, price FROM products WHERE is_active = 1 AND (name LIKE ? OR tagline LIKE ?) ORDER BY is_featured DESC, rating_count DESC LIMIT 5',
      [like, like],
    ),
    db.query<{ id: string; name: string; slug: string }>('SELECT id, name, slug FROM categories WHERE name LIKE ? ORDER BY display_order ASC LIMIT 4', [like]),
    db.query<{ id: string; name: string; slug: string }>('SELECT id, name, slug FROM collections WHERE name LIKE ? OR tagline LIKE ? ORDER BY display_order ASC LIMIT 4', [like, like]),
  ]);
  const summaries =
    matched.length === 0
      ? []
      : await hydrateSummaries(
          db,
          await db.query<ProductRow>(`SELECT * FROM products WHERE id IN (${inClause(matched.map((m) => m.id))})`, matched.map((m) => m.id)),
        );
  const byId = new Map(summaries.map((s) => [s.id, s]));
  const lower = term.toLowerCase();
  return {
    products: matched.map((m) => byId.get(m.id)).filter((s): s is ProductSummary => Boolean(s)).map((s) => ({ id: s.id, name: s.name, slug: s.slug, image: s.image, price: s.price })),
    categories: categories.map((c) => ({ id: c.id, name: c.name, slug: c.slug })),
    collections: collections.map((c) => ({ id: c.id, name: c.name, slug: c.slug })),
    styles: STYLES.filter((s) => s.label.toLowerCase().includes(lower) || s.key.toLowerCase().includes(lower)).map((s) => ({ key: s.key, label: s.label })),
    query: term,
  };
}

/* ------------------------------ categories / collections ------------------------------ */

export async function listCategories(db: Db): Promise<CatalogFacets['categories']> {
  const rows = await db.query<{ id: string; name: string; slug: string; description: string | null; image_url: string | null; display_order: number; product_count: number }>(
    `SELECT c.*, (SELECT COUNT(*) FROM products p WHERE p.category_id = c.id AND p.is_active = 1) AS product_count
     FROM categories c ORDER BY c.display_order ASC, c.name ASC`,
  );
  return rows.map((c) => ({
    id: c.id,
    name: c.name,
    slug: c.slug,
    description: c.description ?? '',
    imageUrl: c.image_url ?? null,
    displayOrder: num(c.display_order),
    productCount: num(c.product_count),
  }));
}

export async function listCollections(db: Db, opts: { featured?: boolean; userId?: string | null } = {}): Promise<Collection[]> {
  const where = opts.featured ? 'WHERE c.is_featured = 1' : '';
  const rows = await db.query<CollectionRow>(
    `SELECT c.*,
       (SELECT COUNT(*) FROM collection_products cp JOIN products p ON p.id = cp.product_id AND p.is_active = 1 WHERE cp.collection_id = c.id) AS product_count,
       ${opts.userId ? '(SELECT COUNT(*) FROM collection_follows f WHERE f.collection_id = c.id AND f.user_id = ?)' : 'NULL'} AS is_following
     FROM collections c ${where} ORDER BY c.display_order ASC, c.name ASC`,
    opts.userId ? [opts.userId] : [],
  );
  return rows.map((r) => mapCollection({ ...r, is_following: opts.userId ? Number(r.is_following ?? 0) > 0 : null }));
}

export async function getCollection(db: Db, slugOrId: string, userId?: string | null): Promise<Collection | null> {
  const rows = await listCollections(db, { userId });
  return rows.find((c) => c.slug === slugOrId || c.id === slugOrId) ?? null;
}
