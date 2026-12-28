import { useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, useScroll, useTransform } from 'framer-motion';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, ArrowUpRight, Sparkles, Ruler, ShieldCheck, Truck, Leaf } from 'lucide-react';
import { Button, SectionHeader, Reveal, Eyebrow, ImageSmart, Badge } from '@/components/ui';
import { ProductCard } from '@/components/product/ProductCard';
import { catalogApi, productsApi, roomsApi, configApi } from '@/services';
import { mediaUrl, formatPrice } from '@/lib/utils';
import { useUiStore } from '@/store/ui';
import type { Collection } from '@shared/types';

const ease = [0.16, 1, 0.3, 1] as const;

export default function HomePage() {
  return (
    <>
      <Hero />
      <ValueMarquee />
      <CollectionsSection />
      <TrendingSection />
      <CuratedSpaces />
      <IntelligenceSection />
      <CraftSection />
      <PlannerPromo />
    </>
  );
}

// ---------------------------------------------------------------------------
// Hero
// ---------------------------------------------------------------------------
const HEADLINE = ['Make Space', 'for Beautiful', 'Living.'];

function Hero() {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] });
  const imgY = useTransform(scrollYProgress, [0, 1], ['0%', '18%']);
  const imgScale = useTransform(scrollYProgress, [0, 1], [1.08, 1.18]);
  const textY = useTransform(scrollYProgress, [0, 1], [0, -60]);
  const fade = useTransform(scrollYProgress, [0, 0.6], [1, 0]);
  const navigate = useNavigate();

  return (
    <section ref={ref} className="relative overflow-hidden bg-canvas">
      <div className="relative mx-auto grid min-h-[calc(100svh-2rem)] max-w-[1680px] grid-cols-1 lg:grid-cols-12">
        {/* Editorial text block */}
        <motion.div style={{ y: textY, opacity: fade }} className="relative z-10 flex flex-col justify-center px-5 pb-14 pt-10 sm:px-10 lg:col-span-5 lg:py-24 lg:pl-[max(2.5rem,calc((100vw-1480px)/2+2.5rem))] lg:pr-0">
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, delay: 0.3, ease }} className="eyebrow text-accent">
            Autumn — Winter 2026 · Copenhagen
          </motion.div>
          <h1 className="mt-6 font-display font-light text-ink text-display-xl leading-[0.95] tracking-[-0.02em]">
            {HEADLINE.map((line, i) => (
              <span key={line} className="block overflow-hidden pb-[0.08em]">
                <motion.span className="block" initial={{ y: '110%' }} animate={{ y: 0 }} transition={{ duration: 1.1, delay: 0.35 + i * 0.12, ease }}>
                  {i === 2 ? (
                    <>
                      <em className="font-normal italic text-espresso dark:text-ivory">{line.replace('.', '')}</em>
                      <span className="text-accent">.</span>
                    </>
                  ) : (
                    line
                  )}
                </motion.span>
              </span>
            ))}
          </h1>
          <motion.p initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, delay: 0.85, ease }} className="mt-8 max-w-md text-[15px] leading-relaxed text-ink-muted md:text-[17px]">
            Furniture, lighting and objects composed into rooms you can walk through, make your own and live with for decades. Designed in Copenhagen. Delivered with white-glove care.
          </motion.p>
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, delay: 1, ease }} className="mt-10 flex flex-wrap items-center gap-4">
            <Button to="/shop" size="lg" iconRight={<ArrowRight className="h-4 w-4" />}>
              Explore Collection
            </Button>
            <Button to="/planner" size="lg" variant="ghost" iconRight={<ArrowUpRight className="h-4 w-4" />} className="border-b border-ink/30 rounded-none px-0 hover:bg-transparent">
              Design Your Space
            </Button>
          </motion.div>
          <motion.ul initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.9, delay: 1.2 }} className="mt-14 hidden gap-10 lg:flex">
            {[
              ['4.9 / 5', '2,400+ reviews'],
              ['15 years', 'Frame guarantee'],
              ['2–4 weeks', 'White-glove delivery'],
            ].map(([v, l]) => (
              <li key={l} className="border-l border-line pl-4">
                <div className="font-display text-[22px] leading-none text-ink">{v}</div>
                <div className="mt-1.5 text-[11px] uppercase tracking-[0.16em] text-ink-muted">{l}</div>
              </li>
            ))}
          </motion.ul>
        </motion.div>

        {/* Immersive image */}
        <motion.div initial={{ clipPath: 'inset(0 0 100% 0)' }} animate={{ clipPath: 'inset(0 0 0% 0)' }} transition={{ duration: 1.3, delay: 0.15, ease }} className="relative h-[62svh] overflow-hidden bg-surface-2 lg:col-span-7 lg:ml-8 lg:h-auto" data-cursor="view" data-cursor-label="Explore">
          <motion.div style={{ y: imgY, scale: imgScale }} className="absolute inset-0">
            <img src="/uploads/seed/hero-living.jpg" alt="A bright living room with a curved ivory sofa, oak coffee table and floor-to-ceiling windows" className="h-full w-full object-cover" fetchPriority="high" />
          </motion.div>
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-espresso/35 via-transparent to-transparent" />
          <button onClick={() => navigate('/rooms/seren-living')} className="absolute inset-0 hidden lg:block" aria-label="Step inside the Seren living room" />

          {/* Floating product tags */}
          <div className="pointer-events-none absolute inset-0 hidden lg:block">
            <HotspotTag className="left-[22%] top-[52%]" label="Seren Sofa" price={289000} to="/product/seren-sofa" delay={1.6} />
            <HotspotTag className="left-[58%] top-[44%]" label="Halcyon Coffee Table" price={98000} to="/product/halcyon-coffee-table" delay={1.8} />
            <HotspotTag className="left-[78%] top-[30%]" label="Terra Floor Lamp" price={64000} to="/product/terra-floor-lamp" delay={2} />
          </div>

          {/* Room caption */}
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, delay: 1.4 }} className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 p-6 lg:p-10">
            <div className="text-ivory">
              <div className="eyebrow text-ivory/80">Featured room</div>
              <div className="mt-2 font-display text-[26px] leading-tight lg:text-[32px]">The Seren Living Room</div>
            </div>
            <Link to="/rooms/seren-living" className="link-underline flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-ivory">
              Step inside in 3D <ArrowUpRight className="h-4 w-4" />
            </Link>
          </motion.div>

          {/* Vertical caption */}
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.8, duration: 1 }} className="absolute left-6 top-28 hidden text-ivory/70 xl:block" style={{ writingMode: 'vertical-rl' }}>
            <span className="text-[10px] uppercase tracking-[0.3em]">Seren · Halcyon · Terra · Lugo — The 2026 Edit</span>
          </motion.div>
        </motion.div>

        {/* Scroll indicator */}
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 2, duration: 1 }} className="pointer-events-none absolute bottom-8 left-5 z-10 hidden items-center gap-3 sm:flex lg:left-[max(2.5rem,calc((100vw-1480px)/2+2.5rem))]">
          <span className="relative block h-10 w-px overflow-hidden bg-line-strong">
            <motion.span className="absolute left-0 top-0 h-4 w-px bg-ink" animate={{ y: [-16, 40] }} transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }} />
          </span>
          <span className="text-[10px] uppercase tracking-[0.24em] text-ink-muted">Scroll to explore</span>
        </motion.div>
      </div>
    </section>
  );
}

