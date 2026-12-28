import { useEffect, useRef, useState, type ReactNode } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { Heart, ShoppingBag, Eye, Plus } from 'lucide-react';
import type { ProductSummary } from '@shared/types';
import { cn, formatPrice, discountPercent } from '@/lib/utils';
import { useCartStore } from '@/store/cart';
import { useWishlistStore } from '@/store/wishlist';
import { useUiStore } from '@/store/ui';
import { useToast } from '@/components/ui/Toast';
import { ImageSmart, Swatch, Badge } from '@/components/ui';

/** Adds the default configuration of a product to the bag with a confirmation toast. */
export function useAddToCart() {
  const add = useCartStore((s) => s.add);
  const { toast } = useToast();
  const setCartOpen = useUiStore((s) => s.setCartOpen);
  const cartEvent = useUiStore((s) => s.cartEvent);
  return (p: Pick<ProductSummary, 'id' | 'slug' | 'name' | 'image' | 'price' | 'compareAtPrice' | 'stock'>, quantity = 1, options: { optionId: string; valueId: string; name: string; value: string; priceDelta?: number }[] = [], origin?: { x: number; y: number }) => {
    const price = p.price + options.reduce((n, o) => n + (o.priceDelta ?? 0), 0);
    add({ productId: p.id, slug: p.slug, name: p.name, image: p.image, price, compareAtPrice: p.compareAtPrice, quantity, options, stock: p.stock });
    if (origin) cartEvent?.({ x: origin.x, y: origin.y, image: p.image });
    toast({
      title: 'Added to your bag',
      description: p.name,
      kind: 'success',
      action: { label: 'View bag', onClick: () => setCartOpen(true) },
    });
  };
}

interface ProductCardProps {
  product: ProductSummary;
  index?: number;
  className?: string;
  ratio?: string;
  priority?: boolean;
  showSwatches?: boolean;
  children?: ReactNode;
}

export function ProductCard({ product, index = 0, className, ratio = '4/5', priority, showSwatches = true }: ProductCardProps) {
  const navigate = useNavigate();
  const wishlisted = useWishlistStore((s) => s.ids.includes(product.id));
  const toggleWish = useWishlistStore((s) => s.toggle);
  const setQuickView = useUiStore((s) => s.setQuickView);
  const addToCart = useAddToCart();
  const [imgLoaded, setImgLoaded] = useState(false);
  const [hover, setHover] = useState(false);
  const [hoveredOnce, setHoveredOnce] = useState(false);
  const btnRef = useRef<HTMLButtonElement>(null);
  const discount = discountPercent(product.price, product.compareAtPrice);
  const outOfStock = product.stock <= 0;
  const go = () => navigate(`/product/${product.slug}`);

  const quickAdd = () => {
    const rect = btnRef.current?.getBoundingClientRect();
    addToCart(product, 1, [], rect ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 } : undefined);
  };

  return (
    <motion.article
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-60px' }}
      transition={{ duration: 0.8, delay: (index % 4) * 0.07, ease: [0.16, 1, 0.3, 1] }}
      className={cn('group relative', className)}
      onMouseEnter={() => {
        setHover(true);
        setHoveredOnce(true);
      }}
      onMouseLeave={() => setHover(false)}
    >
      <div className="relative overflow-hidden bg-surface-2" style={{ aspectRatio: ratio }} data-cursor="view" data-cursor-label="View">
        <button onClick={go} className="absolute inset-0 z-[1] w-full text-left" aria-label={`View ${product.name}`} />
        <ImageSmart
          src={product.image}
          alt={product.name}
          priority={priority}
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
          onLoad={() => setImgLoaded(true)}
          imgClassName={cn('transition-[opacity,transform] duration-[1200ms] ease-out-expo', hover && 'scale-[1.05]')}
        />
        {product.hoverImage && hoveredOnce && (
          <img
            src={product.hoverImage}
            alt=""
            aria-hidden
            loading="lazy"
            className={cn('pointer-events-none absolute inset-0 h-full w-full object-cover transition-[opacity,transform] duration-[900ms] ease-out-expo', hover ? 'scale-100 opacity-100' : 'scale-105 opacity-0')}
          />
        )}
        <div className="absolute left-3 top-3 z-[2] flex gap-1.5">
          {product.isNew && <Badge tone="light">New</Badge>}
          {discount ? <Badge tone="dark">−{discount}%</Badge> : null}
          {outOfStock && <Badge tone="neutral" className="bg-surface">Sold out</Badge>}
        </div>
        <WishlistButton active={wishlisted} onClick={() => toggleWish(product.id).catch(() => undefined)} className="absolute right-3 top-3 z-[2]" />
        <AnimatePresence>
          {hover && !outOfStock && (
            <motion.div initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }} className="absolute inset-x-0 bottom-0 z-[3] hidden sm:flex">
              <button onClick={() => setQuickView(product.slug)} className="flex flex-1 items-center justify-center gap-2 bg-ink/90 py-3.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-canvas backdrop-blur-sm transition-colors hover:bg-ink">
                <Eye className="h-4 w-4" strokeWidth={1.5} /> Quick view
              </button>
              <button ref={btnRef} onClick={quickAdd} aria-label={`Add ${product.name} to bag`} className="flex items-center justify-center gap-2 border-l border-canvas/15 bg-ink/90 px-5 text-[11px] font-semibold uppercase tracking-[0.18em] text-canvas backdrop-blur-sm transition-colors hover:bg-ink">
                <Plus className="h-4 w-4" strokeWidth={1.5} /> Bag
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <div className="pt-4">
        <div className="flex items-start justify-between gap-4">
          <h3 className="font-display text-[20px] leading-tight text-ink">
            <button onClick={go} className="text-left transition-colors hover:text-accent">
              {product.name}
            </button>
          </h3>
          <div className="shrink-0 text-right">
            <div className="font-semibold tabular">{formatPrice(product.price)}</div>
            {product.compareAtPrice && <div className="text-[12px] text-ink-faint line-through tabular">{formatPrice(product.compareAtPrice)}</div>}
          </div>
        </div>
        <p className="mt-1 truncate text-[13px] text-ink-muted">{product.tagline}</p>
        {showSwatches && product.swatches.length > 0 && (
          <div className="mt-3 flex items-center gap-1.5">
            {product.swatches.slice(0, 6).map((s) => (
              <Swatch key={s.label} hex={s.hex} label={s.label} size={14} />
            ))}
            {product.swatches.length > 6 && <span className="ml-1 text-[11px] text-ink-muted">+{product.swatches.length - 6}</span>}
          </div>
        )}
      </div>
    </motion.article>
  );
}

