import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, ShoppingBag } from 'lucide-react';
import { Modal, Button, Spinner, ErrorState, Price, RatingStars, ImageSmart, Swatch } from '@/components/ui';
import { useUiStore } from '@/store/ui';
import { productsApi } from '@/services';
import { useAddToCart, WishlistButton } from './ProductCard';
import { VariantPicker } from './VariantPicker';
import { defaultSelection, resolveVariant } from '@/lib/variant';
import { useWishlistStore } from '@/store/wishlist';
import { useState as useReactState } from 'react';

export function QuickViewModal() {
  const slug = useUiStore((s) => s.quickView);
  const setSlug = useUiStore((s) => s.setQuickView);
  return (
    <Modal open={!!slug} onClose={() => setSlug(null)} size="xl" className="bg-surface" hideClose>
      {slug && <QuickViewBody slug={slug} onClose={() => setSlug(null)} />}
    </Modal>
  );
}

function QuickViewBody({ slug, onClose }: { slug: string; onClose: () => void }) {
  const { data: product, isLoading, error } = useQuery({ queryKey: ['product', slug], queryFn: () => productsApi.detail(slug), staleTime: 60_000 });
  const navigate = useNavigate();
  if (isLoading)
    return (
      <div className="flex min-h-[420px] items-center justify-center">
        <Spinner />
      </div>
    );
  if (error || !product) return <ErrorState message={error instanceof Error ? error.message : 'Product unavailable'} onRetry={onClose} />;
  return (
    <div className="grid gap-8 md:grid-cols-2">
      <div className="relative">
        <button onClick={onClose} aria-label="Close" className="absolute right-3 top-3 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-canvas/80 text-ink backdrop-blur-sm transition-colors hover:bg-canvas">
          ✕
        </button>
        <Gallery images={product.images} name={product.name} />
      </div>
      <div className="flex flex-col">
        <div className="eyebrow text-ink-muted">{product.category.name}</div>
        <h3 className="mt-2 font-display text-[32px] leading-tight text-ink">{product.name}</h3>
        <p className="mt-1 text-[14px] italic text-ink-muted">{product.tagline}</p>
        <div className="mt-3 flex items-center gap-3">
          <RatingStars value={product.ratingAverage} size={13} />
          <span className="text-[12px] text-ink-muted">{product.ratingCount} reviews</span>
        </div>
        <div className="mt-4">
          <Price cents={product.price} compareAt={product.compareAtPrice} size="lg" />
        </div>
        <p className="mt-5 text-[14px] leading-relaxed text-ink-soft">{product.description.split('.')[0]}.</p>
        <QuickViewOptions product={product} onClose={onClose} />
      </div>
    </div>
  );
}

function QuickViewOptions({ product, onClose }: { product: NonNullable<Awaited<ReturnType<typeof productsApi.detail>>>; onClose: () => void }) {
  const [selection, setSelection] = useReactState(() => defaultSelection(product));
  const [qty, setQty] = useReactState(1);
  const addToCart = useAddToCart();
  const variant = resolveVariant(product, selection);
  const navigate = useNavigate();
  const wishlisted = useWishlistStore((s) => s.ids.includes(product.id));
  const toggleWish = useWishlistStore((s) => s.toggle);
  return (
    <>
      <div className="mt-6">
        <VariantPicker options={product.options} selection={selection} onChange={(o: string, v: string) => setSelection((s) => ({ ...s, [o]: v }))} compact />
      </div>
      <div className="mt-auto pt-8">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Swatch hex="#E9E2D4" label="Bouclé" size={16} />
            <span className="text-[12px] text-ink-muted">Ships in 2–4 weeks · Free returns</span>
          </div>
          <WishlistButton active={wishlisted} onClick={() => toggleWish(product.id).catch(() => undefined)} size="sm" />
        </div>
        <div className="flex gap-3">
          <Button
            full
            size="lg"
            disabled={variant.outOfStock}
            loading={false}
            icon={<ShoppingBag className="h-4 w-4" />}
            onClick={(e) => {
              const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
              addToCart({ ...product, image: product.images[0]?.url ?? '', price: variant.price }, qty, variant.options, { x: r.left + r.width / 2, y: r.top + r.height / 2 });
            }}
          >
            {variant.outOfStock ? 'Sold out' : `Add to bag · $${(variant.price * qty) / 100}`}
          </Button>
          <Button variant="outline" size="lg" onClick={() => { onClose(); navigate(`/product/${product.slug}`); }} iconRight={<ArrowRight className="h-4 w-4" />}>
            Details
          </Button>
        </div>
        <p className="mt-3 text-center text-[11px] uppercase tracking-[0.16em] text-ink-muted">
          {variant.outOfStock ? 'This configuration is unavailable' : `${variant.sku} · In stock`}
        </p>
      </div>
    </>
  );
}

function Gallery({ images, name }: { images: { id: string; url: string; alt: string }[]; name: string }) {
  const [active, setActive] = useState(0);
  const list = images.length ? images : [{ id: 'placeholder', url: '', alt: name }];
  return (
    <div>
      <div className="aspect-[4/5] overflow-hidden bg-surface-2 md:aspect-square">
        <ImageSmart key={list[active]!.id} src={list[active]!.url} alt={list[active]!.alt} className="h-full w-full" />
      </div>
      {list.length > 1 && (
        <div className="mt-3 flex gap-2">
          {list.map((img, i) => (
            <button key={img.id} onClick={() => setActive(i)} aria-label={`Image ${i + 1}`} aria-current={i === active} className={`h-16 w-14 overflow-hidden border transition-all ${i === active ? 'border-ink' : 'border-transparent opacity-60 hover:opacity-100'}`}>
              <img src={img.url} alt="" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
