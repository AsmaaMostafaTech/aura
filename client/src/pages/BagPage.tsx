import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Heart, ShoppingBag, Trash2, Truck } from 'lucide-react';
import { FREE_SHIPPING_THRESHOLD } from '@shared/constants';
import { useCartStore, type CartLine } from '@/store/cart';
import { useWishlistStore } from '@/store/wishlist';
import { productsApi } from '@/services';
import { formatPrice, mediaUrl } from '@/lib/utils';
import { Button, EmptyState, Eyebrow, ImageSmart, QuantityStepper, Reveal, SectionHeader, Skeleton } from '@/components/ui';
import { ProductCard } from '@/components/product/ProductCard';
import { CouponBox, TotalsRows, useCoupon } from '@/components/checkout/OrderSummary';
import { useToast } from '@/components/ui/Toast';

export default function BagPage() {
  const lines = useCartStore((s) => s.lines);
  const setQuantity = useCartStore((s) => s.setQuantity);
  const remove = useCartStore((s) => s.remove);
  const subtotal = useCartStore((s) => s.lines.reduce((n, l) => n + l.price * l.quantity, 0));
  const { totals } = useCoupon(subtotal);
  const count = lines.reduce((n, l) => n + l.quantity, 0);
  const { toast } = useToast();
  const navigate = useNavigate();
  const has = useWishlistStore((s) => s.has);
  const toggleWish = useWishlistStore((s) => s.toggle);

  const moveToWishlist = async (line: CartLine) => {
    try {
      if (!has(line.productId)) await toggleWish(line.productId);
      remove(line.key);
      toast({ title: 'Moved to your wishlist', description: line.name, kind: 'success', action: { label: 'View wishlist', onClick: () => navigate('/wishlist') } });
    } catch {
      toast({ title: 'Could not move to wishlist', description: 'Please try again.', kind: 'error' });
    }
  };

  const remaining = Math.max(0, FREE_SHIPPING_THRESHOLD - totals.subtotal);
  const progress = Math.min(100, (totals.subtotal / FREE_SHIPPING_THRESHOLD) * 100);

  return (
    <div className="container-x pt-28">
      <header className="border-b border-line pb-10">
        <Eyebrow className="block">Your bag</Eyebrow>
        <h1 className="mt-4 text-display-md text-ink text-balance">
          {count === 0 ? 'Nothing here yet.' : `${count} piece${count === 1 ? '' : 's'}, ready to belong.`}
        </h1>
        <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-ink-muted">Every piece is made to order, delivered to the room you choose and assembled by our white-glove team.</p>
      </header>

      {lines.length === 0 ? (
        <EmptyState
          icon={<ShoppingBag className="h-6 w-6" strokeWidth={1.25} />}
          title="Your bag is empty"
          description="Explore the collection or step inside one of our immersive rooms to find pieces that belong together."
          action={
            <div className="flex flex-wrap justify-center gap-3">
              <Button to="/shop" iconRight={<ArrowRight className="h-4 w-4" />}>
                Explore collection
              </Button>
              <Button to="/rooms" variant="outline">
                Visit the rooms
              </Button>
            </div>
          }
        />
      ) : (
        <div className="grid gap-14 py-12 lg:grid-cols-12 lg:gap-10 lg:py-16">
          {/* Lines */}
          <section className="lg:col-span-8" aria-label="Items in your bag">
            <ul className="divide-y divide-line border-t border-line">
              <AnimatePresence initial={false}>
                {lines.map((line) => (
                  <motion.li key={line.key} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }} className="overflow-hidden">
                    <BagLine line={line} onQty={(q) => setQuantity(line.key, q)} onRemove={() => remove(line.key)} onWishlist={() => moveToWishlist(line)} />
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>

            <div className="mt-10 flex flex-wrap items-center justify-between gap-6 border-t border-line pt-6 text-[13px] text-ink-muted">
              <Link to="/shop" className="link-underline text-[12px] font-semibold uppercase tracking-[0.16em] text-ink">
                Continue shopping
              </Link>
              <span className="flex items-center gap-2">
                <Truck className="h-4 w-4" strokeWidth={1.5} />
                {remaining > 0 ? `${formatPrice(remaining)} away from complimentary white-glove delivery` : 'Complimentary white-glove delivery included'}
              </span>
            </div>
          </section>

          {/* Summary */}
          <aside className="lg:col-span-4">
            <div className="lg:sticky lg:top-28 lg:w-[380px]">
              <div className="border-t border-line-strong pt-6">
                <h2 className="font-display text-[28px] text-ink">Summary</h2>
                <div className="mt-6">
                  <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.16em] text-ink-muted">
                    <span>{remaining > 0 ? `Add ${formatPrice(remaining)} for free delivery` : 'White-glove delivery included'}</span>
                    <span className="tabular">{Math.round(progress)}%</span>
                  </div>
                  <div className="mt-2 h-px w-full bg-line">
                    <motion.div className="h-px bg-accent" initial={false} animate={{ width: `${progress}%` }} transition={{ type: 'spring', stiffness: 120, damping: 20 }} />
                  </div>
                </div>
                <CouponBox subtotal={subtotal} className="mt-6 border-y border-line py-5" />
                <TotalsRows totals={totals} className="space-y-2.5 pt-5" />
                <div className="mt-5 flex items-baseline justify-between border-t border-line pt-5">
                  <span className="text-[13px] font-semibold uppercase tracking-[0.16em] text-ink">Total</span>
                  <span className="font-display text-[34px] leading-none text-ink tabular">{formatPrice(totals.total)}</span>
                </div>
                {totals.couponLabel && totals.couponCode && (
                  <p className="mt-2 text-[12px] text-success">
                    {totals.couponLabel} applied with {totals.couponCode}
                  </p>
                )}
                <p className="mt-4 text-[12px] leading-relaxed text-ink-muted">
                  Delivery and tax are estimates and are confirmed at checkout. Every order includes our 15-year frame guarantee and complimentary returns within 30 days.
                </p>
                <div className="mt-8 space-y-3">
                  <Button full size="lg" to="/checkout" iconRight={<ArrowRight className="h-4 w-4" />}>
                    Continue to checkout
                  </Button>
                  <Link to="/wishlist" className="block w-full py-1 text-center text-[12px] font-semibold uppercase tracking-[0.16em] text-ink-muted transition-colors hover:text-ink">
                    View wishlist
                  </Link>
                </div>
              </div>
            </div>
          </aside>
        </div>
      )}

      <CompleteTheRoom />
    </div>
  );
}

