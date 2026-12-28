import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { X, ShoppingBag, ArrowRight, Sun, Sunset, Moon, RotateCcw, Play, Pause, Maximize2, Sparkles, Ruler } from 'lucide-react';
import type { RoomScene, ProductSummary, ProductDetail } from '@shared/types';
import { roomsApi, productsApi } from '@/services';
import { formatPrice, cn } from '@/lib/utils';
import { Button, Spinner, ErrorState, Segmented, RatingStars, Tip } from '@/components/ui';
import { RoomCanvas, type HotspotState, type LightingMode } from '@/components/three/RoomScene3D';
import { VariantPicker } from '@/components/product/VariantPicker';
import { useAddToCart } from '@/components/product/ProductCard';
import { defaultSelection, resolveVariant } from '@/lib/variant';
import { useUiStore } from '@/store/ui';

export function RoomExplorer({ slug, itemId }: { slug: string | undefined; itemId: string | null }) {
  const { data: rooms, isLoading, error, refetch } = useQuery({ queryKey: ['rooms'], queryFn: roomsApi.list, staleTime: 60_000 });
  const scene = useMemo(() => (rooms ?? []).find((r) => r.slug === slug) ?? (rooms ?? [])[0], [rooms, slug]);
  const [lighting, setLighting] = useState<LightingMode>('day');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [hotspots, setHotspots] = useState<HotspotState[]>([]);
  const [ready, setReady] = useState(false);
  const [autoRotate, setAutoRotate] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [liveZones, setLiveZones] = useState<Record<string, RoomScene['items'][number]['zones']>>({});
  const setCartOpen = useUiStore((s) => s.setCartOpen);

  useEffect(() => {
    if (scene) setLighting(scene.palette.lighting);
  }, [scene?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (itemId && scene?.items.some((i) => i.id === itemId)) setSelectedId(itemId);
  }, [itemId, scene]);

  useEffect(() => {
    if (!selectedId) setLiveZones({});
  }, [selectedId]);

  const productIds = useMemo(() => Array.from(new Set((rooms ?? []).flatMap((r) => r.items.map((i) => i.productId)).filter((v): v is string => !!v))), [rooms]);
  const { data: productsPage } = useQuery({ queryKey: ['products', 'ids', productIds.join(',')], queryFn: () => productsApi.list({ ids: productIds.join(','), pageSize: 48 }), enabled: productIds.length > 0, staleTime: 60_000 });
  const products = useMemo(() => new Map((productsPage?.items ?? []).map((p) => [p.id, p])), [productsPage]);
  const selected = scene?.items.find((i) => i.id === selectedId) ?? null;
  const selectedProduct = selected?.productId ? (products.get(selected.productId) ?? null) : null;

  if (isLoading)
    return (
      <div className="flex h-[100svh] items-center justify-center bg-espresso text-ivory">
        <Spinner className="h-6 w-6 text-ivory" />
      </div>
    );
  if (error || !scene)
    return (
      <div className="flex h-[100svh] items-center justify-center bg-espresso">
        <ErrorState message="The showroom could not be opened" onRetry={() => refetch()} />
      </div>
    );

  const select = (id: string) => setSelectedId((cur) => (cur === id ? null : id));

  return (
    <div className={cn('relative overflow-hidden bg-espresso text-ivory', fullscreen ? 'fixed inset-0 z-[70]' : 'h-[calc(100svh-2rem)]')}>
      <div className="absolute inset-0">
        <RoomCanvas scene={scene} lighting={lighting} selectedId={selectedId} hoveredId={hoveredId} onSelect={select} onHover={setHoveredId} onHotspots={setHotspots} liveZones={liveZones} autoRotate={autoRotate}>
          <Ready onReady={() => setReady(true)} />
        </RoomCanvas>
      </div>

      {/* Fade-in veil */}
      <AnimatePresence>
        {!ready && <motion.div className="absolute inset-0 bg-espresso" initial={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.8 }} />}
      </AnimatePresence>

      {/* Hotspots */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-[5] h-56 bg-gradient-to-b from-espresso/55 to-transparent" />
      <div className="pointer-events-none absolute inset-0 z-10">
        {hotspots.map((h, idx) => {
          const item = scene.items.find((i) => i.id === h.id);
          if (!item) return null;
          const product = item.productId ? products.get(item.productId) : null;
          const active = h.id === selectedId;
          const hover = h.id === hoveredId;
          return (
            <motion.button
              key={h.id}
              style={{ left: h.x, top: h.y }}
              animate={{ opacity: h.visible ? 1 : 0, scale: h.visible ? 1 : 0.6 }}
              transition={{ duration: 0.25 }}
              className="pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2"
              onClick={() => select(h.id)}
              onMouseEnter={() => setHoveredId(h.id)}
              onMouseLeave={() => setHoveredId(null)}
              aria-label={`${item.label}${product ? `, ${formatPrice(product.price)}` : ''}`}
            >
              <span className="relative flex h-6 w-6 items-center justify-center">
                <span className={cn('absolute h-6 w-6 rounded-full border border-ivory/60', active ? 'bg-ivory' : 'animate-ping bg-ivory/20', !active && { animationDuration: `${2.6 + (idx % 4) * 0.4}s` })} />
                <span className={cn('relative h-3 w-3 rounded-full border-2 transition-colors', active ? 'border-espresso bg-accent' : 'border-espresso bg-ivory')} />
              </span>
              <span className={cn('absolute left-7 top-1/2 -translate-y-1/2 whitespace-nowrap border border-ivory/20 bg-espresso/75 px-3 py-2 text-left backdrop-blur-md transition-all duration-300 ease-out-expo', active || hover ? 'translate-x-0 opacity-100' : 'pointer-events-none -translate-x-1 opacity-0')}>
                <span className="block text-[13px] font-medium text-ivory">{item.label}</span>
                <span className="block text-[11px] text-ivory/70 tabular">{product ? formatPrice(product.price) : 'Decorative piece'}</span>
              </span>
            </motion.button>
          );
        })}
      </div>

      {/* Title */}
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: ready ? 1 : 0, y: ready ? 0 : 12 }} transition={{ duration: 0.8, delay: 0.3 }} className="pointer-events-none absolute left-5 top-28 z-10 max-w-md text-ivory [text-shadow:0_1px_12px_rgba(48,40,32,0.45)] sm:left-10 lg:left-14">
        <div className="eyebrow text-ivory/75">Room {String(scene.displayOrder + 1).padStart(2, '0')} — Immersive showroom</div>
        <h1 className="mt-3 font-display text-[34px] leading-none sm:text-[44px]">{scene.name}</h1>
        <p className="mt-3 text-[14px] text-ivory/80">{scene.tagline}</p>
      </motion.div>

      {/* Controls */}
      <div className="absolute right-5 top-28 z-10 flex items-center gap-2 sm:right-10 lg:right-14">
        <Segmented
          value={lighting}
          onChange={setLighting}
          size="sm"
          className="border-ivory/20 bg-espresso/50 text-ivory backdrop-blur-md [&_[role=tab]]:text-ivory/70 [&_[role=tab][aria-selected=true]]:text-espresso [&>span]:bg-ivory"
          options={[
            { value: 'day', label: <Sun className="h-3.5 w-3.5" strokeWidth={1.5} />, ariaLabel: 'Daylight' },
            { value: 'evening', label: <Sunset className="h-3.5 w-3.5" strokeWidth={1.5} />, ariaLabel: 'Evening lighting' },
            { value: 'night', label: <Moon className="h-3.5 w-3.5" strokeWidth={1.5} />, ariaLabel: 'Night lighting' },
          ]}
        />
        <Tip label="Reset view">
          <button onClick={() => window.dispatchEvent(new CustomEvent('room:reset'))} aria-label="Reset view" className="flex h-9 w-9 items-center justify-center border border-ivory/20 bg-espresso/50 text-ivory backdrop-blur-md transition-colors hover:border-ivory/60">
            <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} />
          </button>
        </Tip>
        <Tip label={autoRotate ? 'Pause orbit' : 'Auto orbit'}>
          <button onClick={() => setAutoRotate((v) => !v)} aria-label={autoRotate ? 'Pause orbit' : 'Auto orbit'} className="flex h-9 w-9 items-center justify-center border border-ivory/20 bg-espresso/50 text-ivory backdrop-blur-md transition-colors hover:border-ivory/60">
            {autoRotate ? <Pause className="h-3.5 w-3.5" strokeWidth={1.5} /> : <Play className="h-3.5 w-3.5" strokeWidth={1.5} />}
          </button>
        </Tip>
        <Tip label={fullscreen ? 'Exit full screen' : 'Full screen'}>
          <button onClick={() => setFullscreen((v) => !v)} aria-label={fullscreen ? 'Exit full screen' : 'Full screen'} className="hidden h-9 w-9 items-center justify-center border border-ivory/20 bg-espresso/50 text-ivory backdrop-blur-md transition-colors hover:border-ivory/60 sm:flex">
            <Maximize2 className="h-3.5 w-3.5" strokeWidth={1.5} />
          </button>
        </Tip>
      </div>

      {/* Room switcher rail */}
      <div className="absolute bottom-28 left-5 z-10 hidden flex-col gap-1 border border-ivory/15 bg-espresso/55 px-3.5 py-2 backdrop-blur-md sm:flex lg:left-14">
        {(rooms ?? []).map((r, i) => (
          <Link key={r.id} to={`/rooms/${r.slug}`} className={cn('group flex items-center gap-3 py-1.5 text-[12px] font-semibold uppercase tracking-[0.16em] transition-colors', r.id === scene.id ? 'text-ivory' : 'text-ivory/75 hover:text-ivory')}>
            <span className={cn('block h-px transition-all duration-500', r.id === scene.id ? 'w-8 bg-accent' : 'w-4 bg-ivory/40 group-hover:w-8 group-hover:bg-ivory/70')} />
            <span>
              <span className="text-ivory/65">{String(i + 1).padStart(2, '0')}</span> {r.name.replace('The ', '')}
            </span>
          </Link>
        ))}
      </div>
      <div className="absolute inset-x-0 bottom-24 z-10 flex gap-2 overflow-x-auto px-5 pb-2 no-scrollbar sm:hidden">
        {(rooms ?? []).map((r) => (
          <Link key={r.id} to={`/rooms/${r.slug}`} className={cn('whitespace-nowrap border px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] backdrop-blur-md', r.id === scene.id ? 'border-ivory bg-ivory text-espresso' : 'border-ivory/30 bg-espresso/50 text-ivory')}>
            {r.name}
          </Link>
        ))}
      </div>

      {/* Shop-the-room bar */}
      <motion.div initial={{ y: 60, opacity: 0 }} animate={{ y: ready ? 0 : 60, opacity: ready ? 1 : 0 }} transition={{ duration: 0.8, delay: 0.5, ease: [0.16, 1, 0.3, 1] }} className={cn('absolute inset-x-0 bottom-0 z-10 flex flex-wrap items-center justify-between gap-4 border-t border-ivory/15 bg-espresso/60 px-5 py-4 backdrop-blur-xl transition-all duration-500 sm:px-10 lg:px-14', selected && 'lg:right-[400px]')}>
        <div className="flex items-center gap-6">
          <div>
            <div className="eyebrow text-ivory/60">Shop this room</div>
            <div className="mt-1 font-display text-[22px] leading-none">
              {scene.items.filter((i) => i.productId).length} pieces · <span className="tabular">{formatPrice(scene.totalValue)}</span>
            </div>
          </div>
          <div className="hidden items-center gap-2 text-[11px] uppercase tracking-[0.14em] text-ivory/60 sm:flex">
            <Ruler className="h-3.5 w-3.5" /> 6.0 × 5.0 m
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="light" size="sm" icon={<ShoppingBag className="h-4 w-4" />} onClick={() => setCartOpen(true)}>
            View bag
          </Button>
          <ShopTheRoom scene={scene} products={products} />
          <Button variant="ghost" size="sm" to={`/planner?template=${({ 'seren-living': 'modern-living', 'nocturnal-lounge': 'modern-living', 'somnus-bedroom': 'scandinavian-bedroom', 'gallery-dining': 'minimalist-dining' } as Record<string, string>)[scene.slug] ?? 'modern-living'}`} className="text-ivory hover:bg-ivory/10" iconRight={<ArrowRight className="h-4 w-4" />}>
            Rebuild in planner
          </Button>
        </div>
      </motion.div>

      {/* Hint */}
      <AnimatePresence>
        {ready && !selected && (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="pointer-events-none absolute inset-x-0 bottom-28 z-10 flex justify-center lg:bottom-auto lg:top-28">
            <span className="border border-ivory/15 bg-espresso/60 px-4 py-2 text-[11px] uppercase tracking-[0.16em] text-ivory/80 backdrop-blur-md">Drag to look around · Select a marker to shop the piece</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Product panel */}
      <AnimatePresence>
        {selected && (
          <motion.aside key={selected.id} initial={{ x: 420, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 420, opacity: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 30 }} className="absolute inset-x-0 bottom-0 z-20 max-h-[72svh] overflow-y-auto border-t border-ivory/15 bg-canvas text-ink shadow-float sm:inset-x-auto sm:inset-y-0 sm:right-0 sm:max-h-none sm:w-[400px] sm:border-l sm:border-t-0">
            <ProductPanel item={selected} product={selectedProduct} onClose={() => setSelectedId(null)} onZones={(z) => setLiveZones((cur) => ({ ...cur, [selected.id]: z }))} />
          </motion.aside>
        )}
      </AnimatePresence>
    </div>
  );
}

