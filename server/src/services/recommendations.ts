import type { ProductSummary } from '../../../shared/src/types';
import type { Db } from '../db';
import { type ProductRow, num, productMaterials } from '../db/rows';
import { hydrateSummaries } from './catalog';

/**
 * Content-based recommendations. Signals from the user's history are weighted
 * (orders > wishlist > views) and turned into a taste profile over style, room,
 * category and materials; every active product is scored against that profile.
 * Anonymous users or users without signals receive the featured/trending mix.
 */
export const SIGNAL_WEIGHTS = { order: 3, wishlist: 2, view: 1 } as const;

export interface TasteProfile {
  styles: Map<string, number>;
  rooms: Map<string, number>;
  categories: Map<string, number>;
  materials: Map<string, number>;
  exclude: Set<string>;
  strength: number;
}

function bump(map: Map<string, number>, key: string | null | undefined, weight: number): void {
  if (!key) return;
  map.set(key, (map.get(key) ?? 0) + weight);
}

export async function buildTasteProfile(db: Db, userId: string | null): Promise<TasteProfile> {
  const profile: TasteProfile = { styles: new Map(), rooms: new Map(), categories: new Map(), materials: new Map(), exclude: new Set(), strength: 0 };
  if (!userId) return profile;

  const addProducts = (rows: ProductRow[], weight: number, exclude: boolean) => {
    for (const row of rows) {
      bump(profile.styles, row.style, weight);
      bump(profile.rooms, row.room, weight);
      bump(profile.categories, row.category_id, weight);
      for (const m of productMaterials(row)) bump(profile.materials, m, weight);
      profile.strength += weight;
      if (exclude) profile.exclude.add(row.id);
    }
  };

  const [ordered, wishlisted, viewed] = await Promise.all([
    db.query<ProductRow>(
      `SELECT DISTINCT p.* FROM products p JOIN order_items oi ON oi.product_id = p.id JOIN orders o ON o.id = oi.order_id
       WHERE o.user_id = ? AND o.status <> 'cancelled'`,
      [userId],
    ),
    db.query<ProductRow>('SELECT p.* FROM products p JOIN wishlist_items w ON w.product_id = p.id WHERE w.user_id = ?', [userId]),
    db.query<ProductRow>('SELECT p.* FROM products p JOIN product_views v ON v.product_id = p.id WHERE v.user_id = ?', [userId]),
  ]);
  addProducts(ordered, SIGNAL_WEIGHTS.order, true);
  addProducts(wishlisted, SIGNAL_WEIGHTS.wishlist, false);
  addProducts(viewed, SIGNAL_WEIGHTS.view, false);
  return profile;
}

function score(row: ProductRow, profile: TasteProfile): number {
  let score = 0;
  score += profile.styles.get(row.style) ?? 0;
  score += profile.rooms.get(row.room) ?? 0;
  score += profile.categories.get(row.category_id) ?? 0;
  const materials = productMaterials(row);
  if (materials.length) {
    const hits = materials.reduce((sum, m) => sum + (profile.materials.get(m) ?? 0), 0);
    score += hits / materials.length;
  }
  // Light popularity prior so equally-relevant products break ties sensibly.
  score += num(row.rating_count) * 0.02 + num(row.rating_average) * 0.05;
  if (row.trending_rank !== null && row.trending_rank !== undefined) score += 0.3;
  return score;
}

export async function recommendForUser(db: Db, userId: string | null, limit = 8): Promise<ProductSummary[]> {
  const take = Math.min(24, Math.max(1, Math.floor(limit) || 8));
  const candidates = await db.query<ProductRow>('SELECT * FROM products WHERE is_active = 1');
  const profile = await buildTasteProfile(db, userId);

  if (profile.strength === 0) {
    const fallback = [...candidates]
      .sort((a, b) => {
        const fa = a.is_featured ? 1 : 0;
        const fb = b.is_featured ? 1 : 0;
        if (fa !== fb) return fb - fa;
        const ta = a.trending_rank ?? Number.MAX_SAFE_INTEGER;
        const tb = b.trending_rank ?? Number.MAX_SAFE_INTEGER;
        if (ta !== tb) return ta - tb;
        return num(b.rating_count) - num(a.rating_count);
      })
      .slice(0, take);
    return hydrateSummaries(db, fallback);
  }

  const ranked = candidates
    .filter((row) => !profile.exclude.has(row.id))
    .map((row) => ({ row, value: score(row, profile) }))
    .filter((r) => r.value > 0.25)
    .sort((a, b) => b.value - a.value || num(b.row.rating_count) - num(a.row.rating_count))
    .slice(0, take)
    .map((r) => r.row);
  if (ranked.length < take) {
    const existing = new Set(ranked.map((r) => r.id));
    for (const row of [...candidates].sort((a, b) => num(b.is_featured) - num(a.is_featured) || num(b.rating_count) - num(a.rating_count))) {
      if (ranked.length >= take) break;
      if (existing.has(row.id) || profile.exclude.has(row.id)) continue;
      ranked.push(row);
    }
  }
  return hydrateSummaries(db, ranked);
}
