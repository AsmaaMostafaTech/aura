import { useQuery } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, XAxis, YAxis, Tooltip } from 'recharts';
import { Gauge, Hourglass, PackageX, Star } from 'lucide-react';
import { STYLES } from '@shared/constants';
import { formatPrice } from '@/lib/utils';
import { ErrorState, Skeleton } from '@/components/ui';
import { adminApi } from '@/services';
import { WEEKDAY_ORDER, WEEKDAYS, errorMessage, formatCompact, formatNumber, formatShortDate, weekdayOf } from '@/components/admin/lib';
import { useUrlState } from '@/components/admin/useUrlState';
import { StatCard } from './StatCard';
import { AdminPageHeader } from './AdminPageHeader';
import { AdminTable, type AdminColumn } from './AdminTable';
import { ChartCard, ChartTooltip, axisProps, useChartColors } from './ChartCard';
import { useAdminLiveContext } from './socket';

const dayLabel = (day: string) => new Date(`${day}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const styleLabel = (name: string) => STYLES.find((s) => s.key === name || s.label === name)?.label ?? name;

export default function AnalyticsPage() {
  const { getNumber } = useUrlState();
  const days = getNumber('days', 30);
  const navigate = useNavigate();
  const { connected } = useAdminLiveContext();
  const colors = useChartColors();
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ['admin', 'overview', days], queryFn: () => adminApi.overview(days) });

  if (error) return <ErrorState message={errorMessage(error, 'Analytics could not be loaded')} onRetry={() => void refetch()} />;
  if (isLoading || !data) return <AnalyticsSkeleton />;

  const { kpis } = data;
  const prev = `previous ${days} days`;
  const trend = data.revenueByDay.map((d) => ({ date: dayLabel(d.date), revenue: d.revenue }));
  const styles = data.salesByStyle.map((s) => ({ name: styleLabel(s.name), revenue: s.revenue }));
  const weekdays = WEEKDAY_ORDER.map((wd) => ({ day: WEEKDAYS[wd].slice(0, 3), orders: data.revenueByDay.filter((d) => weekdayOf(d.date) === wd).reduce((n, d) => n + d.orders, 0) }));
  const categories = data.salesByCategory.map((c) => ({ name: c.name, revenue: c.revenue }));

  return (
    <div className="space-y-12">
      <AdminPageHeader eyebrow="Analytics" title={`${days}-day performance`} description="Category mix, style demand and the rhythm of the week. Change the window with the selector above." />

      <div className="grid grid-cols-1 gap-x-8 gap-y-8 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Pending orders" value={formatNumber(kpis.pendingOrders)} hint="awaiting fulfilment" icon={<Hourglass className="h-4 w-4" strokeWidth={1.5} />} onClick={() => navigate('/admin/orders?status=pending')} />
        <StatCard label="Low stock" value={formatNumber(kpis.lowStockCount)} hint="products at or below threshold" icon={<PackageX className="h-4 w-4" strokeWidth={1.5} />} />
        <StatCard label="Pending reviews" value={formatNumber(kpis.pendingReviews)} hint="waiting for moderation" icon={<Star className="h-4 w-4" strokeWidth={1.5} />} />
        <StatCard label="Avg order value" value={formatPrice(kpis.aov)} hint={`${formatNumber(kpis.orders)} orders · ${formatPrice(kpis.revenue)} revenue`} icon={<Gauge className="h-4 w-4" strokeWidth={1.5} />} />
      </div>

      <div className="grid grid-cols-1 gap-10 xl:grid-cols-2">
        <ChartCard eyebrow="Trend" title="Revenue by day" empty={trend.every((d) => d.revenue === 0)}>
          <BarChart data={trend} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barCategoryGap="20%">
            <CartesianGrid vertical={false} stroke={colors.grid} />
            <XAxis dataKey="date" {...axisProps} interval="preserveStartEnd" minTickGap={28} />
            <YAxis {...axisProps} tickFormatter={(v: number) => formatCompact(v)} width={52} />
            <Tooltip cursor={{ fill: 'rgba(165,139,104,0.08)' }} content={<ChartTooltip labelFormatter={(l) => l} valueFormatter={(v) => formatPrice(v)} />} />
            <Bar dataKey="revenue" name="Revenue" fill={colors.primary} radius={[2, 2, 0, 0]} isAnimationActive={false} />
          </BarChart>
        </ChartCard>
        <ChartCard eyebrow="Rhythm" title="Orders by weekday" description="Summed across the selected window">
          <BarChart data={weekdays} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barCategoryGap="24%">
            <CartesianGrid vertical={false} stroke={colors.grid} />
            <XAxis dataKey="day" {...axisProps} />
            <YAxis {...axisProps} allowDecimals={false} width={36} />
            <Tooltip cursor={{ fill: 'rgba(165,139,104,0.08)' }} content={<ChartTooltip labelFormatter={(l) => l} valueFormatter={(v) => `${v} orders`} />} />
            <Bar dataKey="orders" name="Orders" fill={colors.primary} radius={[2, 2, 0, 0]} isAnimationActive={false} />
          </BarChart>
        </ChartCard>
      </div>

      <div className="grid grid-cols-1 gap-10 xl:grid-cols-3">
        <StyleBars data={styles} className="xl:col-span-2" />
        <CategoryMix data={categories} />
      </div>

      <section>
        <div className="mb-4 flex items-end justify-between border-b border-line pb-4">
          <div><div className="eyebrow mb-2 text-accent">Bestsellers</div><h3 className="font-display text-[22px] leading-tight text-ink">Top products</h3></div>
          <Link to="/admin/products" className="eyebrow link-underline text-accent">All products</Link>
        </div>
        <AdminTable columns={topColumns} rows={data.topProducts.slice(0, 10)} rowKey={(p) => p.id} dense emptyTitle="No sales in this window" emptyDescription="Try a longer date range." />
      </section>
      <p className="eyebrow text-ink-faint">{connected ? 'Live data · refreshes when orders arrive' : 'Live updates unavailable'}</p>
    </div>
  );
}


const topColumns: AdminColumn<{ id: string; name: string; slug: string; units: number; revenue: number }>[] = [
  { key: 'name', header: 'Product', render: (p) => <Link to={`/admin/products/${p.id}/edit`} className="font-medium text-ink hover:text-accent">{p.name}</Link> },
  { key: 'units', header: 'Units', align: 'right', render: (p) => <span className="tabular">{p.units}</span> },
  { key: 'revenue', header: 'Revenue', align: 'right', render: (p) => <span className="font-semibold tabular">{formatPrice(p.revenue)}</span> },
];

function StyleBars({ data, className }: { data: { name: string; revenue: number }[]; className?: string }) {
  const c = useChartColors();
  return (
    <ChartCard eyebrow="Style" title="Sales by style" className={className} empty={data.length === 0}>
      <BarChart data={data} layout="vertical" margin={{ top: 4, right: 16, left: 8, bottom: 0 }} barCategoryGap="22%">
        <CartesianGrid horizontal={false} stroke={c.grid} />
        <XAxis type="number" {...axisProps} tickFormatter={(v: number) => formatCompact(v)} />
        <YAxis type="category" dataKey="name" {...axisProps} width={104} />
        <Tooltip cursor={{ fill: 'rgba(165,139,104,0.08)' }} content={<ChartTooltip labelFormatter={(l) => l} valueFormatter={(v) => formatPrice(v)} />} />
        <Bar dataKey="revenue" name="Revenue" radius={[0, 2, 2, 0]} isAnimationActive={false}>
          {data.map((_, i) => <Cell key={i} fill={c.series(i)} />)}
        </Bar>
      </BarChart>
    </ChartCard>
  );
}

function CategoryMix({ data }: { data: { name: string; revenue: number }[] }) {
  const c = useChartColors();
  const total = data.reduce((n, d) => n + d.revenue, 0) || 1;
  return (
    <ChartCard eyebrow="Mix" title="Sales by category" empty={data.length === 0} bodyClassName="mt-5">
      <ul className="space-y-4">
        {data.map((d, i) => (
          <li key={d.name}>
            <div className="mb-1.5 flex items-center justify-between text-[13px]"><span className="flex items-center gap-2 text-ink-soft"><span className="h-2.5 w-2.5" style={{ background: c.series(i) }} />{d.name}</span><span className="font-semibold tabular text-ink">{formatPrice(d.revenue)}</span></div>
            <div className="h-px w-full bg-line"><div className="h-px" style={{ width: `${(d.revenue / total) * 100}%`, background: c.series(i) }} /></div>
          </li>
        ))}
      </ul>
    </ChartCard>
  );
}

function AnalyticsSkeleton() {
  return (
    <div className="space-y-12">
      <div className="space-y-3"><Skeleton className="h-3 w-32" /><Skeleton className="h-10 w-64" /></div>
      <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 xl:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="space-y-3 border-t border-line pt-5"><Skeleton className="h-3 w-24" /><Skeleton className="h-8 w-28" /></div>)}</div>
      <div className="grid grid-cols-1 gap-10 xl:grid-cols-2"><Skeleton className="h-[340px]" /><Skeleton className="h-[340px]" /></div>
      <div className="grid grid-cols-1 gap-10 xl:grid-cols-3"><Skeleton className="h-[340px] xl:col-span-2" /><Skeleton className="h-[340px]" /></div>
      <Skeleton className="h-[360px]" />
    </div>
  );
}