function Ready({ onReady }: { onReady: () => void }) {
  useEffect(() => {
    const t = setTimeout(onReady, 350);
    return () => clearTimeout(t);
  }, [onReady]);
  return null;
}

function ShopTheRoom({ scene, products }: { scene: RoomScene; products: Map<string, ProductSummary> }) {
  const addToCart = useAddToCart();
  const [busy, setBusy] = useState(false);
  const addAll = async () => {
    setBusy(true);
    const seen = new Set<string>();
    for (const item of scene.items) {
      if (!item.productId || seen.has(item.productId)) continue;
      seen.add(item.productId);
      const p = products.get(item.productId);
      if (p && p.stock > 0) addToCart(p, 1, []);
      await new Promise((r) => setTimeout(r, 120));
    }
    setBusy(false);
  };
  return (
    <Button variant="accent" size="sm" loading={busy} onClick={addAll} icon={<Sparkles className="h-4 w-4" />}>
      Add all pieces
    </Button>
  );
}

export function ProductPanel({ item, product, onClose, onZones }: { item: RoomScene['items'][number]; product: ProductSummary | null; onClose: () => void; onZones?: (z: RoomScene['items'][number]['zones']) => void }) {
  const { data: detail, isLoading } = useQuery({ queryKey: ['product', product?.slug], queryFn: () => productsApi.detail(product!.slug), enabled: !!product, staleTime: 60_000 });
  const [selection, setSelection] = useState<Record<string, string>>({});
  useEffect(() => {
    if (detail) setSelection(defaultSelection(detail));
  }, [detail]);
  const variant = detail ? resolveVariant(detail, selection) : null;
  useEffect(() => {
    if (variant) onZones?.(variant.zones as RoomScene['items'][number]['zones']);
  }, [variant, onZones]);
  const addToCart = useAddToCart();

  return (
    <div className="flex h-full flex-col">
      <div className="relative aspect-[16/10] overflow-hidden bg-surface-2">
        {product ? <img src={product.image} alt={product.name} className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center text-[12px] uppercase tracking-[0.2em] text-ink-muted">Decorative piece</div>}
        <button onClick={onClose} aria-label="Close panel" className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-canvas/85 text-ink backdrop-blur-sm transition-colors hover:bg-canvas">
          <X className="h-4 w-4" strokeWidth={1.5} />
        </button>
      </div>
      <div className="flex flex-1 flex-col overflow-y-auto px-6 py-5">
        {product ? (
          <>
            <div className="eyebrow text-ink-muted">{product.category.name} · In this room</div>
            <h2 className="mt-2 font-display text-[28px] leading-tight text-ink">{product.name}</h2>
            <p className="mt-1 text-[13px] italic text-ink-muted">{product.tagline}</p>
            <div className="mt-2 flex items-center gap-3">
              {variant ? <span className="font-semibold tabular">{formatPrice(variant.price)}</span> : <span className="font-semibold tabular">{formatPrice(product.price)}</span>}
              <RatingStars value={product.ratingAverage} size={12} />
              <span className="text-[12px] text-ink-muted">{product.ratingCount}</span>
            </div>
            {isLoading && (
              <div className="mt-5 flex justify-center">
                <Spinner />
              </div>
            )}
            {detail && variant && (
              <>
                <div className="mt-5 border-t border-line pt-5">
                  <VariantPicker options={detail.options} selection={selection} onChange={(o, v) => setSelection((s) => ({ ...s, [o]: v }))} compact />
                </div>
                <p className="mt-3 text-[11px] uppercase tracking-[0.14em] text-ink-muted">{variant.outOfStock ? 'This configuration is sold out' : 'In stock · Ships in 2–4 weeks'} · {variant.sku}</p>
                <div className="mt-auto pt-6">
                  <Button
                    full
                    size="lg"
                    disabled={variant.outOfStock}
                    icon={<ShoppingBag className="h-4 w-4" />}
                    onClick={(e) => {
                      const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
                      addToCart({ ...product, price: variant.price }, 1, variant.options, { x: r.left + r.width / 2, y: r.top + r.height / 2 });
                    }}
                  >
                    {variant.outOfStock ? 'Sold out' : 'Add to bag'}
                  </Button>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <Button variant="outline" to={`/product/${product.slug}`} iconRight={<ArrowRight className="h-4 w-4" />}>
                      Details
                    </Button>
                    <Button variant="ghost" to={`/planner?product=${product.slug}`}>
                      Place in my room
                    </Button>
                  </div>
                </div>
              </>
            )}
          </>
        ) : (
          <div className="flex flex-1 flex-col items-start justify-center">
            <h2 className="font-display text-[26px] text-ink">{item.label}</h2>
            <p className="mt-2 text-[14px] leading-relaxed text-ink-muted">This piece is a styling prop from the AURA studio. Browse similar accessories from the collection.</p>
            <Button className="mt-5" variant="outline" to="/shop?category=home-accessories" iconRight={<ArrowRight className="h-4 w-4" />}>
              Browse accessories
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

