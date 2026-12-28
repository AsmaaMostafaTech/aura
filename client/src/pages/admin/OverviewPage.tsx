import type { ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, XAxis, YAxis, Tooltip } from 'recharts';
import { ArrowRight, DollarSign, PackageX, ShoppingBag, Star, Users } from 'lucide-react';
import type { AdminOverview } from '@shared/types';
import { cn, formatPrice } from '@/lib/utils';
import { Button, ErrorState, Skeleton, StatusBadge } from '@/components/ui';
import { adminApi } from '@/services';
import { CHART, formatCompact, formatDateTime, errorMessage, formatNumber, formatShortDate } from '@/components/admin/lib';
import { useUrlState } from '@/components/admin/useUrlState';
import { StatCard } from './StatCard';
import { AdminPageHeader } from './AdminPageHeader';
import { AdminTable, type AdminColumn } from './AdminTable';
import { ChartCard, ChartTooltip, axisProps, useChartColors } from './ChartCard';
import { useAdminLiveContext } from './socket';

const dayLabel = (day: string) => new Date(`${day}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });

export default function OverviewPage() {
  const { getNumber } = useUrlState();
  const days = getNumber('days', 30);
  const navigate = useNavigate();
  const { connected } = useAdminLiveContext();
  const { data, isLoading, error, refetch, isFetching } = useQuery({ queryKey: ['admin', 'overview', days], queryFn: () => adminApi.overview(days) });

  if (error) return <ErrorState message={errorMessage(error, 'The overview could not be loaded')} onRetry={() => void refetch()} />;
  if (isLoading || !data) return <OverviewSkeleton />;

  const { kpis } = data;
  const prev = `previous ${days} days`;
  const revenueData = data.revenueByDay.map((d) => ({ date: dayLabel(d.date), revenue: d.revenue, orders: d.orders }));
  const categoryData = data.salesByCategory.map((c) => ({ ...c, shortName: c.name }));
  const totalCategoryRevenue = categoryData.reduce((n, c) => n + c.revenue, 0) || 1;

  return (
    <div className="space-y-12">
      <AdminPageHeader
        eyebrow="Studio overview"
        title={`The last ${days} days`}
        description="Revenue, orders and catalogue health at a glance. Figures refresh live as orders arrive."
        actions={isFetching && !isLoading ? <span className="eyebrow text-ink-muted">Updating…</span> : <span className="eyebrow flex items-center gap-2 text-ink-muted"><span className={cn('h-1.5 w-1.5 rounded-full', connected ? 'bg-success' : 'bg-ink-faint')} />{connected ? 'Live' : 'Offline'}</span>}
      />

      <div className="grid grid-cols-1 gap-x-8 gap-y-8 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Revenue" value={formatPrice(kpis.revenue)} change={kpis.revenueChange} previousLabel={prev} icon={<DollarSign className="h-4 w-4" strokeWidth={1.5} />} />
        <StatCard label="Orders" value={formatNumber(kpis.orders)} change={kpis.ordersChange} previousLabel={prev} icon={<ShoppingBag className="h-4 w-4" strokeWidth={1.5} />} />
        <StatCard label="Customers" value={formatNumber(kpis.customers)} change={kpis.customersChange} previousLabel={prev} icon={<Users className="h-4 w-4" strokeWidth={1.5} />} />
        <StatCard label="Avg order value" value={formatPrice(kpis.aov)} hint={`${kpis.orders ? (kpis.revenue / kpis.aov).toFixed(0) : 0} paid orders in range`} icon={<ArrowRight className="h-4 w-4" strokeWidth={1.5} />} />
      </div>

      <div className="grid grid-cols-1 gap-10 xl:grid-cols-3">
        <RevenueChart className="xl:col-span-2" data={revenueData} />
        <CategoryDonut data={categoryData} total={totalCategoryRevenue} />
      </div>

      <div className="grid grid-cols-1 gap-10 xl:grid-cols-3">
        <section className="xl:col-span-2">
          <ChartHeader eyebrow="Commerce" title="Recent orders" action={<Link to="/admin/orders" className="eyebrow link-underline text-accent">All orders</Link>} />
          <AdminTable
            columns={recentOrderColumns}
            rows={data.recentOrders.slice(0, 8)}
            rowKey={(o) => o.id}
            dense
            maxHeight={420}
            onRowClick={(o) => navigate(`/admin/orders/${o.id}`)}
            emptyTitle="No orders yet"
            emptyDescription="New orders appear here the moment they are placed."
          />
          <p className="mt-3 text-[12px] text-ink-muted">Click an order number to open it.</p>
        </section>
        <div className="space-y-10">
          <section>
            <ChartHeader eyebrow="Bestsellers" title="Top products" action={<Link to="/admin/analytics" className="eyebrow link-underline text-accent">Analytics</Link>} />
            <ol className="divide-y divide-line border-t border-line">
              {data.topProducts.slice(0, 5).map((p, i) => (
                <li key={p.id} className="flex items-center gap-4 py-3 text-[13px]">
                  <span className="w-5 font-display text-[18px] text-ink-faint tabular">{i + 1}</span>
                  <Link to={`/admin/products/${p.id}/edit`} className="min-w-0 flex-1 truncate font-medium text-ink hover:text-accent">{p.name}</Link>
                  <span className="text-ink-muted tabular">{p.units} sold</span>
                  <span className="w-20 text-right font-semibold tabular">{formatPrice(p.revenue)}</span>
                </li>
              ))}
              {data.topProducts.length === 0 && <li className="py-8 text-center text-[13px] text-ink-muted">No sales in this period.</li>}
            </ol>
          </section>
          <section>
            <ChartHeader eyebrow="Catalogue" title="Low stock" action={<Link to="/admin/inventory?view=low" className="eyebrow link-underline text-accent">Inventory</Link>} />
            <ul className="divide-y divide-line border-t border-line">
              {data.lowStock.slice(0, 6).map((p) => (
                <li key={p.id} className="flex items-center gap-3 py-3 text-[13px]">
                  <PackageX className={cn('h-4 w-4 shrink-0', p.stock <= 0 ? 'text-danger' : 'text-warning')} strokeWidth={1.5} />
                  <Link to={`/admin/products/${p.id}/edit`} className="min-w-0 flex-1 truncate text-ink hover:text-accent">{p.name}</Link>
                  <span className="text-ink-muted tabular">{p.sku}</span>
                  <span className={cn('w-12 text-right font-semibold tabular', p.stock <= 0 ? 'text-danger' : 'text-warning')}>{p.stock}</span>
                </li>
              ))}
              {data.lowStock.length === 0 && <li className="py-8 text-center text-[13px] text-ink-muted">Everything is well stocked.</li>}
            </ul>
          </section>
          <Link to="/admin/reviews?status=pending" className="flex items-center justify-between border-t border-line pt-4 text-[13px] text-ink transition-colors hover:text-accent">
            <span className="flex items-center gap-2"><Star className="h-4 w-4 text-accent" strokeWidth={1.5} /> Reviews awaiting moderation</span>
            <span className="font-semibold tabular">{kpis.pendingReviews}</span>
          </Link>
        </div>
      </div>
    </div>
  );
}

const recentOrderColumns: AdminColumn<AdminOverview['recentOrders'][number]>[] = [
  { key: 'number', header: 'Order', render: (o) => <Link to={`/admin/orders/${o.id}`} className="font-semibold text-ink hover:text-accent" onClick={(e) => e.stopPropagation()}>{o.number}</Link> },
  { key: 'customer', header: 'Customer', render: (o) => <span className="text-ink-soft">{o.customer}</span> },
  { key: 'total', header: 'Total', align: 'right', render: (o) => <span className="tabular">{formatPrice(o.total)}</span> },
  { key: 'status', header: 'Status', render: (o) => <StatusBadge status={o.status} /> },
  { key: 'date', header: 'Placed', align: 'right', render: (o) => <span className="text-ink-muted tabular">{formatShortDate(o.placedAt)}</span> },
];

function ChartHeader({ eyebrow, title, action }: { eyebrow: string; title: string; action?: ReactNode }) {
  return (
    <div className="flex items-end justify-between gap-4 border-b border-line pb-4">
      <div><div className="eyebrow mb-2 text-accent">{eyebrow}</div><h3 className="font-display text-[22px] leading-tight text-ink">{title}</h3></div>
      {action}
    </div>
  );
}

function RevenueChart({ data, className }: { data: { date: string; revenue: number; orders: number }[]; className?: string }) {
  const c = useChartColors();
  return (
    <ChartCard eyebrow="Revenue" title="Revenue & orders" description="Daily totals across the period" className={className} empty={data.every((d) => d.revenue === 0)} action={<Legend items={[{ label: 'Revenue', color: c.primary }, { label: 'Orders', color: c.secondary }]} />}>
      <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={c.primary} stopOpacity={0.28} />
            <stop offset="100%" stopColor={c.primary} stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} stroke={c.grid} />
        <XAxis dataKey="date" {...axisProps} interval="preserveStartEnd" minTickGap={28} />
        <YAxis yAxisId="left" {...axisProps} tickFormatter={(v: number) => formatCompact(v)} width={52} />
        <YAxis yAxisId="right" orientation="right" {...axisProps} allowDecimals={false} width={32} />
        <Tooltip cursor={{ stroke: c.grid }} content={<ChartTooltip labelFormatter={(l) => l} valueFormatter={(v, n) => (n === 'Revenue' ? formatPrice(v) : `${v} orders`)} />} />
        <Area yAxisId="left" type="monotone" dataKey="revenue" name="Revenue" stroke={c.primary} strokeWidth={1.5} fill="url(#rev)" isAnimationActive={false} />
        <Area yAxisId="right" type="monotone" dataKey="orders" name="Orders" stroke={c.secondary} strokeWidth={1.25} fill="transparent" isAnimationActive={false} />
      </AreaChart>
    </ChartCard>
  );
}

function Legend({ items }: { items: { label: string; color: string }[] }) {
  return <div className="flex items-center gap-4">{items.map((i) => <span key={i.label} className="flex items-center gap-1.5 text-[11px] text-ink-muted"><span className="h-2 w-2 rounded-full" style={{ background: i.color }} />{i.label}</span>)}</div>;
}

function CategoryDonut({ data, total }: { data: AdminOverview['salesByCategory']; total: number }) {
  const c = useChartColors();
  return (
    <ChartCard eyebrow="Mix" title="Sales by category" empty={data.length === 0} className="xl:col-span-1" bodyClassName="mt-5 flex flex-col items-center gap-6 sm:flex-row sm:items-center sm:gap-6">
      <div className="relative h-[220px] w-[220px] shrink-0">
        <PieChart>
          <Pie data={data} dataKey="revenue" nameKey="name" cx="50%" cy="50%" innerRadius={68} outerRadius={100} paddingAngle={2} stroke="none" isAnimationActive={false}>
            {data.map((_, i) => <Cell key={i} fill={c.series(i)} />)}
          </Pie>
          <Tooltip content={<ChartTooltip valueFormatter={(v) => formatPrice(v)} />} />
        </PieChart>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-display text-[22px] tabular text-ink">{formatCompact(total)}</span>
          <span className="eyebrow text-ink-muted">Revenue</span>
        </div>
      </div>
      <ul className="w-full divide-y divide-line text-[13px]">
        {data.slice(0, 6).map((cat, i) => (
          <li key={cat.name} className="flex items-center gap-2 py-2">
            <span className="h-2.5 w-2.5 shrink-0" style={{ background: c.series(i) }} />
            <span className="min-w-0 flex-1 truncate text-ink-soft">{cat.name}</span>
            <span className="text-ink-muted tabular">{Math.round((cat.revenue / total) * 100)}%</span>
            <span className="w-20 text-right font-semibold tabular text-ink">{formatPrice(cat.revenue)}</span>
          </li>
        ))}
      </ul>
    </ChartCard>
  );
}

function OverviewSkeleton() {
  return (
    <div className="space-y-12">
      <div className="space-y-3"><Skeleton className="h-3 w-32" /><Skeleton className="h-10 w-64" /><Skeleton className="h-4 w-96 max-w-full" /></div>
      <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 xl:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="space-y-3 border-t border-line pt-5"><Skeleton className="h-3 w-24" /><Skeleton className="h-8 w-32" /><Skeleton className="h-3 w-28" /></div>)}</div>
      <div className="grid grid-cols-1 gap-10 xl:grid-cols-3"><Skeleton className="h-[340px] xl:col-span-2" /><Skeleton className="h-[340px]" /></div>
      <div className="grid grid-cols-1 gap-10 xl:grid-cols-3"><Skeleton className="h-[360px] xl:col-span-2" /><Skeleton className="h-[360px]" /></div>
    </div>
  );
}
