import type { ProductOption } from '@shared/types';
import { cn } from '@/lib/utils';
import { Swatch } from '@/components/ui';

interface VariantPickerProps {
  options: ProductOption[];
  selection: Record<string, string>;
  onChange: (optionId: string, valueId: string) => void;
  className?: string;
  compact?: boolean;
}

/** Option groups rendered as swatches (colour), material chips and size chips. */
export function VariantPicker({ options, selection, onChange, className, compact }: VariantPickerProps) {
  return (
    <div className={cn('space-y-5', className)}>
      {options.map((option) => {
        const selected = option.values.find((v) => v.id === selection[option.id]) ?? option.values.find((v) => v.isDefault) ?? option.values[0];
        const isColor = option.kind === 'color';
        return (
          <div key={option.id}>
            <div className="mb-2.5 flex items-baseline justify-between gap-3">
              <span className="eyebrow text-ink-muted">{option.name}</span>
              <span className="text-[12px] text-ink-soft">{selected?.label}</span>
            </div>
            {isColor ? (
              <div className="flex flex-wrap gap-2">
                {option.values.map((v) => {
                  const disabled = v.stock !== null && v.stock <= 0;
                  return (
                    <Swatch
                      key={v.id}
                      hex={v.hex ?? '#ccc'}
                      label={disabled ? `${v.label} (out of stock)` : v.priceDelta ? `${v.label} (+$${v.priceDelta / 100})` : v.label}
                      selected={v.id === selected?.id}
                      disabled={disabled}
                      size={28}
                      onClick={() => onChange(option.id, v.id)}
                    />
                  );
                })}
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                {option.values.map((v) => {
                  const disabled = v.stock !== null && v.stock <= 0;
                  const active = v.id === selected?.id;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      disabled={disabled}
                      aria-pressed={active}
                      onClick={() => onChange(option.id, v.id)}
                      className={cn(
                        'inline-flex items-center gap-2 border px-3.5 py-2 text-[13px] transition-colors disabled:cursor-not-allowed disabled:opacity-40',
                        compact ? 'h-9' : 'h-10',
                        active ? 'border-ink bg-ink text-canvas dark:border-ivory dark:bg-ivory dark:text-espresso' : 'border-line text-ink-soft hover:border-line-strong hover:text-ink',
                      )}
                    >
                      {!isColor && v.hex && <span className="h-3 w-3 rounded-full border border-black/10" style={{ background: v.hex }} />}
                      {v.label}
                      {v.priceDelta > 0 && <span className={cn('text-[11px] tabular', active ? 'opacity-70' : 'text-ink-muted')}>+${v.priceDelta / 100}</span>}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
