import { useEffect, useMemo } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Heart, ShoppingBag } from 'lucide-react';
import { productsApi, wishlistApi } from '@/services';
import { useAuthStore } from '@/store/auth';
import { useCartStore } from '@/store/cart';
import { useUiStore } from '@/store/ui';
import { useWishlistStore } from '@/store/wishlist';
import { type IdsProductFilter } from '@/hooks/useRecentlyViewed';
import { Button, EmptyState, ErrorState, Eyebrow, Skeleton, useToast } from '@/components/ui';
import { ProductCard } from '@/components/product/ProductCard';
import { RecentlyViewedStrip } from '@/components/shop/RecentlyViewedStrip';

const ease = [0.16, 1, 0.3, 1] as const;

export default function WishlistPage() {
  const status = useAuthStore((s) => s.status);
  const ids = useWishlistStore((s) => s.ids);
  const add = useCartStore((s) => s.add);
  const setCartOpen = useUiStore((s) => s.setCartOpen);
  const { toast } = useToast();
  const authed = status === 'authed';

  // Signed in: the server list is the source of truth. Guests: resolve the local ids through /products?ids=.
  const serverList = useQuery({ queryKey: ['wishlist'], queryFn: wishlistApi.list, enabled: authed, staleTime: 60_000 });
  const localList = useQuery({
    queryKey: ['products', 'by-ids', ids],
    queryFn: () => productsApi.list({ ids: ids.join(','), pageSize: 48 } as IdsProductFilter),
    enabled: status === 'anon' && ids.length > 0,
    staleTime: 60_000,
  });

  const source = authed ? serverList.data : localList.data?.items;
  // Filter by the store so a heart toggle removes the card immediately, before any refetch lands.
  const items = useMemo(() => (source ?? []).filter((p) => ids.includes(p.id)), [source, ids]);
  const loading = status === 'loading' || (authed ? serverList.isLoading : localList.isLoading);
  const error = authed ? serverList.error : localList.error;
  const inStock = items.filter((p) => p.stock > 0).length;

  useEffect(() => {
    document.title = 'Wishlist — AURA';
  }, []);

  const addAll = () => {
    let added = 0;
    let skipped = 0;
    for (const p of items) {
      if (p.stock <= 0) {
        skipped++;
        continue;
      }
      add({ productId: p.id, slug: p.slug, name: p.name, image: p.image, price: p.price, compareAtPrice: p.compareAtPrice, quantity: 1, options: [], stock: p.stock });
      added++;
    }
    toast({
      title: added === 1 ? 'Added 1 piece to your bag' : `Added ${added} pieces to your bag`,
      description: skipped ? `${skipped} sold-out ${skipped === 1 ? 'piece was' : 'pieces were'} skipped.` : 'Saved pieces, ready for checkout.',
      kind: 'success',
      action: { label: 'View bag', onClick: () => setCartOpen(true) },
    });
  };

  const count = loading ? undefined : items.length;

  return (
    <div className="bg-canvas pt-28">
      <header className="container-x flex flex-col gap-8 border-b border-line pb-10 pt-10 md:flex-row md:items-end md:justify-between lg:pb-14 lg:pt-14">
        <div>
          <Eyebrow>Saved pieces</Eyebrow>
          <h1 className="mt-4 text-display-lg leading-[0.95] tracking-[-0.02em] font-light text-ink">Your wishlist</h1>
          <p className="mt-5 text-[15px] leading-relaxed text-ink-muted">
            {loading ? (
              <Skeleton className="h-4 w-48" />
            ) : count === 0 ? (
              'Pieces you love, kept in one place.'
            ) : (
              <>
                <span className="tabular">{count}</span> {count === 1 ? 'piece' : 'pieces'}
                {status === 'anon' ? (
                  <>
                    {' '}
                    — saved on this device.{' '}
                    <Link to="/login" state={{ from: '/wishlist' }} className="link-underline text-accent">
                      Sign in
                    </Link>{' '}
                    to keep them everywhere.
                  </>
                ) : (
                  ' — synced to your account.'
                )}
              </>
            )}
          </p>
        </div>
        <Button size="lg" onClick={addAll} disabled={loading || inStock === 0} icon={<ShoppingBag className="h-4 w-4" strokeWidth={1.5} />} className="self-start md:self-auto">
          {inStock > 0 ? `Add all to bag (${inStock})` : 'Add all to bag'}
        </Button>
      </header>

      <section className="container-x py-12 lg:py-16" aria-label="Saved pieces">
        {loading ? (
          <div className="grid grid-cols-2 gap-x-4 gap-y-12 md:grid-cols-3 lg:gap-x-8 lg:gap-y-16">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i}>
                <Skeleton className="aspect-[4/5]" />
                <Skeleton className="mt-4 h-5 w-3/4" />
                <Skeleton className="mt-2 h-3 w-1/2" />
                <Skeleton className="mt-2 h-3 w-1/3" />
              </div>
            ))}
          </div>
        ) : error ? (
          <ErrorState message={error instanceof Error ? error.message : 'Your wishlist could not be loaded'} onRetry={() => (authed ? serverList.refetch() : localList.refetch())} />
        ) : items.length === 0 ? (
          <EmptyState
            icon={<Heart className="h-6 w-6" strokeWidth={1.25} />}
            title="Nothing saved yet"
            description="Tap the heart on any piece to keep it here. Your saved pieces will be waiting whenever you return."
            action={
              <div className="flex flex-wrap justify-center gap-3">
                <Button to="/shop">Browse the collection</Button>
                <Button to="/rooms" variant="outline">
                  Explore the rooms
                </Button>
              </div>
            }
          />
        ) : (
          <motion.div layout className="grid grid-cols-2 gap-x-4 gap-y-12 md:grid-cols-3 lg:gap-x-8 lg:gap-y-16">
            <AnimatePresence mode="popLayout" initial={false}>
              {items.map((p, i) => (
                <motion.div
                  key={p.id}
                  layout
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  transition={{ duration: 0.45, ease }}
                >
                  <ProductCard product={p} index={i} />
                </motion.div>
              ))}
            </AnimatePresence>
          </motion.div>
        )}
      </section>

      <RecentlyViewedStrip />
    </div>
  );
}
