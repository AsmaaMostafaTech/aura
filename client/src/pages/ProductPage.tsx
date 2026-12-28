import { useEffect, useMemo, useState, type MouseEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Box, Camera, Ruler, RotateCcw, ShieldCheck, ShoppingBag, Sparkles, Truck } from 'lucide-react';
import { STYLES } from '@shared/constants';
import type { ProductDetail, ZoneKey, ZoneOverride } from '@shared/types';
import { ApiError, productsApi } from '@/services';
import { useWishlistStore } from '@/store/wishlist';
import { useRecordProductView } from '@/hooks/useRecentlyViewed';
import { Button, ErrorState, Price, QuantityStepper, RatingStars, Segmented, SectionHeader, Skeleton, useToast } from '@/components/ui';
import { ProductCard, useAddToCart, WishlistButton } from '@/components/product/ProductCard';
import { VariantPicker } from '@/components/product/VariantPicker';
import { ProductGallery } from '@/components/product/gallery/ProductGallery';
import { ReviewsSection } from '@/components/product/reviews/ReviewsSection';
import { ProductInfoAccordion } from '@/components/product/ProductInfoAccordion';
import { RecentlyViewedStrip } from '@/components/shop/RecentlyViewedStrip';
import { Product3DViewer, is3DSupported } from '@/components/three/Product3DViewer';
import { scrollToId } from '@/components/layout/SmoothScroll';
import { useAuthStore } from '@/store/auth';
import { defaultSelection, resolveVariant, selectedValues } from '@/lib/variant';
import { formatPrice } from '@/lib/utils';
import NotFoundPage from './NotFoundPage';

type ViewMode = 'photo' | '3d';

const ease = [0.16, 1, 0.3, 1] as const;
const tertiary = 'group flex items-center justify-between gap-3 border-b border-line pb-3 text-[12px] font-semibold uppercase tracking-[0.14em] text-ink transition-colors hover:text-accent';

export default function ProductPage() {
  const { slug } = useParams();
  const product = useQuery({
    queryKey: ['product', slug],
    queryFn: ({ signal }) => productsApi.detail(slug!, signal),
    enabled: Boolean(slug),
    staleTime: 60_000,
  });
  useRecordProductView(product.data);

  if (product.error instanceof ApiError && product.error.status === 404) return <NotFoundPage />;
  if (product.isLoading) return <ProductSkeleton />;
  if (product.error || !product.data) {
    return (
      <div className="container-x pt-28">
        <ErrorState message={product.error instanceof Error ? product.error.message : 'This piece could not be loaded'} onRetry={() => product.refetch()} />
      </div>
    );
  }
  return <ProductView product={product.data} />;
}