/** Richer bag line: editorial image, options, quantity, line total, move-to-wishlist. */
function BagLine({ line, onQty, onRemove, onWishlist }: { line: CartLine; onQty: (q: number) => void; onRemove: () => void; onWishlist: () => void }) {
  const lowStock = line.stock !== null && line.stock > 0 && line.stock < 5;
  return (
    <article className="grid gap-5 py-7 sm:grid-cols-[112px_1fr] md:grid-cols-[144px_1fr]">
      <Link to={`/product/${line.slug}`} className="relative block aspect-[4/5] overflow-hidden bg-surface-2" data-cursor="view" data-cursor-label="View">
        <ImageSmart src={mediaUrl(line.image)} alt={line.name} className="h-full w-full" sizes="144px" imgClassName="transition-transform duration-[1200ms] ease-out-expo hover:scale-105" />
      </Link>
      <div className="flex min-w-0 flex-col">
        <div className="flex items-start justify-between gap-6">
          <div className="min-w-0">
            <Link to={`/product/${line.slug}`} className="font-display text-[24px] leading-tight text-ink transition-colors hover:text-accent">
              {line.name}
            </Link>
            {line.options.length > 0 && (
              <dl className="mt-2 flex flex-wrap gap-x-5 gap-y-1">
                {line.options.map((o) => (
                  <div key={o.optionId} className="text-[11px] uppercase tracking-[0.12em]">
                    <dt className="inline text-ink-muted">{o.name}:</dt>
                    <dd className="inline ml-1 text-ink-soft">{o.value}</dd>
                  </div>
                ))}
              </dl>
            )}
            {lowStock && <p className="mt-2 text-[12px] text-warning">Only {line.stock} left in this configuration</p>}
          </div>
          <div className="shrink-0 text-right">
            <div className="font-semibold tabular">{formatPrice(line.price * line.quantity)}</div>
            {line.quantity > 1 && <div className="text-[12px] text-ink-muted tabular">{formatPrice(line.price)} each</div>}
          </div>
        </div>
        <div className="mt-auto flex flex-wrap items-center justify-between gap-4 pt-6">
          <QuantityStepper value={line.quantity} onChange={onQty} size="sm" max={line.stock !== null ? Math.min(line.stock, 99) : 99} />
          <div className="flex items-center gap-6">
            <button onClick={onWishlist} className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted transition-colors hover:text-accent">
              <Heart className="h-3.5 w-3.5" strokeWidth={1.5} /> Move to wishlist
            </button>
            <button onClick={onRemove} className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted transition-colors hover:text-danger">
              <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} /> Remove
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}

function CompleteTheRoom() {
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ['products', { sort: 'featured', pageSize: 4 }], queryFn: () => productsApi.list({ sort: 'featured', pageSize: 4 }), staleTime: 60_000 });
  const items = data?.items ?? [];
  return (
    <section className="border-t border-line py-section">
      <Reveal>
        <SectionHeader eyebrow="Complete the room" title="Pieces that belong together" description="Chosen by our studio to sit naturally beside what is already in your bag." action={<Button to="/shop" variant="outline" iconRight={<ArrowRight className="h-4 w-4" />}>Shop all</Button>} />
      </Reveal>
      <div className="mt-14 grid grid-cols-2 gap-x-4 gap-y-12 md:grid-cols-4 lg:gap-x-8">
        {isLoading
          ? Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="aspect-[4/5]" />)
          : error
            ? Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="aspect-[4/5] border border-line p-6 text-center text-[13px] text-ink-muted">
                  Could not load suggestions.
                  <button onClick={() => refetch()} className="link-underline mt-3 block text-[12px] font-semibold uppercase tracking-[0.16em] text-ink">
                    Try again
                  </button>
                </div>
              ))
            : items.map((p, i) => <ProductCard key={p.id} product={p} index={i} />)}
      </div>
    </section>
  );
}
