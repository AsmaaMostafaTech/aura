import type { ReviewSummary } from '../../../shared/src/types';
import type { Db } from '../db';

export interface RatingStats {
  average: number;
  count: number;
  distribution: { star: number; count: number }[];
}

/** Aggregates approved reviews for a product. */
export async function productRatingStats(db: Db, productId: string): Promise<RatingStats> {
  const rows = await db.query<{ rating: number; count: number }>(
    'SELECT rating, COUNT(*) AS count FROM reviews WHERE product_id = ? AND status = ? GROUP BY rating',
    [productId, 'approved'],
  );
  const byStar = new Map<number, number>();
  let count = 0;
  let sum = 0;
  for (const r of rows) {
    const star = Number(r.rating);
    const c = Number(r.count);
    byStar.set(star, c);
    count += c;
    sum += star * c;
  }
  const average = count === 0 ? 0 : Math.round((sum / count) * 100) / 100;
  const distribution = [5, 4, 3, 2, 1].map((star) => ({ star, count: byStar.get(star) ?? 0 }));
  return { average, count, distribution };
}

export function toReviewSummary(stats: RatingStats): ReviewSummary {
  return { average: stats.average, count: stats.count, distribution: stats.distribution };
}

/** Recomputes and persists `rating_average` / `rating_count` from approved reviews. */
export async function recomputeProductRating(db: Db, productId: string): Promise<RatingStats> {
  const stats = await productRatingStats(db, productId);
  await db.run('UPDATE products SET rating_average = ?, rating_count = ? WHERE id = ?', [stats.average, stats.count, productId]);
  return stats;
}