function ProductView({ product }: { product: ProductDetail }) {
  const [selection, setSelection] = useState(() => defaultSelection(product));
  const [qty, setQty] = useState(1);
  const [mode, setMode] = useState<ViewMode>('photo');
  const show3d = useMemo(() => is3DSupported(), []);
  const authStatus = useAuthStore((s) => s.status);
  const wishlisted = useWishlistStore((s) => s.ids.includes(product.id));
  const toggleWish = useWishlistStore((s) => s.toggle);
  const addToCart = useAddToCart();
  const { toast } = useToast();

  const variant = resolveVariant(product, selection);
  const maxQty = Math.max(1, Math.min(99, product.stock));
  const lowStock = product.stock > 0 && product.stock <= product.lowStockThreshold;
  const image = product.images[0]?.url ?? '';
  const styleLabel = STYLES.find((s) => s.key === product.style)?.label ?? product.style;

  // 3D material zones for the current selection. Options can share a zone (e.g. "Upholstery" and
  // "Colour" both target `upholstery`), so later options refine earlier ones instead of replacing them.
  const zones = useMemo(() => {
    const out: Partial<Record<ZoneKey, ZoneOverride>> = {};
    for (const { option, value } of selectedValues(product, selection)) {
      const prev = out[option.zone] ?? {};
      out[option.zone] = { hex: value.hex ?? prev.hex, material: value.material ?? prev.material };
    }
    return out;
  }, [product, selection]);

  useEffect(() => {
    document.title = `${product.name} — AURA`;
  }, [product.name]);

  const onAdd = (e: MouseEvent<HTMLButtonElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    addToCart({ ...product, image, price: variant.price }, qty, variant.options, { x: r.left + r.width / 2, y: r.top + r.height / 2 });
  };

  const onWishlist = () => {
    toggleWish(product.id).catch(() => toast({ title: 'Could not update your wishlist', description: 'Please try again in a moment.', kind: 'error' }));
  };

  return (
    <article className="bg-canvas">
      <div className="container-x pt-28">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-x-2 gap-y-1 border-b border-line pb-5 eyebrow text-ink-muted">
          <Link to="/" className="transition-colors hover:text-ink">
            Home
          </Link>
          <span aria-hidden className="text-ink-faint">
            /
          </span>
          <Link to="/shop" className="transition-colors hover:text-ink">
            Shop
          </Link>
          <span aria-hidden className="text-ink-faint">
            /
          </span>
          <Link to={`/shop?category=${product.category.slug}`} className="transition-colors hover:text-ink">
            {product.category.name}
          </Link>
          <span aria-hidden className="text-ink-faint">
            /
          </span>
          <span className="text-ink" aria-current="page">
            {product.name}
          </span>
        </nav>

        <div className="grid gap-10 pb-20 pt-8 lg:grid-cols-12 lg:gap-0 lg:pt-12">
          {/* Gallery / 3D studio */}
          <div className="lg:col-span-7">
            {show3d && (
              <div className="mb-5">
                <Segmented<ViewMode>
                  size="sm"
                  options={[
                    { value: 'photo', label: 'Photography', icon: <Camera className="h-4 w-4" strokeWidth={1.5} /> },
                    { value: '3d', label: '3D Studio', icon: <Box className="h-4 w-4" strokeWidth={1.5} /> },
                  ]}
                  value={mode}
                  onChange={setMode}
                />
              </div>
            )}
            {mode === 'photo' ? (
              <ProductGallery images={product.images} name={product.name} />
            ) : (
              <div>
                <div className="relative aspect-[4/5] overflow-hidden bg-surface-2">
                  <Product3DViewer modelKey={product.modelKey} zones={zones} scale={variant.scale} className="h-full w-full" />
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <span className="eyebrow mr-1 text-ink-muted">Materials</span>
                  {variant.options.map((o) => (
                    <span key={o.optionId} className="border border-line px-2 py-1 text-[10px] uppercase tracking-[0.14em] text-ink-soft tabular">
                      {o.name}: {o.value}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Info */}
          <div className="lg:col-span-5 lg:pl-12">
            <div className="lg:sticky lg:top-32 lg:max-h-[calc(100vh-9rem)] lg:overflow-y-auto lg:pb-4 lg:pr-2" data-lenis-prevent>
              <div className="flex items-center gap-3 eyebrow text-ink-muted">
                <span className="text-accent">{product.category.name}</span>
                <span aria-hidden className="text-ink-faint">
                  ·
                </span>
                <span>{styleLabel}</span>
              </div>
              <h1 className="mt-4 text-[40px] leading-none text-ink lg:text-[52px]">{product.name}</h1>
              <p className="mt-3 text-[16px] italic leading-snug text-ink-muted lg:text-[18px]">{product.tagline}</p>
              <button type="button" onClick={() => scrollToId('reviews')} className="mt-4 flex items-center gap-2" aria-label={`Read ${product.ratingCount} reviews`}>
                <RatingStars value={product.ratingAverage} size={13} />
                <span className="link-underline text-[12px] text-ink-muted tabular">{product.ratingCount} reviews</span>
              </button>

              <div className="mt-6">
                <Price cents={variant.price} compareAt={product.compareAtPrice} size="lg" />
              </div>
              <p className="mt-6 text-[15px] leading-relaxed text-ink-soft">{product.description}</p>

              {product.options.length > 0 && (
                <div className="mt-8">
                  <VariantPicker options={product.options} selection={selection} onChange={(optionId, valueId) => setSelection((s) => ({ ...s, [optionId]: valueId }))} />
                </div>
              )}

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <QuantityStepper value={Math.min(qty, maxQty)} onChange={setQty} max={maxQty} />
                <span className="text-[12px] text-ink-muted tabular">
                  {variant.outOfStock ? 'This configuration is unavailable' : lowStock ? `Only ${product.stock} left` : `${variant.sku} · In stock`}
                </span>
              </div>

              <div className="mt-6 flex gap-3">
                <Button size="lg" full disabled={variant.outOfStock} onClick={onAdd} icon={<ShoppingBag className="h-4 w-4" strokeWidth={1.5} />}>
                  {variant.outOfStock ? 'Sold out' : `Add to bag — ${formatPrice(variant.price * qty)}`}
                </Button>
                <div className="inline-flex h-14 shrink-0 items-center border border-line-strong">
                  <WishlistButton active={wishlisted} onClick={onWishlist} className="h-14 w-14 rounded-none border-0 bg-transparent hover:bg-ink/5" />
                  <button type="button" onClick={onWishlist} aria-pressed={wishlisted} className="eyebrow cursor-pointer pr-5 text-ink">
                    {wishlisted ? 'Saved' : 'Save'}
                  </button>
                </div>
              </div>

              <div className="mt-6 grid gap-x-6 gap-y-4 sm:grid-cols-2">
                <Link to={`/planner?product=${product.slug}`} className={tertiary}>
                  Design it in your room <Ruler className="h-4 w-4 text-ink-muted transition-colors group-hover:text-accent" strokeWidth={1.5} />
                </Link>
                <Link to={`/design-intelligence?product=${product.slug}`} className={tertiary}>
                  Ask AURA about this piece <Sparkles className="h-4 w-4 text-ink-muted transition-colors group-hover:text-accent" strokeWidth={1.5} />
                </Link>
              </div>

              <ul className="mt-8 grid grid-cols-1 gap-3 border-t border-line pt-6 text-[12px] text-ink-muted sm:grid-cols-3 sm:gap-4">
                {[
                  [Truck, 'Ships in 2–4 weeks'],
                  [ShieldCheck, '15-year guarantee'],
                  [RotateCcw, 'Free returns within 100 days'],
                ].map(([Icon, label]) => {
                  const I = Icon as typeof Truck;
                  return (
                    <li key={label as string} className="flex items-center gap-2">
                      <I className="h-4 w-4 shrink-0 text-accent" strokeWidth={1.5} />
                      {label as string}
                    </li>
                  );
                })}
              </ul>

              <ProductInfoAccordion product={product} className="mt-6" />
            </div>
          </div>
        </div>
      </div>

      <ReviewsSection productId={product.id} productSlug={product.slug} productName={product.name} authStatus={authStatus} />
      <RelatedProducts slug={product.slug} />
      <RecentlyViewedStrip excludeId={product.id} />
    </article>
  );
}

function RelatedProducts({ slug }: { slug: string }) {
  const { data, isLoading, error } = useQuery({ queryKey: ['related', slug], queryFn: () => productsApi.related(slug, 4), staleTime: 60_000 });
  if (error) return null;
  if (!isLoading && !data?.length) return null;
  return (
    <section className="border-t border-line py-section">
      <div className="container-x">
        <SectionHeader eyebrow="Complete the room" title="You may also like" description="Chosen by our studio for the same style and setting." />
        <div className="mt-14 grid grid-cols-2 gap-x-4 gap-y-12 md:grid-cols-4 lg:gap-x-8 lg:gap-y-16 lg:pb-10">
          {isLoading
            ? Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className={i % 2 === 1 ? 'lg:translate-y-10' : undefined}>
                  <Skeleton className="aspect-[4/5]" />
                  <Skeleton className="mt-4 h-5 w-3/4" />
                  <Skeleton className="mt-2 h-3 w-1/2" />
                </div>
              ))
            : data?.map((p, i) => (
                <div key={p.id} className={i % 2 === 1 ? 'lg:translate-y-10' : undefined}>
                  <ProductCard product={p} index={i} />
                </div>
              ))}
        </div>
      </div>
    </section>
  );
}

function ProductSkeleton() {
  return (
    <div className="container-x pt-28" aria-busy aria-label="Loading product">
      <Skeleton className="mb-5 h-3 w-48" />
      <div className="grid gap-10 pb-20 pt-3 lg:grid-cols-12 lg:gap-0">
        <div className="lg:col-span-7">
          <Skeleton className="mb-5 h-10 w-64 rounded-full" />
          <Skeleton className="aspect-[4/5] rounded-none" />
        </div>
        <div className="lg:col-span-5 lg:pl-12">
          <Skeleton className="h-3 w-32" />
          <Skeleton className="mt-5 h-12 w-3/4" />
          <Skeleton className="mt-4 h-4 w-2/3" />
          <Skeleton className="mt-8 h-8 w-40" />
          <Skeleton className="mt-8 h-3 w-full" />
          <Skeleton className="mt-2 h-3 w-full" />
          <Skeleton className="mt-2 h-3 w-4/5" />
          <Skeleton className="mt-10 h-14 w-full" />
        </div>
      </div>
    </div>
  );
}
