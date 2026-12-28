import type { ReactNode } from 'react';
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Skeleton } from '@/components/ui';

interface StatCardProps {
  label: string;
  /** Cents → formatted with `formatPrice`; numbers/strings rendered as-is. */
  value: ReactNode;
  /** Percentage change versus the previous period. */
  change?: number | null;
  /** Set when a decrease is the good direction (refunds, cancellations…). */
  invert?: boolean;
  hint?: ReactNode;
  icon?: ReactNode;
  /** Compares "vs previous N days" — used in the change caption. */
  previousLabel?: string;
  loading?: boolean;
  className?: string;
  onClick?: () => void;
}

/** KPI tile: eyebrow label, serif figure, directional change. */
export function StatCard({ label, value, change, invert, hint, icon, previousLabel = 'previous period', loading, className, onClick }: StatCardProps) {
  const hasChange = typeof change === 'number' && Number.isFinite(change);
  const direction = !hasChange || change === 0 ? 'flat' : change > 0 ? 'up' : 'down';
  const good = direction === 'flat' ? null : direction === 'up' ? !invert : invert;
  const Arrow = direction === 'up' ? ArrowUpRight : direction === 'down' ? ArrowDownRight : Minus;

  return (
    <div
      onClick={onClick}
      className={cn('relative flex flex-col gap-3 border-t border-line pt-5', onClick && 'cursor-pointer transition-colors hover:border-line-strong', className)}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={onClick ? (e) => (e.key === 'Enter' || e.key === ' ') && onClick() : undefined}
    >
      <div className="flex items-start justify-between gap-3">
        <span className="eyebrow text-ink-muted">{label}</span>
        {icon && <span className="text-ink-faint">{icon}</span>}
      </div>
      {loading ? (
        <div className="space-y-2">
          <Skeleton className="h-8 w-28" />
          <Skeleton className="h-3 w-20" />
        </div>
      ) : (
        <>
          <div className="font-display text-[32px] leading-none tabular text-ink">{value}</div>
          <div className="flex flex-wrap items-center gap-2 text-[12px]">
            {hasChange && (
              <span className={cn('inline-flex items-center gap-0.5 font-semibold tabular', good === null ? 'text-ink-muted' : good ? 'text-success' : 'text-danger')}>
                <Arrow className="h-3.5 w-3.5" strokeWidth={1.5} />
                {direction === 'flat' ? '0%' : `${change! > 0 ? '+' : ''}${Math.round(change! * 10) / 10}%`}
              </span>
            )}
            {hasChange && <span className="text-ink-muted">vs {previousLabel}</span>}
            {hint && <span className="text-ink-muted">{hint}</span>}
          </div>
        </>
      )}
    </div>
  );
}
