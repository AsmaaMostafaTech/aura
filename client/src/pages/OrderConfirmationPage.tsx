import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, ArrowUpRight, MailCheck, Sparkles, Truck } from 'lucide-react';
import { checkoutApi } from '@/services';
import { formatDate, formatPrice, mediaUrl } from '@/lib/utils';
import { Button, ErrorState, ImageSmart, Skeleton, StatusBadge } from '@/components/ui';

export default function OrderConfirmationPage() {
  const { id = '' } = useParams();
  const { data: order, isLoading, error, refetch } = useQuery({ queryKey: ['order', id], queryFn: () => checkoutApi.order(id), enabled: Boolean(id) });

  if (isLoading)
    return (
      <div className="container-x pt-28">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="mt-6 h-14 w-2/3" />
        <div className="mt-16 grid gap-14 lg:grid-cols-12">
          <Skeleton className="h-64 lg:col-span-7" />
          <Skeleton className="h-64 lg:col-span-5" />
        </div>
      </div>
    );
  if (error || !order)
    return (
      <div className="container-x pt-28">
        <ErrorState message={error instanceof Error ? error.message : 'We could not find this order.'} onRetry={() => refetch()} className="border border-line" />
      </div>
    );

  const firstName = order.shippingAddress.fullName.split(' ')[0] || 'there';
  const placed = new Date(order.placedAt);
  const earliest = new Date(placed.getTime() + 14 * 86_400_000);
  const latest = new Date(placed.getTime() + 28 * 86_400_000);
  const a = order.shippingAddress;
  const paymentLabel = order.paymentMethod === 'stripe' ? 'Card via Stripe' : 'Test payment';
  const paymentPaid = order.paymentStatus === 'paid';

  return (
    <div className="container-x pt-28">
      <header className="grid gap-10 border-b border-line pb-12 lg:grid-cols-12 lg:items-end">
        <div className={order.status === 'cancelled' ? '' : 'lg:col-span-8'}>
          <span className="eyebrow text-accent">Order confirmed</span>
          <h1 className="mt-4 text-display-lg text-ink text-balance">Thank you, {firstName}.</h1>
          <p className="mt-6 max-w-xl text-[15px] leading-relaxed text-ink-muted md:text-[17px]">
            Your order has been received by our studio. Each piece is inspected, wrapped and dispatched by our white-glove team, and we will write to you at every step.
          </p>
        </div>
        <dl className="grid grid-cols-2 gap-6 border-t border-line pt-6 lg:col-span-4 lg:border-l lg:border-t-0 lg:pl-10 lg:pt-0">
          <div>
            <dt className="eyebrow text-ink-muted">Order number</dt>
            <dd className="mt-2 font-display text-[26px] text-ink tabular">{order.number}</dd>
          </div>
          <div>
            <dt className="eyebrow text-ink-muted">Placed</dt>
            <dd className="mt-2 text-[15px] text-ink">{formatDate(order.placedAt)}</dd>
          </div>
          <div>
            <dt className="eyebrow text-ink-muted">Status</dt>
            <dd className="mt-2 flex items-center gap-2">
              <StatusBadge status={order.status} />
              {!paymentPaid && order.status !== 'cancelled' && <StatusBadge status={order.paymentStatus} />}
            </dd>
          </div>
          <div>
            <dt className="eyebrow text-ink-muted">Total</dt>
            <dd className="mt-2 text-[15px] font-semibold text-ink tabular">{formatPrice(order.total)}</dd>
          </div>
        </dl>
      </header>

      {!paymentPaid && order.status !== 'cancelled' && (
        <p className="mt-8 flex items-start gap-3 border border-line bg-surface-2/60 px-5 py-4 text-[13px] leading-relaxed text-ink-muted">
          <MailCheck className="mt-0.5 h-4 w-4 shrink-0 text-accent" strokeWidth={1.5} />
          Your payment is being confirmed by the bank. This page will update as soon as it clears — usually within a minute.
        </p>
      )}

      <div className="grid gap-14 py-14 lg:grid-cols-12 lg:gap-10">
        <section className="lg:col-span-7" aria-label="Your pieces">
          <h2 className="font-display text-[28px] text-ink">Your pieces</h2>
          <ul className="mt-6 divide-y divide-line border-t border-line">
            {order.items.map((item) => (
              <li key={item.id} className="flex gap-5 py-5">
                <div className="h-28 w-24 shrink-0 overflow-hidden bg-surface-2">
                  {item.imageUrl ? <ImageSmart src={mediaUrl(item.imageUrl)} alt={item.name} className="h-full w-full" sizes="96px" /> : <div className="flex h-full w-full items-center justify-center text-[10px] uppercase tracking-[0.2em] text-ink-faint">No image</div>}
                </div>
                <div className="flex min-w-0 flex-1 flex-col">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <h3 className="truncate font-display text-[20px] leading-tight text-ink">{item.name}</h3>
                      {item.options.length > 0 && <p className="mt-1 text-[11px] uppercase tracking-[0.12em] text-ink-muted">{item.options.map((o) => `${o.name}: ${o.value}`).join(' · ')}</p>}
                    </div>
                    <span className="shrink-0 font-semibold tabular">{formatPrice(item.lineTotal)}</span>
                  </div>
                  <p className="mt-auto text-[12px] text-ink-muted tabular">
                    Qty {item.quantity} · {formatPrice(item.unitPrice)} each
                  </p>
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
                <dt className="text-ink-muted">
                  Discount{order.coupon ? ` (${order.coupon.code})` : ''}
                </dt>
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
              <dd className="font-display text-[28px] text-ink tabular">{formatPrice(order.total)}</dd>
            </div>
          </dl>
        </section>

        <aside className="space-y-10 lg:col-span-5">
          <div>
          <h2 className="flex items-center gap-2 font-display text-[28px] text-ink">
            <Truck className="h-5 w-5 text-accent" strokeWidth={1.5} /> Delivery
          </h2>
          <div className="mt-5 border-t border-line pt-5">
            <p className="eyebrow text-ink-muted">Estimated arrival</p>
            <p className="mt-2 font-display text-[24px] text-ink">
              {formatDate(earliest.toISOString(), 'short')} – {formatDate(latest.toISOString())}
            </p>
            <p className="mt-2 text-[14px] leading-relaxed text-ink-muted">White-glove: delivered to your room of choice, unpacked and assembled. We will email you a two-hour window before dispatch.</p>
          </div>
          <div className="mt-6 border-t border-line pt-5">
            <p className="eyebrow text-ink-muted">Shipping to</p>
            <address className="mt-2 text-[14px] not-italic leading-relaxed text-ink">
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
          </div>
          <div>
            <h2 className="font-display text-[28px] text-ink">Payment</h2>
            <div className="mt-5 border-t border-line pt-5 text-[14px]">
              <div className="flex justify-between">
                <span className="text-ink-muted">Method</span>
                <span className="text-ink">{paymentLabel}</span>
              </div>
              <div className="mt-2 flex justify-between">
                <span className="text-ink-muted">Status</span>
                <StatusBadge status={order.paymentStatus} />
              </div>
              <p className="mt-3 text-[12px] text-ink-muted">A receipt has been sent to {order.email}.</p>
            </div>
          </div>
          <div className="border border-line bg-surface p-6">
            <div className="flex items-center gap-2 eyebrow text-accent">
              <Sparkles className="h-3.5 w-3.5" strokeWidth={1.5} /> Complimentary design consultation
            </div>
            <p className="mt-3 text-[14px] leading-relaxed text-ink-muted">Every order includes a 30-minute consultation with a studio designer — placement, lighting, care, or planning the next room around your new pieces.</p>
          </div>
        </aside>
      </div>

      <div className="flex flex-wrap gap-3 border-t border-line py-10">
        <Button to={`/account/orders/${order.id}`} size="lg" iconRight={<ArrowRight className="h-4 w-4" />}>
          Track your order
        </Button>
        <Button to="/rooms" size="lg" variant="outline" iconRight={<ArrowUpRight className="h-4 w-4" />}>
          Continue exploring
        </Button>
      </div>
    </div>
  );
}
