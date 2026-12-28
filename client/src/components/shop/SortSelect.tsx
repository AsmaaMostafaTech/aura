import { SHOP_SORTS, type ShopSort } from './useShopFilters';
import { cn } from '@/lib/utils';

interface SortSelectProps {
  value: ShopSort;
  onChange: (sort: ShopSort) => void;
  className?: string;
  id?: string;
}

/** Hairline sort control: a native select (keyboard + screen-reader friendly) styled as a typographic field. */
export function SortSelect({ value, onChange, className, id }: SortSelectProps) {
  return (
    <label htmlFor={id} className={cn('inline-flex items-center gap-3', className)}>
      <span className="eyebrow text-ink-muted">Sort</span>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value as ShopSort)}
        className="select-chevron h-10 cursor-pointer appearance-none border-b border-line-strong bg-transparent pr-8 text-[13px] font-medium text-ink transition-colors focus:border-ink focus:outline-none dark:focus:border-ivory"
      >
        {SHOP_SORTS.map((s) => (
          <option key={s.value} value={s.value} className="bg-surface text-ink">
            {s.label}
          </option>
        ))}
      </select>
    </label>
  );
}
