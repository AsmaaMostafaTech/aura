import type { ReactElement, ReactNode } from 'react';
import { ResponsiveContainer } from 'recharts';
import { Inbox } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useThemeStore } from '@/store/theme';
import { CHART, CHART_SERIES, seriesColor } from '@/components/admin/lib';

// ---------------------------------------------------------------------------
// Theme-aware chart colours (the semantic tokens flip in dark mode)
// ---------------------------------------------------------------------------
export function useChartColors() {
  const theme = useThemeStore((s) => s.theme);
  const dark = theme === 'dark';
  return {
    /** Primary series — bronze in both themes. */
    primary: CHART.bronze,
    /** Secondary series — espresso reads on canvas, bronze-light on the dark canvas. */
    secondary: dark ? CHART.bronzeLight : CHART.espresso,
    tertiary: CHART.sand,
    positive: CHART.success,
    grid: dark ? 'rgba(247, 244, 238, 0.08)' : CHART.beige,
    /** Categorical colours; espresso (index 1) is swapped for bronze-light in dark mode. */
    series: (i: number) => (dark && CHART_SERIES[i % CHART_SERIES.length] === CHART.espresso ? CHART.bronzeLight : seriesColor(i)),
  };
}

/** Shared axis styling: no tick marks, faint baseline, small type. */
export const axisProps = {
  tickLine: false,
  axisLine: false,
  tick: { fill: 'currentColor', fontSize: 11, fontFamily: 'inherit' },
  tickMargin: 10,
} as const;

// ---------------------------------------------------------------------------
// Custom tooltip — a small `bg-surface border-line shadow-paper` card
// ---------------------------------------------------------------------------
export interface TooltipEntryLike {
  name?: string | number;
  value?: number | string | ReadonlyArray<number | string>;
  color?: string;
  fill?: string;
  stroke?: string;
  dataKey?: string | number;
  payload?: unknown;
}

interface ChartTooltipProps {
  active?: boolean;
  payload?: ReadonlyArray<TooltipEntryLike>;
  label?: string | number;
  /** Formats the heading shown above the rows. */
  labelFormatter?: (label: string | number | undefined, entries: ReadonlyArray<TooltipEntryLike>) => ReactNode;
  /** Formats each series value. */
  valueFormatter?: (value: number, name: string | number | undefined, entry: TooltipEntryLike) => ReactNode;
  /** Hides entries for which this returns false. */
  filter?: (entry: TooltipEntryLike) => boolean;
  className?: string;
}

export function ChartTooltip({ active, payload, label, labelFormatter, valueFormatter, filter, className }: ChartTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const entries = payload.filter((p) => (filter ? filter(p) : p.value !== undefined && p.value !== null));
  if (entries.length === 0) return null;
  const heading = labelFormatter ? labelFormatter(label, entries) : label;
  return (
    <div className={cn('border border-line bg-surface px-3.5 py-2.5 text-[12px] shadow-paper', className)}>
      {heading !== undefined && heading !== null && heading !== '' && <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">{heading}</div>}
      <div className="space-y-1">
        {entries.map((entry, i) => {
          const raw = Array.isArray(entry.value) ? entry.value[0] : entry.value;
          const numeric = typeof raw === 'number' ? raw : Number(raw);
          return (
            <div key={`${String(entry.dataKey ?? entry.name)}-${i}`} className="flex items-center justify-between gap-5">
              <span className="flex items-center gap-2 text-ink-muted">
                <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: entry.color ?? entry.stroke ?? entry.fill ?? seriesColor(i) }} />
                {entry.name}
              </span>
              <span className="font-semibold tabular text-ink">{valueFormatter ? valueFormatter(numeric, entry.name, entry) : entry.value}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Chart card — eyebrow + title header around a ResponsiveContainer
// ---------------------------------------------------------------------------
interface ChartCardProps {
  title: ReactNode;
  eyebrow?: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  height?: number;
  empty?: boolean;
  emptyTitle?: string;
  children: ReactNode;
  className?: string;
  /** Renders the chart area with a fixed aspect ratio instead of a fixed height (mobile). */
  bodyClassName?: string;
}

export function ChartCard({ title, eyebrow, description, action, height = 260, empty, emptyTitle = 'No data for this period', children, className, bodyClassName }: ChartCardProps) {
  return (
    <section className={cn('flex flex-col', className)}>
      <header className="flex items-start justify-between gap-4 border-b border-line pb-4">
        <div>
          {eyebrow && <div className="eyebrow mb-2 text-accent">{eyebrow}</div>}
          <h3 className="font-display text-[22px] leading-tight text-ink">{title}</h3>
          {description && <p className="mt-1 text-[13px] text-ink-muted">{description}</p>}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </header>
      <div className={cn('relative text-ink-muted', bodyClassName ?? 'mt-5')}>
        {empty ? (
          <div className="flex flex-col items-center justify-center py-14 text-center" style={{ minHeight: Math.min(height, 200) }}>
            <Inbox className="mb-3 h-6 w-6 text-ink-faint" strokeWidth={1.25} />
            <p className="text-[13px] text-ink-muted">{emptyTitle}</p>
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={height}>
            {children as ReactElement}
          </ResponsiveContainer>
        )}
      </div>
    </section>
  );
}