export function WishlistButton({ active, onClick, className, size = 'md' }: { active: boolean; onClick: () => void; className?: string; size?: 'sm' | 'md' }) {
  return (
    <button
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      aria-pressed={active}
      aria-label={active ? 'Remove from wishlist' : 'Add to wishlist'}
      className={cn('flex items-center justify-center rounded-full border transition-all duration-300', size === 'md' ? 'h-10 w-10' : 'h-8 w-8', active ? 'border-ink bg-ink text-canvas' : 'border-transparent bg-canvas/80 text-ink backdrop-blur-sm hover:border-line-strong', className)}
    >
      <motion.span initial={false} animate={active ? { scale: [1, 1.3, 1] } : { scale: 1 }} transition={{ duration: 0.4 }}>
        <Heart className={size === 'md' ? 'h-[18px] w-[18px]' : 'h-4 w-4'} strokeWidth={1.5} fill={active ? 'currentColor' : 'none'} />
      </motion.span>
    </button>
  );
}

export function ProductCardSkeleton({ className }: { className?: string }) {
  return (
    <div className={className}>
      <div className="skeleton aspect-[4/5]" />
      <div className="mt-4 space-y-2">
        <div className="skeleton h-5 w-3/4" />
        <div className="skeleton h-3 w-1/2" />
        <div className="skeleton h-3 w-1/3" />
      </div>
    </div>
  );
}

/** Compact horizontal product row used in assistant replies and room panels. */
export function ProductRow({ product, onAdd, onOpen, children, className }: { product: ProductSummary; onAdd?: () => void; onOpen?: () => void; children?: ReactNode; className?: string }) {
  return (
    <div className={cn('flex gap-4 border-b border-line py-4 last:border-0', className)}>
      <button onClick={onOpen} className="h-24 w-20 shrink-0 overflow-hidden bg-surface-2" aria-label={`View ${product.name}`}>
        <img src={product.image} alt={product.name} className="h-full w-full object-cover" />
      </button>
      <div className="flex min-w-0 flex-1 flex-col">
        <button onClick={onOpen} className="truncate text-left font-display text-[18px] leading-tight text-ink hover:text-accent">
          {product.name}
        </button>
        <p className="truncate text-[12px] text-ink-muted">{product.tagline}</p>
        <div className="mt-auto flex items-center justify-between pt-2">
          <span className="font-semibold tabular">{formatPrice(product.price)}</span>
          {onAdd && (
            <button onClick={onAdd} className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted transition-colors hover:text-accent">
              <ShoppingBag className="h-3.5 w-3.5" strokeWidth={1.5} /> Add
            </button>
          )}
        </div>
        {children}
      </div>
    </div>
  );
}