function HotspotTag({ className, label, price, to, delay }: { className: string; label: string; price: number; to: string; delay: number }) {
  return (
    <motion.div initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay, duration: 0.8, ease }} style={{ pointerEvents: 'auto' }} className={`group absolute ${className}`}>
      <Link to={to} className="flex items-center gap-3">
        <span className="relative flex h-4 w-4 items-center justify-center">
          <span className="absolute h-4 w-4 animate-ping rounded-full bg-ivory/40" style={{ animationDuration: '2.6s' }} />
          <span className="relative h-2.5 w-2.5 rounded-full border-2 border-espresso bg-ivory shadow-paper transition-transform duration-300 group-hover:scale-125" />
        </span>
        <span className="translate-x-[-6px] border border-ivory/30 bg-espresso/55 px-3 py-2 text-ivory opacity-0 backdrop-blur-md transition-all duration-500 ease-out-expo group-hover:translate-x-0 group-hover:opacity-100">
          <span className="block whitespace-nowrap text-[13px] font-medium">{label}</span>
          <span className="block text-[11px] text-ivory/70 tabular">{formatPrice(price)}</span>
        </span>
      </Link>
    </motion.div>
  );
}

function ValueMarquee() {
  const items = ['FSC-certified timber', '15-year frame guarantee', 'White-glove delivery', 'Designed in Copenhagen', 'Small-batch ceramics', 'Natural materials only'];
  const row = [...items, ...items];
  return (
    <div className="overflow-hidden border-y border-line bg-surface">
      <div className="flex h-14 w-max animate-marquee items-center hover:[animation-play-state:paused]">
        {row.map((t, i) => (
          <span key={i} className="flex items-center gap-8 pr-8 text-[11px] font-semibold uppercase tracking-[0.2em] text-ink-muted">
            {t}
            <span className="h-1 w-1 rounded-full bg-accent" />
          </span>
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Featured collections
// ---------------------------------------------------------------------------
const COLLECTION_LAYOUT = [
  { span: 'lg:col-span-7', ratio: '4/3' },
  { span: 'lg:col-span-5', ratio: '4/5' },
  { span: 'lg:col-span-5', ratio: '4/5' },
  { span: 'lg:col-span-7', ratio: '4/3' },
  { span: 'lg:col-span-6', ratio: '4/3' },
  { span: 'lg:col-span-6', ratio: '4/3' },
];

function CollectionsSection() {
  const { data: collections } = useQuery({ queryKey: ['collections', 'featured'], queryFn: () => catalogApi.collections(true), staleTime: 60_000 });
  const list = (collections ?? []).slice(0, 6);
  return (
    <section className="container-x py-section">
      <Reveal>
        <SectionHeader eyebrow="Collections" title="Rooms with a point of view" description="Six edits, each composed by our studio as a complete room — so every piece already has somewhere to belong." action={<Button to="/shop" variant="outline" iconRight={<ArrowRight className="h-4 w-4" />}>View all pieces</Button>} />
      </Reveal>
      <div className="mt-14 grid grid-cols-2 gap-4 lg:grid-cols-12 lg:gap-6">
        {list.map((c, i) => (
          <Reveal key={c.id} delay={i * 0.06} className={COLLECTION_LAYOUT[i]?.span}>
            <CollectionTile collection={c} index={i} ratio={COLLECTION_LAYOUT[i]?.ratio ?? '4/3'} />
          </Reveal>
        ))}
      </div>
    </section>
  );
}

export function CollectionTile({ collection, index, ratio = '4/3' }: { collection: Pick<Collection, 'name' | 'slug' | 'tagline' | 'imageUrl' | 'productCount'>; index?: number; ratio?: string }) {
  return (
    <Link to={`/shop?collection=${collection.slug}`} className="group relative block overflow-hidden bg-surface-2" style={{ aspectRatio: ratio }} data-cursor="view" data-cursor-label="Explore">
      <ImageSmart src={mediaUrl(collection.imageUrl)} alt={collection.name} sizes="(max-width: 1024px) 50vw, 40vw" imgClassName="transition-transform duration-[1400ms] ease-out-expo group-hover:scale-[1.06]" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-espresso/70 via-espresso/10 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 p-5 text-ivory lg:p-7">
        <div>
          <div className="eyebrow text-ivory/70">{String((index ?? 0) + 1).padStart(2, '0')}</div>
          <h3 className="mt-2 font-display text-[26px] leading-none lg:text-[34px]">{collection.name}</h3>
          {collection.productCount !== undefined && <p className="mt-2 text-[11px] uppercase tracking-[0.16em] text-ivory/70">{collection.productCount} pieces</p>}
        </div>
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-ivory/40 text-ivory transition-all duration-500 ease-out-expo group-hover:border-ivory group-hover:bg-ivory group-hover:text-espresso">
          <ArrowUpRight className="h-4 w-4" strokeWidth={1.5} />
        </span>
      </div>
    </Link>
  );
}

// ---------------------------------------------------------------------------
// Trending products
// ---------------------------------------------------------------------------
function TrendingSection() {
  const { data, isLoading } = useQuery({ queryKey: ['products', 'trending'], queryFn: () => productsApi.list({ sort: 'popular', pageSize: 8 }), staleTime: 60_000 });
  const items = data?.items ?? [];
  return (
    <section className="relative bg-surface py-section">
      <div className="container-x">
        <Reveal>
          <SectionHeader eyebrow="Trending" title="The pieces everyone is living with" description="Ranked by what our clients actually bring home — not by what we want to sell." action={<Button to="/shop?sort=popular" variant="ghost" iconRight={<ArrowRight className="h-4 w-4" />}>Shop trending</Button>} />
        </Reveal>
        <div className="mt-14 grid grid-cols-2 gap-x-4 gap-y-12 md:grid-cols-3 lg:grid-cols-4 lg:gap-x-8 lg:gap-y-16">
          {isLoading
            ? Array.from({ length: 8 }).map((_, i) => <div key={i} className="skeleton aspect-[4/5]" />)
            : items.map((p, i) => (
                <div key={p.id} className={i % 2 === 1 ? 'lg:translate-y-12' : undefined}>
                  <ProductCard product={p} index={i} />
                </div>
              ))}
        </div>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Curated spaces
// ---------------------------------------------------------------------------
const SPACE_IMAGES: Record<string, string> = { 'seren-living': '/uploads/seed/living-09.jpg', 'nocturnal-lounge': '/uploads/seed/moody-01.jpg', 'somnus-bedroom': '/uploads/seed/bedroom-01.jpg', 'gallery-dining': '/uploads/seed/dining-01.jpg' };

function CuratedSpaces() {
  const { data: rooms } = useQuery({ queryKey: ['rooms'], queryFn: roomsApi.list, staleTime: 60_000 });
  const featured = (rooms ?? [])[0];
  const others = (rooms ?? []).slice(1, 4);
  const pins = featured?.items.filter((i) => i.featured).slice(0, 4) ?? [];
  const pinPos = ['left-[18%] top-[56%]', 'left-[46%] top-[64%]', 'left-[68%] top-[50%]', 'left-[82%] top-[70%]'];
  return (
    <section className="relative overflow-hidden bg-espresso py-section text-ivory dark:bg-[#0f0d0b]">
      <div className="container-x">
        <Reveal>
          <SectionHeader eyebrow="Curated spaces" title="Step inside a room. Shop everything in it." description="Every piece in our curated rooms is placed by a designer and available to buy. Tap a marker to see the piece, or walk through the whole room in 3D." action={<Button to="/rooms" variant="light" iconRight={<ArrowUpRight className="h-4 w-4" />}>Open Room Explorer</Button>} inverted />
        </Reveal>
        {featured && (
          <Reveal className="mt-14">
            <div className="group relative aspect-[16/9] overflow-hidden bg-surface-2 md:aspect-[21/9]" data-cursor="view" data-cursor-label="Enter room">
              <ImageSmart src={SPACE_IMAGES[featured.slug]} alt={featured.name} sizes="100vw" className="absolute inset-0 h-full w-full" imgClassName="transition-transform duration-[1600ms] ease-out-expo group-hover:scale-[1.04]" />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-espresso/60 via-transparent to-espresso/20" />
              <Link to={`/rooms/${featured.slug}`} className="absolute inset-0 z-[1]" aria-label={`Enter ${featured.name}`} />
              <div className="pointer-events-none absolute inset-x-0 top-0 z-[2] flex items-start justify-between p-6 lg:p-10">
                <div>
                  <div className="eyebrow text-ivory/75">Room 01 — {featured.name}</div>
                  <div className="mt-2 max-w-md font-display text-[22px] leading-tight lg:text-[30px]">{featured.tagline}</div>
                </div>
                <Badge tone="light" className="hidden sm:inline-flex">{featured.items.length} pieces · {formatPrice(featured.totalValue)}</Badge>
              </div>
              {pins.map((pin, i) => (
                <Link key={pin.id} to={`/rooms/${featured.slug}?item=${pin.id}`} className={`absolute z-[2] ${pinPos[i % pinPos.length]} pointer-events-auto`} aria-label={pin.label}>
                  <span className="relative flex h-5 w-5 items-center justify-center">
                    <span className="absolute h-5 w-5 animate-ping rounded-full bg-ivory/40" style={{ animationDuration: `${2.4 + i * 0.3}s` }} />
                    <span className="relative h-3 w-3 rounded-full border-2 border-espresso bg-ivory shadow-paper" />
                  </span>
                  <span className="absolute left-6 top-1/2 -translate-y-1/2 whitespace-nowrap border border-ivory/25 bg-espresso/70 px-3 py-1.5 text-[12px] text-ivory opacity-0 backdrop-blur-md transition-opacity duration-300 group-hover:opacity-100">
                    {pin.label}
                  </span>
                </Link>
              ))}
            </div>
          </Reveal>
        )}
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {others.map((r, i) => (
            <Reveal key={r.id} delay={i * 0.08}>
              <Link to={`/rooms/${r.slug}`} className="group relative block aspect-[4/5] overflow-hidden bg-surface-2" data-cursor="view" data-cursor-label="Enter room">
                <ImageSmart src={SPACE_IMAGES[r.slug] ?? '/uploads/seed/living-04.jpg'} alt={r.name} sizes="(max-width: 768px) 100vw, 33vw" imgClassName="transition-transform duration-[1400ms] ease-out-expo group-hover:scale-105" />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-espresso/75 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 p-5">
                  <div className="eyebrow text-ivory/70">Room 0{i + 2}</div>
                  <div className="mt-1.5 font-display text-[24px] leading-tight text-ivory">{r.name}</div>
                  <div className="mt-1 text-[12px] text-ivory/70">{r.items.length} pieces</div>
                </div>
              </Link>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Design Intelligence
// ---------------------------------------------------------------------------
function IntelligenceSection() {
  const { data: config } = useQuery({ queryKey: ['config'], queryFn: configApi.get, staleTime: 60_000 });
  const setAssistantOpen = useUiStore((s) => s.setAssistantOpen);
  return (
    <section className="container-x py-section">
      <div className="grid items-center gap-12 lg:grid-cols-12">
        <Reveal className="lg:col-span-6">
          <div className="relative aspect-[5/4] overflow-hidden bg-surface-2" data-cursor="view" data-cursor-label="Meet AURA">
            <ImageSmart src="/uploads/seed/living-10.jpg" alt="A reading corner with an armchair and a brass floor lamp" sizes="(max-width: 1024px) 100vw, 50vw" />
            <div className="absolute left-5 top-5">
              <Badge tone="dark" className="gap-1.5">
                <Sparkles className="h-3 w-3" /> AURA Intelligence
              </Badge>
            </div>
          </div>
        </Reveal>
        <Reveal delay={0.1} className="lg:col-span-6 lg:pl-10">
          <Eyebrow>AURA Design Intelligence</Eyebrow>
          <h2 className="mt-4 text-display-md text-ink text-balance">An interior designer, available whenever inspiration strikes.</h2>
          <p className="mt-5 max-w-lg text-[15px] leading-relaxed text-ink-muted md:text-[16px]">
            Describe the room you want — the mood, the palette, the budget — and AURA composes a coordinated set of real pieces from our collection, explains the materials and suggests alternatives that fit.
          </p>
          <ul className="mt-8 divide-y divide-line border-y border-line">
            {[
              ['Style-matched recommendations', 'Scandinavian to Japandi, every suggestion follows your chosen language.'],
              ['Coordinated collections', 'Sofa, rug, lamp and objects chosen to work together, not just together in a cart.'],
              ['Budget-aware alternatives', 'Ask for a lower price and AURA finds the closest piece in a different material.'],
            ].map(([t, d]) => (
              <li key={t} className="grid gap-1 py-4 sm:grid-cols-[1fr_1.4fr] sm:gap-6">
                <span className="text-[14px] font-semibold text-ink">{t}</span>
                <span className="text-[13px] leading-relaxed text-ink-muted">{d}</span>
              </li>
            ))}
          </ul>
          <div className="mt-8 flex flex-wrap gap-3">
            {config?.assistant.enabled ? (
              <Button size="lg" onClick={() => setAssistantOpen(true)} icon={<Sparkles className="h-4 w-4" />}>
                Start a conversation
              </Button>
            ) : (
              <Button size="lg" to="/design-intelligence" icon={<Sparkles className="h-4 w-4" />}>
                Meet Design Intelligence
              </Button>
            )}
            <Button size="lg" variant="ghost" to="/rooms" iconRight={<ArrowUpRight className="h-4 w-4" />}>
              Browse curated rooms
            </Button>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Craft
// ---------------------------------------------------------------------------
function CraftSection() {
  return (
    <section className="bg-surface py-section">
      <div className="container-x">
        <Reveal className="max-w-3xl">
          <Eyebrow>Our promise</Eyebrow>
          <h2 className="mt-4 text-display-lg text-ink text-balance">Made slowly, to be kept.</h2>
          <p className="mt-6 text-[15px] leading-relaxed text-ink-muted md:text-[17px]">Every AURA piece begins with solid timber, natural fibre and a maker's name. We visit every workshop, pay for craftsmanship rather than volume and guarantee every frame for fifteen years.</p>
        </Reveal>
        <div className="mt-16 grid gap-10 lg:grid-cols-12">
          <div className="grid grid-cols-2 gap-8 lg:col-span-5 lg:grid-cols-1 lg:gap-6">
            {[
              [ShieldCheck, '15-year guarantee', 'Every frame, every joint — repaired or replaced.'],
              [Leaf, '100% FSC timber', 'Oak, walnut and ash from certified European forests.'],
              [Truck, 'White-glove delivery', 'Delivered, placed and assembled in your room.'],
              [Ruler, 'Made to measure', 'Most pieces can be sized to your space.'],
            ].map(([Icon, t, d], i) => {
              const I = Icon as typeof ShieldCheck;
              return (
                <Reveal key={t as string} delay={i * 0.06} className="flex gap-5 border-t border-line pt-6">
                  <I className="mt-0.5 h-5 w-5 shrink-0 text-accent" strokeWidth={1.5} />
                  <div>
                    <div className="text-[15px] font-semibold text-ink">{t as string}</div>
                    <p className="mt-1 text-[13px] leading-relaxed text-ink-muted">{d as string}</p>
                  </div>
                </Reveal>
              );
            })}
          </div>
          <div className="grid grid-cols-12 gap-4 lg:col-span-7 lg:gap-6">
            {[
              ['/uploads/seed/sideboard-02.jpg', 'Dovetailed joinery', 'col-span-12 aspect-[16/9]', 0],
              ['/uploads/seed/shelf-01.jpg', 'Hand-finished oak', 'col-span-6 aspect-[4/5]', 0.1],
              ['/uploads/seed/vase-02.jpg', 'Small-batch ceramics', 'col-span-6 aspect-[4/5]', 0.2],
            ].map(([src, cap, cls, delay]) => (
              <Reveal key={src as string} delay={delay as number} className={cls as string}>
                <figure className="relative h-full overflow-hidden bg-surface-2" style={{ aspectRatio: (cls as string).includes('16/9') ? '16/9' : '4/5' }}>
                  <ImageSmart src={src as string} alt={cap as string} sizes="(max-width: 1024px) 100vw, 50vw" />
                  <figcaption className="absolute bottom-3 left-3 bg-canvas/85 px-3 py-1.5 text-[11px] uppercase tracking-[0.16em] text-ink backdrop-blur-sm">{cap as string}</figcaption>
                </figure>
              </Reveal>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Planner promo
// ---------------------------------------------------------------------------
function PlannerPromo() {
  return (
    <section className="container-x py-section">
      <div className="grid items-center gap-12 lg:grid-cols-12">
        <Reveal className="lg:col-span-6 lg:pl-10">
          <Eyebrow>Room Planner</Eyebrow>
          <h2 className="mt-4 text-display-md text-ink text-balance">Plan the room before you buy a single thing.</h2>
          <p className="mt-5 max-w-lg text-[15px] leading-relaxed text-ink-muted md:text-[16px]">
            Start from a template or an empty floor. Place pieces from the collection, move and rotate them, try floor and wall colours, then switch to 3D to see your plan come to life. Save as many rooms as you like.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button size="lg" to="/planner" iconRight={<ArrowRight className="h-4 w-4" />}>
              Open Room Planner
            </Button>
            <Button size="lg" variant="ghost" to="/rooms">
              Prefer to explore? Visit the rooms
            </Button>
          </div>
        </Reveal>
        <Reveal delay={0.1} className="lg:col-span-6">
          <FloorPlanIllustration />
        </Reveal>
      </div>
    </section>
  );
}

function FloorPlanIllustration() {
  return (
    <div className="relative overflow-hidden border border-line bg-surface p-6 sm:p-10" data-cursor="drag" data-cursor-label="Drag">
      <svg viewBox="0 0 520 400" className="w-full" role="img" aria-label="Illustration of a room plan with a sofa, table, rug, armchair and lamp">
        <defs>
          <pattern id="plank" width="60" height="12" patternUnits="userSpaceOnUse">
            <rect width="60" height="12" fill="#D9C7AC" />
            <line x1="0" y1="11.5" x2="60" y2="11.5" stroke="#C9B394" strokeWidth="1" />
          </pattern>
        </defs>
        <rect x="10" y="10" width="500" height="380" fill="url(#plank)" stroke="#302820" strokeWidth="3" />
        <rect x="200" y="8" width="140" height="4" fill="#F7F4EE" stroke="#302820" strokeWidth="1.5" />
        <g>
          <rect x="40" y="40" width="220" height="150" fill="#E9E2D4" stroke="#302820" strokeWidth="2" />
          <rect x="52" y="52" width="196" height="80" fill="#F1EBE1" stroke="#302820" strokeWidth="1" />
          <line x1="150" y1="52" x2="150" y2="132" stroke="#302820" strokeWidth="1" />
        </g>
        <ellipse cx="300" cy="200" rx="110" ry="65" fill="#F7F4EE" stroke="#A58B68" strokeWidth="2" strokeDasharray="6 4" />
        <rect x="250" y="170" width="100" height="56" rx="6" fill="#302820" opacity="0.9" />
        <rect x="390" y="120" width="86" height="86" rx="10" fill="#C9BBA8" stroke="#302820" strokeWidth="2" />
        <circle cx="470" cy="300" r="16" fill="#F7F4EE" stroke="#A58B68" strokeWidth="2" />
        <circle cx="470" cy="300" r="4" fill="#A58B68" />
        <g transform="translate(60 250)">
          <rect width="120" height="40" rx="2" fill="#D7C8B2" stroke="#302820" strokeWidth="2" />
          <line x1="10" y1="8" x2="110" y2="8" stroke="#302820" strokeWidth="0.6" />
          <line x1="10" y1="20" x2="110" y2="20" stroke="#302820" strokeWidth="0.6" />
          <line x1="10" y1="32" x2="110" y2="32" stroke="#302820" strokeWidth="0.6" />
        </g>
        <g fontFamily="Manrope, sans-serif" fontSize="10" fill="#7A7266" letterSpacing="2">
          <text x="40" y="36">SOFA</text>
          <text x="390" y="112">ARMCHAIR</text>
          <text x="60" y="246">SIDEBOARD</text>
          <text x="446" y="334">LAMP</text>
        </g>
      </svg>
      <div className="mt-4 flex items-center justify-between border-t border-line pt-4 text-[11px] uppercase tracking-[0.16em] text-ink-muted">
        <span>Modern Living Room · 5.2 × 4.2 m</span>
        <span className="flex items-center gap-2"><Ruler className="h-3.5 w-3.5" /> True to scale</span>
      </div>
    </div>
  );
}
