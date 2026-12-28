import { useState, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { AlertTriangle } from 'lucide-react';
import { ORDER_STATUS_LABELS } from '@shared/constants';
import type { Order, OrderStatus } from '@shared/types';
import { cn, formatPrice } from '@/lib/utils';
import { Button, ErrorState, ImageSmart, Skeleton, StatusBadge, useToast } from '@/components/ui';
import { adminApi } from '@/services';
import { PAYMENT_METHOD_LABELS, errorMessage, formatDateTime } from '@/components/admin/lib';
import { AdminBackLink, AdminPageHeader } from './AdminPageHeader';
import { useAdminLiveContext } from './socket';

const STATUSES = Object.keys(ORDER_STATUS_LABELS) as OrderStatus[];

export default function OrderDetailPage() {
  const { id = '' } = useParams();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { connected } = useAdminLiveContext();
  const [next, setNext] = useState<OrderStatus>('paid');
  const { data: order, isLoading, error, refetch } = useQuery({ queryKey: ['admin', 'order', id], queryFn: () => adminApi.order(id), enabled: !!id });

  const updateStatus = useMutation({
    mutationFn: (status: OrderStatus) => adminApi.updateOrderStatus(id, status),
    onSuccess: (o) => {
      toast({ title: `Order ${o.number} marked ${ORDER_STATUS_LABELS[o.status]}`, kind: 'success' });
      void queryClient.invalidateQueries({ queryKey: ['admin'] });
    },
    onError: (err) => toast({ title: 'Status not updated', description: errorMessage(err), kind: 'error' }),
  });

  if (isLoading) return <DetailSkeleton />;
  if (error || !order) return <ErrorState message={errorMessage(error, 'Order not found')} onRetry={() => void refetch()} className="py-24" />;

  const customerHref = order.userId ? `/admin/customers?open=${order.userId}` : `/admin/customers?q=${encodeURIComponent(order.email)}`;
  const options = STATUSES.filter((s) => s !== order.status);

  return (
    <div className="space-y-10">
      <AdminBackLink to="/admin/orders">Orders</AdminBackLink>
      <AdminPageHeader
        compact
        eyebrow={`${order.number} · placed ${formatDateTime(order.placedAt)}`}
        title={order.shippingAddress.fullName}
        description={<span className="flex flex-wrap items-center gap-3"><StatusBadge status={order.status} /> <StatusBadge status={order.paymentStatus} /> <span className="text-ink-muted">{order.email}</span></span>}
        actions={
          <form onSubmit={(e) => { e.preventDefault(); updateStatus.mutate(next); }} className="flex items-end gap-2">
            <div className="flex flex-col gap-2">
              <label htmlFor="status" className="eyebrow text-ink-muted">Set status</label>
              <select id="status" value={next} onChange={(e) => setNext(e.target.value as OrderStatus)} className="select-chevron h-11 border-b border-line-strong bg-transparent pr-9 text-[14px] text-ink outline-none focus:border-ink">
                {options.map((s) => <option key={s} value={s} className="bg-surface text-ink">{ORDER_STATUS_LABELS[s]}</option>)}
              </select>
            </div>
            <Button type="submit" size="md" loading={updateStatus.isPending} disabled={options.length === 0}>Update</Button>
          </form>
        }
      />

      <div className="grid grid-cols-1 gap-10 xl:grid-cols-3">
        <section className="xl:col-span-2">
          <h3 className="eyebrow mb-4 border-b border-line pb-3 text-ink-muted">Items</h3>
          <ul className="divide-y divide-line">
            {order.items.map((item) => (
              <li key={item.id} className="flex items-center gap-4 py-4">
                <ImageSmart src={item.imageUrl ?? ''} alt={item.name} className="h-16 w-14 shrink-0" />
                <div className="min-w-0 flex-1">
                  {item.slug ? <Link to={`/product/${item.slug}`} className="font-medium text-ink hover:text-accent">{item.name}</Link> : <span className="font-medium text-ink">{item.name}</span>}
                  <p className="text-[12px] text-ink-muted">{item.sku}{item.options.length > 0 && ` · ${item.options.map((o) => `${o.name}: ${o.value}`).join(' · ')}`}</p>
                </div>
                <span className="w-14 text-right text-[13px] text-ink-muted tabular">{item.quantity} ×</span>
                <span className="w-24 text-right font-semibold tabular">{formatPrice(item.lineTotal)}</span>
              </li>
            ))}
          </ul>
          <dl className="mt-6 ml-auto w-full max-w-xs space-y-2 border-t border-line pt-4 text-[13px]">
            <Row label="Subtotal" value={formatPrice(order.subtotal)} />
            {order.discount > 0 && <Row label={`Discount${order.coupon ? ` (${order.coupon.code})` : ''}`} value={`−${formatPrice(order.discount)}`} tone="success" />}
            <Row label="Shipping" value={order.shipping === 0 ? 'Free' : formatPrice(order.shipping)} />
            <Row label="Tax" value={formatPrice(order.tax)} />
            <Row label="Total" value={formatPrice(order.total)} strong />
          </dl>
        </section>

        <div className="space-y-10">
          <section>
            <h3 className="eyebrow mb-4 border-b border-line pb-3 text-ink-muted">Customer</h3>
            <p className="font-medium text-ink">{order.shippingAddress.fullName}</p>
            <p className="text-[13px] text-ink-muted">{order.email}</p>
            <Link to={customerHref} className="eyebrow mt-3 inline-block text-accent">Customer record</Link>
          </section>
          <section>
            <h3 className="eyebrow mb-4 border-b border-line pb-3 text-ink-muted">Shipping address</h3>
            <address className="text-[13px] not-italic leading-relaxed text-ink-soft">
              {order.shippingAddress.line1}{order.shippingAddress.line2 ? <><br />{order.shippingAddress.line2}</> : null}<br />
              {order.shippingAddress.city}, {order.shippingAddress.state} {order.shippingAddress.postalCode}<br />
              {order.shippingAddress.country}
              {order.shippingAddress.phone && <><br />{order.shippingAddress.phone}</>}
            </address>
          </section>
          <section>
            <h3 className="eyebrow mb-4 border-b border-line pb-3 text-ink-muted">Payment</h3>
            <dl className="space-y-2 text-[13px]">
              <Row label="Method" value={order.paymentMethod ? PAYMENT_METHOD_LABELS[order.paymentMethod] ?? order.paymentMethod : '—'} />
              <Row label="Status" value={<StatusBadge status={order.paymentStatus} />} />
              {order.paymentIntentId && <Row label="Intent" value={<span className="font-mono text-[11px] break-all">{order.paymentIntentId}</span>} />}
            </dl>
          </section>
          <section>
            <h3 className="eyebrow mb-4 border-b border-line pb-3 text-ink-muted">Status history</h3>
            <ol className="relative ml-1.5 space-y-5 border-l border-line pl-5">
              {order.statusHistory.map((ev, i) => (
                <li key={`${ev.status}-${ev.at}-${i}`} className="relative">
                  <span className={cn('absolute top-1 -left-[26px] h-2 w-2 rounded-full', i === order.statusHistory.length - 1 ? 'bg-accent' : 'bg-line-strong')} />
                  <p className="text-[13px] font-semibold text-ink">{ORDER_STATUS_LABELS[ev.status] ?? ev.status}{ev.note && <span className="font-normal text-ink-muted"> — {ev.note}</span>}</p>
                  <p className="text-[12px] text-ink-muted">{formatDateTime(ev.at)}</p>
                </li>
              ))}
            </ol>
          </section>
        </div>
      </div>
      <p className="flex items-center gap-2 text-[12px] text-ink-muted">{connected ? 'Live: status changes sync in real time.' : <><AlertTriangle className="h-3.5 w-3.5" strokeWidth={1.5} /> Live updates unavailable.</>}</p>
    </div>
  );
}

function Row({ label, value, strong, tone }: { label: string; value: ReactNode; strong?: boolean; tone?: 'success' }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <dt className="text-ink-muted">{label}</dt>
      <dd className={cn('tabular', strong ? 'text-[16px] font-semibold text-ink' : 'text-ink-soft', tone === 'success' && 'text-success')}>{value}</dd>
    </div>
  );
}


function DetailSkeleton() {
  return (
    <div className="space-y-10">
      <Skeleton className="h-3 w-20" />
      <div className="space-y-3"><Skeleton className="h-3 w-48" /><Skeleton className="h-10 w-64" /><Skeleton className="h-4 w-40" /></div>
      <div className="grid grid-cols-1 gap-10 xl:grid-cols-3"><Skeleton className="h-[360px] xl:col-span-2" /><Skeleton className="h-[360px]" /></div>
    </div>
  );
}
