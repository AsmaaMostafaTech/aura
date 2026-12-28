import { useEffect, useId, useState } from 'react';
import { cn } from '@/lib/utils';

export interface PriceRange {
  min: number | null;
  max: number | null;
}

interface PriceRangeInputProps {
  value: PriceRange;
  /** Catalogue bounds in cents, used for placeholders and the track. */
  range: { min: number; max: number } | undefined;
  onCommit: (range: PriceRange) => void;
  className?: string;
}

const formatDollars = (n: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(n);
const parseDollars = (raw: string): number | null => {
  const cleaned = raw.replace(/[^0-9]/g, '');
  if (!cleaned) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? Math.min(n, 10_000_000) : null;
};

/**
 * Two dollar inputs ("From" / "To") that commit on blur or Enter so the grid is not refetched
 * per keystroke. A hairline track beneath shows the selected span within the catalogue range.
 */
export function PriceRangeInput({ value, range, onCommit, className }: PriceRangeInputProps) {
  const id = useId();
  const lo = range ? Math.floor(range.min / 100) : 0;
  const hi = range ? Math.ceil(range.max / 100) : 0;
  const [draft, setDraft] = useState({ min: value.min === null ? '' : String(value.min), max: value.max === null ? '' : String(value.max) });

  // Keep the inputs in sync when the range changes from elsewhere (chips, clear all, back button).
  useEffect(() => {
    setDraft({ min: value.min === null ? '' : String(value.min), max: value.max === null ? '' : String(value.max) });
  }, [value.min, value.max]);

  const commit = () => {
    let min = parseDollars(draft.min);
    let max = parseDollars(draft.max);
    if (min !== null && max !== null && min > max) [min, max] = [max, min];
    if (min !== value.min || max !== value.max) onCommit({ min, max });
    else setDraft({ min: min === null ? '' : String(min), max: max === null ? '' : String(max) });
  };

  const span = Math.max(hi - lo, 1);
  const pct = (v: number | null, fallback: number) => (v === null ? fallback : Math.min(100, Math.max(0, ((v - lo) / span) * 100)));
  const left = pct(value.min, 0);
  const right = pct(value.max, 100);

  const field = 'h-10 w-full border-b border-line-strong bg-transparent tabular text-[15px] text-ink placeholder:text-ink-faint focus:border-ink focus:outline-none dark:focus:border-ivory';

  return (
    <div className={className}>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label htmlFor={`${id}-min`} className="eyebrow mb-2 block text-ink-faint">
            From
          </label>
          <div className="flex items-center gap-1">
            <span className="text-[14px] text-ink-muted">$</span>
            <input id={`${id}-min`} type="number" inputMode="numeric" min={0} placeholder={lo ? String(lo) : '0'} value={draft.min} onChange={(e) => setDraft((d) => ({ ...d, min: e.target.value }))} onBlur={commit} onKeyDown={(e) => e.key === 'Enter' && commit()} className={field} />
          </div>
        </div>
        <div>
          <label htmlFor={`${id}-max`} className="eyebrow mb-2 block text-ink-faint">
            To
          </label>
          <div className="flex items-center gap-1">
            <span className="text-[14px] text-ink-muted">$</span>
            <input id={`${id}-max`} type="number" inputMode="numeric" min={0} placeholder={hi ? String(hi) : '—'} value={draft.max} onChange={(e) => setDraft((d) => ({ ...d, max: e.target.value }))} onBlur={commit} onKeyDown={(e) => e.key === 'Enter' && commit()} className={field} />
          </div>
        </div>
      </div>

      {/* Range representation: catalogue span as a hairline, selection as an inked segment */}
      <div className="relative mt-6 h-px bg-line-strong" aria-hidden>
        <div className={cn('absolute -top-px h-[3px] bg-ink transition-[left,right] duration-500 ease-out-expo')} style={{ left: `${left}%`, right: `${100 - right}%` }} />
        <span className="absolute -top-[5px] h-[11px] w-[11px] bg-ink transition-[left] duration-500 ease-out-expo" style={{ left: `calc(${left}% - 5px)` }} />
        <span className="absolute -top-[5px] h-[11px] w-[11px] bg-ink transition-[left] duration-500 ease-out-expo" style={{ left: `calc(${right}% - 5px)` }} />
      </div>
      <div className="mt-3 flex justify-between text-[11px] tabular text-ink-faint">
        <span>{formatDollars(lo)}</span>
        <span>{formatDollars(hi)}</span>
      </div>
    </div>
  );
}
