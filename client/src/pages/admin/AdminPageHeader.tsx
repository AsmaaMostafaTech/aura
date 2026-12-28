import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { cn } from '@/lib/utils';

interface AdminPageHeaderProps {
  eyebrow?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  /** Right-aligned actions (buttons, filters). */
  actions?: ReactNode;
  /** Full-width row under the title (filters, chips). */
  children?: ReactNode;
  className?: string;
  /** Keep the header compact for detail pages. */
  compact?: boolean;
}

/** Editorial page header: eyebrow, serif title, optional description and actions. */
export function AdminPageHeader({ eyebrow, title, description, actions, children, className, compact }: AdminPageHeaderProps) {
  return (
    <header className={cn('flex flex-col gap-6', compact && 'gap-4', className)}>
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          {eyebrow && <div className="eyebrow mb-3 text-accent">{eyebrow}</div>}
          <h1 className="text-display-sm text-balance text-ink">{title}</h1>
          {description && <p className="mt-2 max-w-2xl text-[14px] leading-relaxed text-ink-muted">{description}</p>}
        </div>
        {actions && <div className="flex shrink-0 flex-wrap items-center gap-3">{actions}</div>}
      </div>
      {children}
    </header>
  );
}

/** Back link used on detail/edit pages. */
export function AdminBackLink({ to, children = 'Back' }: { to: string; children?: ReactNode }) {
  return (
    <Link to={to} className="eyebrow inline-flex items-center gap-2 text-ink-muted transition-colors hover:text-ink">
      <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.5} />
      {children}
    </Link>
  );
}

/** Filter chip row: pills that toggle a single URL param. */
export function FilterChips<T extends string>({
  options,
  value,
  onChange,
  label,
  className,
}: {
  options: { value: T; label: ReactNode; count?: number }[];
  value: T;
  onChange: (v: T) => void;
  label?: string;
  className?: string;
}) {
  return (
    <div className={cn('flex flex-wrap items-center gap-2', className)} role="group" aria-label={label}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            onClick={() => onChange(o.value)}
            aria-pressed={active}
            className={cn(
              'inline-flex h-9 items-center gap-2 rounded-full border px-4 text-[12px] font-semibold tracking-[0.04em] transition-colors',
              active ? 'border-ink bg-ink text-canvas' : 'border-line text-ink-muted hover:border-line-strong hover:text-ink',
            )}
          >
            {o.label}
            {o.count !== undefined && <span className={cn('tabular text-[11px]', active ? 'text-canvas/70' : 'text-ink-faint')}>{o.count}</span>}
          </button>
        );
      })}
    </div>
  );
}
