import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Check, RotateCcw, ShieldCheck, Truck, XCircle } from 'lucide-react';
import { ORDER_STATUS_LABELS } from '@shared/constants';
import type { Order, OrderStatus, ProductDetail } from '@shared/types';
import { checkoutApi, productsApi } from '@/services';
import { useCartStore } from '@/store/cart';
import { useUiStore } from '@/store/ui';
import { formatDate, formatPrice, mediaUrl, cn } from '@/lib/utils';
import { Button, ConfirmDialog, ErrorState, ImageSmart, Skeleton, StatusBadge } from '@/components/ui';
import { useToast } from '@/components/ui/Toast';

const FLOW: OrderStatus[] = ['pending', 'paid', 'shipped', 'delivered'];

export default function OrderDetailPage() {
  const { id = '' } = useParams();
  const { toast } = useToast();
  const setCartOpen = useUiStore((s) => s.setCartOpen);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const { data: order, isLoading, error, refetch } = useQuery({ queryKey: ['order', id], queryFn: () => checkoutApi.order(id), enabled: Boolean(id) });

  const cancel = useMutation({
    mutationFn: () => checkoutApi.cancel(id),
    onSuccess: () => {
      setConfirmCancel(false);
      toast({ title: 'Order cancelled', description: 'Stock has been released and any payment will be refunded.', kind: 'success' });
      void refetch();
    },
    onError: (err) => {
      setConfirmCancel(false);
      toast({ title: 'Could not cancel order', description: err instanceof Error ? err.message : undefined, kind: 'error' });
    },
  });

  const buyAgain = useMutation({
    mutationFn: async (o: Order) => {
      const add = useCartStore.getState().add;
      const cache = new Map<string, ProductDetail | null>();
      const detail = async (slug: string) => {
        if (!cache.has(slug)) cache.set(slug, await productsApi.detail(slug).catch(() => null));
        return cache.get(slug) ?? null;
      };
      let added = 0;
      for (const item of o.items) {
        if (!item.productId) continue;
        let options: { optionId: string; valueId: string; name: string; value: string }[] = [];
        let image = item.imageUrl ?? '';
        if (item.slug) {
          const d = await detail(item.slug);
          if (d) {
            image = d.images[0]?.url ?? image;
            options = item.options
              .map((io) => {
                const opt = d.options.find((x) => x.name === io.name);
                const val = opt?.values.find((v) => v.label === io.value);
                return opt && val ? { optionId: opt.id, valueId: val.id, name: opt.name, value: val.label } : null;
              })
              .filter((x): x is NonNullable<typeof x> => x !== null);
          }
        }
        add({ productId: item.productId, slug: item.slug ?? '', name: item.name, image, price: item.unitPrice, compareAtPrice: null, quantity: item.quantity, options, stock: null });
        added += item.quantity;
      }
      return added;
    },
    onSuccess: (n) =>
      toast({
        title: `${n} piece${n === 1 ? '' : 's'} added to your bag`,
        description: 'Configurations are matched to your original order where still available.',
        kind: 'success',
        action: { label: 'View bag', onClick: () => setCartOpen(true) },
      }),
    onError: () => toast({ title: 'Could not add to bag', description: 'Please try again.', kind: 'error' }),
  });

  if (isLoading)
    return (
      <div className="container-x pt-28">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="mt-6 h-12 w-1/2" />
        <div className="mt-12 grid gap-14 lg:grid-cols-12">
          <Skeleton className="h-72 lg:col-span-7" />
          <Skeleton className="h-72 lg:col-span-5" />
        </div>
      </div>
    );
  if (error || !order)
    return (
      <div className="container-x pt-28">
        <ErrorState message={error instanceof Error ? error.message : 'We could not find this order.'} onRetry={() => refetch()} className="border border-line" />
      </div>
    );

  const a = order.shippingAddress;
  const cancelled = order.status === 'cancelled';
  const lastEvent = order.statusHistory[order.statusHistory.length - 1];
  const paymentLabel = order.paymentMethod === 'stripe' ? 'Card via Stripe' : order.paymentMethod === 'test' ? 'Test payment' : 'Not charged';

  return (
    <div className="container-x pt-28">
      <header className="flex flex-wrap items-end justify-between gap-6 border-b border-line pb-10">
        <div>
          <span className="eyebrow text-accent">Order {order.number}</span>
          <h1 className="mt-3 text-display-md text-ink">{cancelled ? 'Order cancelled' : lastEvent ? ORDER_STATUS_LABELS[lastEvent.status] : 'Your order'}</h1>
          <p className="mt-3 text-[14px] text-ink-muted">
            Placed {formatDate(order.placedAt)} · {order.items.length} item{order.items.length === 1 ? '' : 's'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <StatusBadge status={order.status} />
          <StatusBadge status={order.paymentStatus} />
          {order.status === 'pending' && (
            <Button variant="danger" size="sm" onClick={() => setConfirmCancel(true)}>
              Cancel order
            </Button>
          )}
          <Button variant="outline" size="sm" loading={buyAgain.isPending} onClick={() => buyAgain.mutate(order)} icon={<RotateCcw className="h-4 w-4" />} disabled={order.items.every((i) => !i.productId)}>
            Buy again
          </Button>
        </div>
      </header>

      <div className="grid gap-14 py-14 lg:grid-cols-12 lg:gap-10">
        <section className="space-y-14 lg:col-span-7">
          <div>
            <h2 className="font-display text-[28px] text-ink">Progress</h2>
            <ol className="mt-8 space-y-0">
              {FLOW.map((s, i) => {
                const ev = order.statusHistory.find((h) => h.status === s);
                const isLast = lastEvent?.status === s && !cancelled;
                const done = Boolean(ev) && !isLast;
                const skipped = cancelled && !ev;
                return (
                  <li key={s} className="relative flex gap-5 pb-8 last:pb-0">
                    {i < FLOW.length - 1 && <span className={cn('absolute left-[11px] top-7 h-[calc(100%-1rem)] w-px', ev ? 'bg-ink/40' : 'bg-line')} aria-hidden />}
                    <span className={cn('relative flex h-6 w-6 shrink-0 items-center justify-center rounded-full border', done ? 'border-ink bg-ink text-canvas' : isLast ? 'border-accent bg-accent text-accent-ink' : skipped ? 'border-line text-ink-faint' : 'border-line-strong text-ink-muted')}>
                      {done ? <Check className="h-3 w-3" strokeWidth={2} /> : isLast ? <span className="h-2 w-2 rounded-full bg-accent-ink" /> : null}
                    </span>
                    <div className="flex-1 pt-0.5">
                      <div className="flex items-baseline justify-between gap-4">
                        <span className={cn('text-[15px] font-semibold', ev ? 'text-ink' : 'text-ink-muted')}>{ORDER_STATUS_LABELS[s]}</span>
                        {ev && <span className="text-[12px] text-ink-muted tabular">{formatDate(ev.at, 'short')}</span>}
                      </div>
                      <p className="mt-0.5 text-[13px] leading-relaxed text-ink-muted">
                        {s === 'pending' && 'Received by the studio. Stock is reserved.'}
                        {s === 'paid' && 'Payment confirmed. Our workshop is preparing your pieces.'}
                        {s === 'shipped' && 'With our white-glove team. You will receive a two-hour window.'}
                        {s === 'delivered' && 'Delivered, unpacked and assembled in your room.'}
                        {ev?.note ? ` ${ev.note}` : ''}
                      </p>
                    </div>
                  </li>
                );
              })}
              {cancelled && (
                <li className="relative flex gap-5">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-danger bg-danger/10 text-danger">
                    <XCircle className="h-3.5 w-3.5" strokeWidth={1.5} />
                  </span>
                  <div className="flex-1 pt-0.5">
                    <span className="text-[15px] font-semibold text-danger">Cancelled</span>
                    <p className="mt-0.5 text-[13px] leading-relaxed text-ink-muted">{order.statusHistory.find((h) => h.status === 'cancelled')?.at ? formatDate(order.statusHistory.find((h) => h.status === 'cancelled')!.at) : 'This order was cancelled before dispatch.'}</p>
                  </div>
                </li>
              )}
            </ol>
          </div>

          <div>
            <h2 className="font-display text-[28px] text-ink">Items</h2>
            <ul className="mt-6 divide-y divide-line border-t border-line">
              {order.items.map((item) => (
                <li key={item.id} className="flex gap-5 py-5">
                  <div className="h-28 w-24 shrink-0 overflow-hidden bg-surface-2">
                    {item.imageUrl ? <ImageSmart src={mediaUrl(item.imageUrl)} alt={item.name} className="h-full w-full" sizes="96px" /> : <div className="h-full w-full" />}
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col">
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <h3 className="font-display text-[20px] leading-tight text-ink">{item.name}</h3>
                        <p className="mt-1 text-[12px] text-ink-muted tabular">
                          {item.sku} · Qty {item.quantity} × {formatPrice(item.unitPrice)}
                        </p>
                        {item.options.length > 0 && <p className="mt-1 text-[11px] uppercase tracking-[0.12em] text-ink-muted">{item.options.map((o) => `${o.name}: ${o.value}`).join(' · ')}</p>}
                      </div>
                      <span className="shrink-0 font-semibold tabular">{formatPrice(item.lineTotal)}</span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
            <dl className="mt-6 space-y-2.5 border-t border-line pt-5 text-[14px]">
              <div className="flex justify-between">
                <dt className="text-ink-muted">Subtotal</dt>
                <dd className="tabular">{formatPrice(order.subtotal)}</dd>
              </div>
              {order.discount > 0 && (
                <div className="flex justify-between">
                  <dt className="text-ink-muted">Discount{order.coupon ? ` (${order.coupon.code})` : ''}</dt>
                  <dd className="tabular text-success">−{formatPrice(order.discount)}</dd>
                </div>
              )}
              <div className="flex justify-between">
                <dt className="text-ink-muted">Delivery</dt>
                <dd className="tabular">{order.shipping === 0 ? 'Complimentary' : formatPrice(order.shipping)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-ink-muted">Tax</dt>
                <dd className="tabular">{formatPrice(order.tax)}</dd>
              </div>
              <div className="flex items-baseline justify-between border-t border-line pt-4">
                <dt className="text-[13px] font-semibold uppercase tracking-[0.16em] text-ink">Total</dt>
                <dd className="font-display text-[26px] text-ink tabular">{formatPrice(order.total)}</dd>
              </div>
            </dl>
          </div>
        </section>

        <aside className="space-y-10 lg:col-span-5">
          <div>
            <h2 className="flex items-center gap-2 font-display text-[28px] text-ink">
              <Truck className="h-5 w-5 text-accent" strokeWidth={1.5} /> Delivery
            </h2>
            <address className="mt-5 border-t border-line pt-5 text-[14px] not-italic leading-relaxed text-ink">
              <span className="block font-semibold">{a.fullName}</span>
              <span className="block">
                {a.line1}
                {a.line2 ? `, ${a.line2}` : ''}
              </span>
              <span className="block">
                {a.city}
                {a.state ? `, ${a.state}` : ''} {a.postalCode}
              </span>
              <span className="block">{a.country}</span>
              <span className="mt-1 block text-ink-muted">{a.phone}</span>
            </address>
          </div>
          <div>
            <h2 className="flex items-center gap-2 font-display text-[28px] text-ink">
              <ShieldCheck className="h-5 w-5 text-accent" strokeWidth={1.5} /> Payment
            </h2>
            <div className="mt-5 space-y-2.5 border-t border-line pt-5 text-[14px]">
              <div className="flex justify-between">
                <span className="text-ink-muted">Method</span>
                <span className="text-ink">{paymentLabel}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-muted">Status</span>
                <StatusBadge status={order.paymentStatus} />
              </div>
              <div className="flex justify-between">
                <span className="text-ink-muted">Receipt</span>
                <span className="text-ink">{order.email}</span>
              </div>
            </div>
            <p className="mt-4 text-[12px] leading-relaxed text-ink-muted">Orders can be cancelled free of charge until payment is confirmed. Every piece carries our 15-year frame guarantee.</p>
          </div>
        </aside>
      </div>

      <ConfirmDialog
        open={confirmCancel}
        title="Cancel this order?"
        description={`Order ${order.number} will be cancelled and the reserved stock released. This cannot be undone.`}
        confirmLabel="Cancel order"
        danger
        loading={cancel.isPending}
        onConfirm={() => cancel.mutate()}
        onCancel={() => setConfirmCancel(false)}
      />
    </div>
  );
}
