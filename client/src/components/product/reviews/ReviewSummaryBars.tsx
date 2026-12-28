import type { ReviewSummary } from '@shared/types';
import { RatingStars } from '@/components/ui';

/** Big serif average, stars, count and the 5→1 distribution as hairline bars. */
export function ReviewSummaryBars({ summary, className }: { summary: ReviewSummary; className?: string }) {
  const total = summary.count;
  const rows = [...summary.distribution].sort((a, b) => b.star - a.star);
  return (
    <div className={className}>
      <div className="flex items-end gap-5">
        <span className="font-display text-[72px] leading-none text-ink tabular">{summary.average.toFixed(1)}</span>
        <div className="pb-2">
          <RatingStars value={summary.average} size={14} />
          <div className="mt-2 text-[12px] text-ink-muted tabular">
            {total} {total === 1 ? 'review' : 'reviews'}
          </div>
        </div>
      </div>
      <ul className="mt-7 space-y-2.5" aria-label="Rating distribution">
        {rows.map((row) => {
          const pct = total ? Math.round((row.count / total) * 100) : 0;
          return (
            <li key={row.star} className="flex items-center gap-3 text-[12px] text-ink-muted tabular">
              <span className="w-2 text-right">{row.star}</span>
              <span className="relative h-0.5 flex-1 overflow-hidden bg-line">
                <span className="absolute inset-y-0 left-0 bg-ink" style={{ width: `${pct}%` }} />
              </span>
              <span className="w-9 text-right">{total ? `${pct}%` : '—'}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
