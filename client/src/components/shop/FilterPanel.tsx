import type { ReactNode } from 'react';
import { MATERIALS, ROOMS, STYLES } from '@shared/constants';
import type { CatalogFacets } from '@shared/types';
import { cn } from '@/lib/utils';
import { PriceRangeInput } from './PriceRangeInput';
import type { ShopFilters } from './useShopFilters';

interface FilterPanelProps {
  filters: ShopFilters;
  facets: CatalogFacets | undefined;
  onUpdate: (patch: Partial<ShopFilters>) => void;
  onClear: () => void;
  activeCount: number;
  className?: string;
}

const sectionLabel = 'eyebrow mb-3 text-ink-muted';

/** Shared visual for a checked box — mirrors the `Checkbox` primitive so both read as one system. */
function Box({ className }: { className?: string }) {
  return (
    <span className={cn('mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center border border-line-strong bg-transparent transition-colors peer-checked:border-ink peer-checked:bg-ink peer-checked:[&>svg]:opacity-100 dark:peer-checked:border-ivory dark:peer-checked:bg-ivory', className)}>
      <svg viewBox="0 0 12 12" className="h-3 w-3 text-canvas opacity-0 transition-opacity duration-200 dark:text-espresso" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
        <path d="M2 6.5 4.5 9 10 3" />
      </svg>
    </span>
  );
}

function FilterSection({ title, children, className }: { title: string; children: ReactNode; className?: string }) {
  return (
    <section className={cn('border-t border-line py-6 first:border-t-0 first:pt-0 last:pb-0', className)}>
      <h3 className={sectionLabel}>{title}</h3>
      {children}
    </section>
  );
}

function CheckboxRow({ label, count, checked, onChange }: { label: string; count?: number; checked: boolean; onChange: (next: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center gap-3 py-[7px] text-[13px] text-ink-soft select-none transition-colors hover:text-ink has-[:checked]:text-ink has-[:focus-visible]:outline-1.5 has-[:focus-visible]:outline-accent">
      <input type="checkbox" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <Box />
      <span className="flex-1">{label}</span>
      {count !== undefined && <span className="text-[12px] text-ink-muted tabular">{count}</span>}
    </label>
  );
}

function RadioRow({ name, label, count, checked, onChange }: { name: string; label: string; count?: number; checked: boolean; onChange: () => void }) {
  return (
    <label className="flex cursor-pointer items-center gap-3 border-b border-line py-3 text-[14px] text-ink-soft select-none transition-colors last:border-b-0 hover:text-ink has-[:checked]:text-ink has-[:focus-visible]:outline-1.5 has-[:focus-visible]:outline-accent">
      <input type="radio" name={name} className="peer sr-only" checked={checked} onChange={onChange} />
      <span aria-hidden className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center">
        <span className={cn('h-2 w-2 bg-accent transition-opacity duration-300', checked ? 'opacity-100' : 'opacity-0')} />
      </span>
      <span className="flex-1">{label}</span>
      {count !== undefined && <span className="text-[12px] text-ink-muted tabular">{count}</span>}
    </label>
  );
}

/**
 * Category (single choice), style / room / material (multi), price and availability.
 * Used in the sticky desktop sidebar and inside the mobile drawer. Counts come from the
 * facets endpoint; when facets are unavailable the constant lists still render without counts.
 */
export function FilterPanel({ filters, facets, onUpdate, onClear, activeCount, className }: FilterPanelProps) {
  const categories = facets?.categories ?? [];
  const totalPieces = categories.reduce((n, c) => n + (c.productCount ?? 0), 0);

  const styles = facets?.styles?.length ? facets.styles : STYLES.map((s) => ({ key: s.key, label: s.label, count: 0 }));
  const rooms = facets?.rooms?.length ? facets.rooms : ROOMS.map((r) => ({ key: r.key, label: r.label, count: 0 }));
  const materials = facets?.materials?.length ? facets.materials : MATERIALS.map((m) => ({ key: m.key, label: m.label, count: 0 }));

  const toggle = (key: 'style' | 'room' | 'material', value: string, on: boolean) => {
    const current = filters[key];
    onUpdate({ [key]: on ? [...current, value] : current.filter((v) => v !== value) } as Partial<ShopFilters>);
  };

  return (
    <div className={className}>
      <div className="flex items-center justify-between">
        <span className="eyebrow text-ink-muted">Refine</span>
        {activeCount > 0 && (
          <button type="button" onClick={onClear} className="link-underline text-[11px] font-semibold uppercase tracking-[0.16em] text-ink transition-colors hover:text-accent">
            Clear all
          </button>
        )}
      </div>

      <FilterSection title="Category" className="mt-6">
        <RadioRow name="aura-shop-category" label="All pieces" count={totalPieces || undefined} checked={!filters.category} onChange={() => onUpdate({ category: null })} />
        {categories.map((c) => (
          <RadioRow key={c.id} name="aura-shop-category" label={c.name} count={c.productCount} checked={filters.category === c.slug} onChange={() => onUpdate({ category: c.slug })} />
        ))}
      </FilterSection>

      <FilterSection title="Style">
        {styles.map((s) => (
          <CheckboxRow key={s.key} label={s.label} count={facets ? s.count : undefined} checked={filters.style.includes(s.key)} onChange={(on) => toggle('style', s.key, on)} />
        ))}
      </FilterSection>

      <FilterSection title="Room">
        {rooms.map((r) => (
          <CheckboxRow key={r.key} label={r.label} count={facets ? r.count : undefined} checked={filters.room.includes(r.key)} onChange={(on) => toggle('room', r.key, on)} />
        ))}
      </FilterSection>

      <FilterSection title="Material">
        {materials.map((m) => (
          <CheckboxRow key={m.key} label={m.label} count={facets ? m.count : undefined} checked={filters.material.includes(m.key)} onChange={(on) => toggle('material', m.key, on)} />
        ))}
      </FilterSection>

      <FilterSection title="Price (USD)">
        <PriceRangeInput value={{ min: filters.minPrice, max: filters.maxPrice }} range={facets?.priceRange} onCommit={(r) => onUpdate({ minPrice: r.min, maxPrice: r.max })} />
      </FilterSection>

      <FilterSection title="Availability">
        <button type="button" role="switch" aria-checked={filters.inStock} onClick={() => onUpdate({ inStock: !filters.inStock })} className="flex w-full cursor-pointer items-center justify-between gap-3 py-1 text-[13px] text-ink-soft transition-colors hover:text-ink has-[:focus-visible]:outline-1.5">
          <span>In stock only</span>
          <span aria-hidden className={cn('relative inline-flex h-5 w-10 shrink-0 items-center border transition-colors duration-300', filters.inStock ? 'border-ink bg-ink dark:border-ivory dark:bg-ivory' : 'border-line-strong bg-transparent')}>
            <span className={cn('absolute h-3.5 w-3.5 transition-[left,background-color] duration-300 ease-out-expo', filters.inStock ? 'left-[22px] bg-canvas dark:bg-espresso' : 'left-[2px] bg-ink dark:bg-ivory')} />
          </span>
        </button>
      </FilterSection>
    </div>
  );
}
