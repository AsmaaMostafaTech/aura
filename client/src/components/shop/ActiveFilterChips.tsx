import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { Badge } from '@/components/ui';

export interface FilterChip {
  key: string;
  label: string;
  onRemove: () => void;
}

interface ActiveFilterChipsProps {
  chips: FilterChip[];
  onClearAll?: () => void;
  className?: string;
}

/** Removable pills for every active filter, each with its own × and a "Clear all" escape hatch. */
export function ActiveFilterChips({ chips, onClearAll, className }: ActiveFilterChipsProps) {
  if (chips.length === 0) return null;
  return (
    <div className={className} aria-label="Active filters">
      <AnimatePresence initial={false} mode="popLayout">
        {chips.map((chip) => (
          <motion.span
            key={chip.key}
            layout
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
            className="inline-flex"
          >
            <Badge tone="neutral" className="gap-2 rounded-full py-1 pl-3 pr-1 text-[10px]">
              <span>{chip.label}</span>
              <button
                type="button"
                onClick={chip.onRemove}
                aria-label={`Remove filter ${chip.label}`}
                className="flex h-5 w-5 items-center justify-center text-ink-muted transition-colors hover:bg-ink/10 hover:text-ink"
              >
                <X className="h-3 w-3" strokeWidth={1.5} />
              </button>
            </Badge>
          </motion.span>
        ))}
      </AnimatePresence>
      {onClearAll && (
        <button type="button" onClick={onClearAll} className="link-underline text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-muted transition-colors hover:text-ink">
          Clear all
        </button>
      )}
    </div>
  );
}
