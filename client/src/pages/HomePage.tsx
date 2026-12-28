import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { AnimatePresence, motion, useScroll, useTransform } from 'framer-motion';
import { ArrowRight, ArrowUpRight, Box, Leaf, Ruler, ShieldCheck, Sparkles, Truck } from 'lucide-react';
import { MATERIALS, MODEL_FOOTPRINT, PLANNER_TEMPLATES } from '@shared/constants';
import type { Collection, MaterialKey, RoomKey, RoomTemplate, StyleKey } from '@shared/types';
import { Badge, Button, Eyebrow, ImageSmart, RatingStars, Reveal, SectionHeader } from '@/components/ui';
import { ProductCard } from '@/components/product/ProductCard';
import { LiveStudioShowcase } from '@/components/home/LiveStudioShowcase';
import { catalogApi, configApi, productsApi, roomsApi } from '@/services';
import { cn, formatPrice, mediaUrl } from '@/lib/utils';
import { useUiStore } from '@/store/ui';

const ease = [0.16, 1, 0.3, 1] as const;

export default function HomePage() {
  return (
    <>
      <Hero />
      <ValueMarquee />
      <LiveStudioShowcase />
      <CollectionsSection />
      <TrendingSection />
      <CuratedSpaces />
      <IntelligenceSection />
      <CraftSection />
      <PlannerPromo />
      <EditorialVoicesSection />
    </>
  );
}

// ---------------------------------------------------------------------------
// Hero — Multi-scene interactive editorial stage
// ---------------------------------------------------------------------------
const HEADLINE = ['Make Space', 'for Beautiful', 'Living.'];
const HERO_AUTO_MS = 7000;

interface HeroScene {
  index: string;
  label: string;
  name: string;
  tagline: string;
  image: string;
  alt: string;
  roomPath: string;
  hotspots: { className: string; label: string; price: number; to: string }[];
}

const HERO_SCENES: HeroScene[] = [
  {
    index: '01',
    label: 'Living',
    name: 'The Seren Living Room',
    tagline: 'Ivory bouclé, honed marble and warm oak composed for afternoon light.',
    image: '/uploads/seed/hero-living.jpg',
    alt: 'A bright living room with a curved ivory sofa, oak coffee table and floor-to-ceiling windows',
    roomPath: '/rooms/seren-living',
    hotspots: [
      { className: 'left-[22%] top-[52%]', label: 'Seren Sofa', price: 289000, to: '/product/seren-sofa' },
      { className: 'left-[58%] top-[44%]', label: 'Halcyon Coffee Table', price: 98000, to: '/product/halcyon-coffee-table' },
      { className: 'left-[78%] top-[30%]', label: 'Terra Floor Lamp', price: 64000, to: '/product/terra-floor-lamp' },
    ],
  },
  {
    index: '02',
    label: 'Bedroom',
    name: 'The Somnus Bedroom',
    tagline: 'Washed linen, pale ash and quiet bedside lighting for slow mornings.',
    image: '/uploads/seed/bedroom-01.jpg',
    alt: 'A serene Scandinavian bedroom with an upholstered bed, pale wood bench and soft daylight',
    roomPath: '/rooms/somnus-bedroom',
    hotspots: [
      { className: 'left-[48%] top-[52%]', label: 'Somnus Bed', price: 249000, to: '/product/somnus-bed' },
      { className: 'left-[24%] top-[42%]', label: 'Aura Bedside Lamp', price: 29000, to: '/product/aura-bedside-lamp' },
      { className: 'left-[64%] top-[68%]', label: 'Nyx Bench', price: 56000, to: '/product/nyx-bench' },
    ],
  },
  {
    index: '03',
    label: 'Lounge',
    name: 'The Nocturnal Lounge',
    tagline: 'Deep walnut, brushed brass and sculpted seating made for late evenings.',
    image: '/uploads/seed/moody-01.jpg',
    alt: 'An atmospheric lounge room with sculptural seating, dark timber and warm ambient lighting',
    roomPath: '/rooms/nocturnal-lounge',
    hotspots: [
      { className: 'left-[30%] top-[58%]', label: 'Cloud Armchair', price: 145000, to: '/product/cloud-armchair' },
      { className: 'left-[68%] top-[54%]', label: 'Lugo Sideboard', price: 215000, to: '/product/lugo-sideboard' },
      { className: 'left-[52%] top-[24%]', label: 'Halo Pendant', price: 52000, to: '/product/halo-pendant' },
    ],
  },
];

function Hero() {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] });
  const imgY = useTransform(scrollYProgress, [0, 1], ['0%', '16%']);
  const imgScale = useTransform(scrollYProgress, [0, 1], [1.06, 1.16]);
  const textY = useTransform(scrollYProgress, [0, 1], [0, -50]);
  const fade = useTransform(scrollYProgress, [0, 0.65], [1, 0]);
  const navigate = useNavigate();

  const [sceneIdx, setSceneIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const scene = HERO_SCENES[sceneIdx]!;

  useEffect(() => {
    if (paused) return;
    const timer = window.setInterval(() => {
      setSceneIdx((i) => (i + 1) % HERO_SCENES.length);
    }, HERO_AUTO_MS);
    return () => window.clearInterval(timer);
  }, [paused]);

  return (
    <section ref={ref} className="relative overflow-hidden bg-canvas pt-[72px]">
      <div className="relative mx-auto grid min-h-[calc(100svh-6.5rem)] max-w-[1680px] grid-cols-1 lg:h-[calc(100svh-6.5rem)] lg:min-h-[580px] lg:max-h-[860px] lg:grid-cols-12">
        {/* Editorial text block */}
        <motion.div
          style={{ y: textY, opacity: fade }}
          className="relative z-10 flex flex-col justify-center px-5 pb-10 pt-8 sm:px-10 lg:col-span-5 lg:py-8 lg:pl-[max(2.5rem,calc((100vw-1480px)/2+2.5rem))] lg:pr-0"
        >
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, delay: 0.15, ease }}
            className="eyebrow text-accent"
          >
            Autumn — Winter 2026 · Copenhagen
          </motion.div>
          <h1 className="mt-4 font-display font-light text-ink text-display-xl leading-[0.94] tracking-[-0.02em] lg:text-[clamp(3.25rem,6.2vw,5.75rem)]">
            {HEADLINE.map((line, i) => (
              <span key={line} className="block overflow-hidden pb-[0.06em]">
                <motion.span
                  className="block"
                  initial={{ y: '110%' }}
                  animate={{ y: 0 }}
                  transition={{ duration: 1.05, delay: 0.2 + i * 0.11, ease }}
                >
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
          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, delay: 0.65, ease }}
            className="mt-4 max-w-md text-[15px] leading-relaxed text-ink-muted md:text-[15.5px]"
          >
            Furniture, lighting and objects composed into rooms you can walk through in 3D, customise live and live with for decades.
          </motion.p>
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, delay: 0.8, ease }}
            className="mt-6 flex flex-wrap items-center gap-3"
          >
            <Button to="/shop" size="md" iconRight={<ArrowRight className="h-4 w-4" />}>
              Explore Collection
            </Button>
            <Button to="/rooms" size="md" variant="outline" icon={<Box className="h-4 w-4" strokeWidth={1.5} />}>
              Step Inside 3D
            </Button>
          </motion.div>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.9, delay: 0.95 }}
            className="mt-4"
          >
            <Link
              to="/planner"
              className="link-underline inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-ink-muted transition-colors hover:text-ink"
            >
              <Ruler className="h-3.5 w-3.5 text-accent" strokeWidth={1.5} /> Open the Room Planner
              <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.5} />
            </Link>
          </motion.div>
          <motion.ul
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.9, delay: 1.05 }}
            className="mt-7 hidden gap-7 border-t border-line pt-5 lg:flex"
          >
            {[
              ['4.9 / 5', '2,400+ reviews'],
              ['15 years', 'Frame guarantee'],
              ['2–4 weeks', 'White-glove delivery'],
            ].map(([v, l]) => (
              <li key={l}>
                <div className="font-display text-[22px] leading-none text-ink tabular">{v}</div>
                <div className="mt-1.5 text-[10px] uppercase tracking-[0.18em] text-ink-muted">{l}</div>
              </li>
            ))}
          </motion.ul>
        </motion.div>

        {/* Immersive multi-scene stage */}
        <motion.div
          initial={{ clipPath: 'inset(0 0 100% 0)' }}
          animate={{ clipPath: 'inset(0 0 0% 0)' }}
          transition={{ duration: 1.2, delay: 0.1, ease }}
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          className="relative h-[62svh] overflow-hidden bg-surface-2 lg:col-span-7 lg:ml-8 lg:h-auto"
          data-cursor="view"
          data-cursor-label="Explore"
        >
          <motion.div style={{ y: imgY, scale: imgScale }} className="absolute inset-0">
            <AnimatePresence mode="sync">
              <motion.img
                key={scene.roomPath}
                src={scene.image}
                alt={scene.alt}
                initial={{ opacity: 0, scale: 1.04 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.9, ease }}
                className="absolute inset-0 h-full w-full object-cover"
                fetchPriority={sceneIdx === 0 ? 'high' : 'auto'}
              />
            </AnimatePresence>
          </motion.div>

          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-espresso/70 via-espresso/15 to-transparent" />
          <button
            onClick={() => navigate(scene.roomPath)}
            className="absolute inset-0 z-[1] hidden lg:block"
            aria-label={`Step inside ${scene.name}`}
          />

          {/* Floating interactive hotspots */}
          <div className="pointer-events-none absolute inset-0 z-[2] hidden lg:block">
            {scene.hotspots.map((spot, i) => (
              <HotspotTag
                key={`${scene.roomPath}-${spot.label}`}
                className={spot.className}
                label={spot.label}
                price={spot.price}
                to={spot.to}
                delay={0.25 + i * 0.1}
                featured={i === 0}
              />
            ))}
          </div>

          {/* Caption + Scene switcher */}
          <div className="absolute inset-x-0 bottom-0 z-[3] flex flex-col gap-5 p-6 sm:flex-row sm:items-end sm:justify-between lg:p-10 lg:pr-24">
            <AnimatePresence mode="wait">
              <motion.div
                key={scene.roomPath}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.45, ease }}
                className="text-ivory"
              >
                <div className="eyebrow text-ivory/80">Room {scene.index} — Featured space</div>
                <div className="mt-2 font-display text-[26px] leading-tight lg:text-[32px]">{scene.name}</div>
                <p className="mt-1.5 hidden max-w-xs text-[13px] text-ivory/80 sm:block">{scene.tagline}</p>
                <Link
                  to={scene.roomPath}
                  className="link-underline mt-3 inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-ivory"
                >
                  Walk in 3D <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </motion.div>
            </AnimatePresence>

            {/* Scene selector pills with auto-advance progress bar */}
            <div className="flex shrink-0 items-center gap-1 border border-ivory/25 bg-espresso/55 p-1 backdrop-blur-md">
              {HERO_SCENES.map((s, i) => {
                const active = i === sceneIdx;
                return (
                  <button
                    key={s.roomPath}
                    type="button"
                    onClick={() => setSceneIdx(i)}
                    aria-label={`Show ${s.name}`}
                    aria-pressed={active}
                    className={cn(
                      'relative overflow-hidden whitespace-nowrap px-2.5 py-2 text-[10px] font-semibold uppercase tracking-[0.16em] transition-colors',
                      active ? 'bg-ivory text-espresso' : 'text-ivory/80 hover:text-ivory',
                    )}
                  >
                    <span className="tabular">{s.index}</span>
                    <span className="ml-1.5 hidden sm:inline">{s.label}</span>
                    {active && !paused && (
                      <motion.span
                        key={`${sceneIdx}-progress`}
                        initial={{ scaleX: 0 }}
                        animate={{ scaleX: 1 }}
                        transition={{ duration: HERO_AUTO_MS / 1000, ease: 'linear' }}
                        className="absolute inset-x-0 bottom-0 h-[2px] origin-left bg-accent"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Vertical editorial caption */}
          <div
            className="pointer-events-none absolute left-6 top-8 z-[2] hidden text-ivory/80 xl:block"
            style={{ writingMode: 'vertical-rl' }}
          >
            <span className="text-[10px] uppercase tracking-[0.3em]">Seren · Halcyon · Somnus · Cloud — The 2026 Edit</span>
          </div>
        </motion.div>
      </div>
    </section>
  );
}

function HotspotTag({
  className,
  label,
  price,
  to,
  delay,
  featured,
}: {
  className: string;
  label: string;
  price: number;
  to: string;
  delay: number;
  featured?: boolean;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.7 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ delay, duration: 0.55, ease }}
      style={{ pointerEvents: 'auto' }}
      className={`group absolute ${className}`}
    >
      <Link to={to} className="flex items-center gap-3 focus:outline-none">
        <span className="relative flex h-5 w-5 items-center justify-center">
          <span className="absolute h-5 w-5 animate-ping rounded-full bg-ivory/45" style={{ animationDuration: '2.6s' }} />
          <span className="relative h-2.5 w-2.5 rounded-full border-2 border-espresso bg-ivory shadow-paper transition-transform duration-300 group-hover:scale-125" />
        </span>
        <span
          className={cn(
            'border border-ivory/30 bg-espresso/75 px-3 py-2 text-ivory backdrop-blur-md transition-all duration-500 ease-out-expo',
            featured
              ? 'translate-x-0 opacity-95 group-hover:bg-espresso/90 group-hover:opacity-100'
              : 'translate-x-[-6px] opacity-0 group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100',
          )}
        >
          <span className="block whitespace-nowrap text-[12px] font-medium">{label}</span>
          <span className="block text-[11px] text-ivory/75 tabular">{formatPrice(price)}</span>
        </span>
      </Link>
    </motion.div>
  );
}

function ValueMarquee() {
  const items = [
    'FSC-certified timber',
    '15-year frame guarantee',
    'White-glove delivery',
    'Designed in Copenhagen',
    'Small-batch ceramics',
    'Natural materials only',
    'Interactive 3D rooms',
  ];
  const row = [...items, ...items];
  return (
    <div className="overflow-hidden border-y border-line bg-canvas">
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
  const { data: collections } = useQuery({
    queryKey: ['collections', 'featured'],
    queryFn: () => catalogApi.collections(true),
    staleTime: 60_000,
  });
  const list = (collections ?? []).slice(0, 6);
  return (
    <section className="container-x py-section">
      <Reveal>
        <SectionHeader
          eyebrow="Collections"
          title="Rooms with a point of view"
          description="Six edits, each composed by our studio as a complete room — so every piece already has somewhere to belong."
          action={
            <Button to="/shop" variant="outline" iconRight={<ArrowRight className="h-4 w-4" />}>
              View all pieces
            </Button>
          }
        />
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

export function CollectionTile({
  collection,
  index,
  ratio = '4/3',
}: {
  collection: Pick<Collection, 'name' | 'slug' | 'tagline' | 'imageUrl' | 'productCount'>;
  index?: number;
  ratio?: string;
}) {
  return (
    <Link
      to={`/shop?collection=${collection.slug}`}
      className="group relative block overflow-hidden bg-surface-2"
      style={{ aspectRatio: ratio }}
      data-cursor="view"
      data-cursor-label="Explore"
    >
      <ImageSmart
        src={mediaUrl(collection.imageUrl)}
        alt={collection.name}
        sizes="(max-width: 1024px) 50vw, 40vw"
        imgClassName="transition-transform duration-[1400ms] ease-out-expo group-hover:scale-[1.06]"
      />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-3/4 bg-gradient-to-t from-espresso/80 via-espresso/20 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 p-5 text-ivory lg:p-7">
        <div className="max-w-md">
          <div className="eyebrow text-ivory/75">{String((index ?? 0) + 1).padStart(2, '0')}</div>
          <h3 className="mt-2 font-display text-[26px] leading-none lg:text-[34px]">{collection.name}</h3>
          {collection.tagline && (
            <p className="mt-2 max-h-0 overflow-hidden text-[13px] text-ivory/85 opacity-0 transition-all duration-500 ease-out-expo group-hover:max-h-16 group-hover:opacity-100">
              {collection.tagline}
            </p>
          )}
          {collection.productCount !== undefined && (
            <p className="mt-2 text-[11px] uppercase tracking-[0.16em] text-ivory/75 tabular">
              {collection.productCount} pieces
            </p>
          )}
        </div>
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-ivory/40 text-ivory transition-all duration-500 ease-out-expo group-hover:border-ivory group-hover:bg-ivory group-hover:text-espresso">
          <ArrowUpRight className="h-4 w-4" strokeWidth={1.5} />
        </span>
      </div>
    </Link>
  );
}

// ---------------------------------------------------------------------------
// Trending products — interactive room filter tabs
// ---------------------------------------------------------------------------
const TRENDING_ROOMS: { key: '' | RoomKey; label: string }[] = [
  { key: '', label: 'All rooms' },
  { key: 'living', label: 'Living Room' },
  { key: 'bedroom', label: 'Bedroom' },
  { key: 'dining', label: 'Dining' },
  { key: 'office', label: 'Home Office' },
];

function TrendingSection() {
  const [activeRoom, setActiveRoom] = useState<'' | RoomKey>('');
  const { data, isLoading, isPlaceholderData } = useQuery({
    queryKey: ['products', 'trending', activeRoom || 'all'],
    queryFn: () => productsApi.list({ sort: 'popular', room: activeRoom || undefined, pageSize: 8 }),
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });
  const items = data?.items ?? [];
  const shopUrl = activeRoom ? `/shop?sort=popular&room=${activeRoom}` : '/shop?sort=popular';

  return (
    <section className="relative bg-surface py-section">
      <div className="container-x">
        <Reveal>
          <SectionHeader
            eyebrow="Trending"
            title="The pieces everyone is living with"
            description="Ranked by what our clients actually bring home — not by what we want to sell."
            action={
              <Button to={shopUrl} variant="ghost" iconRight={<ArrowRight className="h-4 w-4" />}>
                Shop trending
              </Button>
            }
          />
        </Reveal>

        {/* Hairline room filter tabs */}
        <div className="mt-10 flex gap-6 overflow-x-auto border-b border-line no-scrollbar">
          {TRENDING_ROOMS.map((r) => {
            const active = activeRoom === r.key;
            return (
              <button
                key={r.label}
                type="button"
                onClick={() => setActiveRoom(r.key)}
                className={cn(
                  'relative shrink-0 pb-3.5 text-[12px] font-semibold uppercase tracking-[0.16em] transition-colors',
                  active ? 'text-ink' : 'text-ink-muted hover:text-ink',
                )}
              >
                {r.label}
                <span
                  className={cn(
                    'absolute inset-x-0 bottom-[-1px] h-[2px] bg-accent transition-transform duration-500 ease-out-expo',
                    active ? 'scale-x-100' : 'scale-x-0',
                  )}
                />
              </button>
            );
          })}
        </div>

        <div
          className={cn(
            'mt-12 grid grid-cols-2 gap-x-4 gap-y-12 transition-opacity duration-300 md:grid-cols-3 lg:grid-cols-4 lg:gap-x-8 lg:gap-y-16',
            isPlaceholderData && 'opacity-60',
          )}
        >
          {isLoading
            ? Array.from({ length: 8 }).map((_, i) => <div key={i} className="skeleton aspect-[4/5]" />)
            : items.map((p, i) => (
                <div key={p.id} className={i % 2 === 1 ? 'lg:translate-y-10' : undefined}>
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
const SPACE_IMAGES: Record<string, string> = {
  'seren-living': '/uploads/seed/living-09.jpg',
  'nocturnal-lounge': '/uploads/seed/moody-01.jpg',
  'somnus-bedroom': '/uploads/seed/bedroom-01.jpg',
  'gallery-dining': '/uploads/seed/dining-01.jpg',
};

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
          <SectionHeader
            eyebrow="Curated spaces"
            title="Step inside a room. Shop everything in it."
            description="Every piece in our curated rooms is placed by a designer and available to buy. Tap a marker to see the piece, or walk through the whole room in 3D."
            action={
              <Button to="/rooms" variant="light" iconRight={<ArrowUpRight className="h-4 w-4" />}>
                Open Room Explorer
              </Button>
            }
            inverted
          />
        </Reveal>
        {featured && (
          <Reveal className="mt-14">
            <div
              className="group relative aspect-[16/9] overflow-hidden bg-surface-2 md:aspect-[21/9]"
              data-cursor="view"
              data-cursor-label="Enter room"
            >
              <ImageSmart
                src={SPACE_IMAGES[featured.slug]}
                alt={featured.name}
                sizes="100vw"
                className="absolute inset-0 h-full w-full"
                imgClassName="transition-transform duration-[1600ms] ease-out-expo group-hover:scale-[1.04]"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-espresso/70 via-transparent to-espresso/30" />
              <Link to={`/rooms/${featured.slug}`} className="absolute inset-0 z-[1]" aria-label={`Enter ${featured.name}`} />
              <div className="pointer-events-none absolute inset-x-0 top-0 z-[2] flex items-start justify-between p-6 lg:p-10">
                <div>
                  <div className="eyebrow text-ivory/80">Room 01 — {featured.name}</div>
                  <div className="mt-2 max-w-md font-display text-[22px] leading-tight lg:text-[32px]">
                    {featured.tagline}
                  </div>
                </div>
                <Badge tone="light" className="hidden tabular sm:inline-flex">
                  {featured.items.length} pieces · {formatPrice(featured.totalValue)}
                </Badge>
              </div>
              {pins.map((pin, i) => (
                <Link
                  key={pin.id}
                  to={`/rooms/${featured.slug}?item=${pin.id}`}
                  className={`absolute z-[2] ${pinPos[i % pinPos.length]} pointer-events-auto`}
                  aria-label={`${pin.label} — inspect in 3D`}
                >
                  <span className="relative flex h-5 w-5 items-center justify-center">
                    <span
                      className="absolute h-5 w-5 animate-ping rounded-full bg-ivory/40"
                      style={{ animationDuration: `${2.4 + i * 0.3}s` }}
                    />
                    <span className="relative h-3 w-3 rounded-full border-2 border-espresso bg-ivory shadow-paper" />
                  </span>
                  <span className="absolute left-6 top-1/2 -translate-y-1/2 whitespace-nowrap border border-ivory/25 bg-espresso/80 px-3 py-1.5 text-ivory opacity-0 backdrop-blur-md transition-opacity duration-300 group-hover:opacity-100">
                    <span className="block text-[12px] font-medium">{pin.label}</span>
                    <span className="block text-[10px] uppercase tracking-[0.14em] text-ivory/70">Inspect in 3D</span>
                  </span>
                </Link>
              ))}
            </div>
          </Reveal>
        )}
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {others.map((r, i) => (
            <Reveal key={r.id} delay={i * 0.08}>
              <Link
                to={`/rooms/${r.slug}`}
                className="group relative block aspect-[4/5] overflow-hidden bg-surface-2"
                data-cursor="view"
                data-cursor-label="Enter room"
              >
                <ImageSmart
                  src={SPACE_IMAGES[r.slug] ?? '/uploads/seed/living-04.jpg'}
                  alt={r.name}
                  sizes="(max-width: 768px) 100vw, 33vw"
                  imgClassName="transition-transform duration-[1400ms] ease-out-expo group-hover:scale-105"
                />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-espresso/85 to-transparent" />
                <div className="absolute right-4 top-4">
                  <Badge tone="light" className="tabular">
                    {formatPrice(r.totalValue)}
                  </Badge>
                </div>
                <div className="absolute inset-x-0 bottom-0 p-5">
                  <div className="eyebrow text-ivory/75">Room 0{i + 2}</div>
                  <div className="mt-1.5 font-display text-[24px] leading-tight text-ivory">{r.name}</div>
                  <div className="mt-1 flex items-center justify-between text-[12px] text-ivory/75 tabular">
                    <span>{r.items.length} pieces</span>
                    <span className="inline-flex items-center gap-1 uppercase tracking-[0.14em]">
                      Enter 3D <ArrowUpRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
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
// Design Intelligence — Live interactive room briefs
// ---------------------------------------------------------------------------
interface RoomBrief {
  key: string;
  label: string;
  prompt: string;
  style?: StyleKey;
  room: RoomKey;
}

const ROOM_BRIEFS: RoomBrief[] = [
  {
    key: 'japandi-living',
    label: 'Japandi Living · Calm & Warm',
    prompt: 'A quiet conversation area in pale oak, bouclé and soft ambient light.',
    style: 'japandi',
    room: 'living',
  },
  {
    key: 'serene-bedroom',
    label: 'Serene Bedroom · Ash & Linen',
    prompt: 'Restful morning textures paired with tactile natural fibres.',
    room: 'bedroom',
  },
  {
    key: 'solid-oak-dining',
    label: 'Sculpted Dining · Solid Oak',
    prompt: 'An honest dining composition designed to hold long evenings.',
    room: 'dining',
  },
];

function IntelligenceSection() {
  const { data: config } = useQuery({ queryKey: ['config'], queryFn: configApi.get, staleTime: 60_000 });
  const setAssistantOpen = useUiStore((s) => s.setAssistantOpen);
  const [briefIdx, setBriefIdx] = useState(0);
  const brief = ROOM_BRIEFS[briefIdx]!;

  const { data, isFetching } = useQuery({
    queryKey: ['products', 'brief', brief.style ?? 'all', brief.room],
    queryFn: () => productsApi.list({ style: brief.style, room: brief.room, pageSize: 3, sort: 'featured' }),
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });

  const pieces = data?.items ?? [];
  const total = pieces.reduce((sum, p) => sum + p.price, 0);

  return (
    <section className="container-x py-section">
      <div className="grid items-center gap-12 lg:grid-cols-12">
        {/* Live Brief Composer Preview */}
        <Reveal className="lg:col-span-6">
          <div className="border border-line bg-surface p-6 shadow-paper sm:p-8">
            <div className="flex items-center justify-between gap-4 border-b border-line pb-4">
              <Badge tone="accent" className="gap-1.5">
                <Sparkles className="h-3 w-3" /> AURA Intelligence
              </Badge>
              <span className="eyebrow text-ink-muted">Live studio pairing</span>
            </div>

            <div className="mt-5 flex flex-wrap gap-2">
              {ROOM_BRIEFS.map((b, i) => (
                <button
                  key={b.key}
                  type="button"
                  onClick={() => setBriefIdx(i)}
                  className={cn(
                    'border px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] transition-colors',
                    i === briefIdx
                      ? 'border-ink bg-ink text-canvas'
                      : 'border-line text-ink-muted hover:border-ink hover:text-ink',
                  )}
                >
                  {b.label}
                </button>
              ))}
            </div>

            <p className="mt-5 font-display text-[22px] italic leading-snug text-ink">
              &ldquo;{brief.prompt}&rdquo;
            </p>

            <div
              className={cn(
                'mt-6 grid grid-cols-3 gap-3 transition-opacity duration-300',
                isFetching && 'opacity-70',
              )}
            >
              {pieces.length > 0
                ? pieces.map((p) => (
                    <Link key={p.id} to={`/product/${p.slug}`} className="group block">
                      <div className="aspect-[4/5] overflow-hidden bg-surface-2">
                        <ImageSmart
                          src={p.image}
                          alt={p.name}
                          sizes="(max-width: 1024px) 30vw, 15vw"
                          imgClassName="transition-transform duration-700 ease-out-expo group-hover:scale-105"
                        />
                      </div>
                      <div className="mt-2 truncate font-display text-[16px] leading-tight text-ink group-hover:text-accent">
                        {p.name}
                      </div>
                      <div className="text-[11px] text-ink-muted tabular">{formatPrice(p.price)}</div>
                    </Link>
                  ))
                : Array.from({ length: 3 }).map((_, i) => <div key={i} className="skeleton aspect-[4/5]" />)}
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
              <div>
                <div className="eyebrow text-ink-muted">Coordinated set</div>
                <div className="mt-1 font-display text-[22px] leading-none text-ink tabular">
                  {total > 0 ? formatPrice(total) : '—'}
                </div>
              </div>
              <Link
                to={brief.style ? `/shop?style=${brief.style}&room=${brief.room}` : `/shop?room=${brief.room}`}
                className="link-underline inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-ink"
              >
                Explore this pairing <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </Reveal>

        <Reveal delay={0.1} className="lg:col-span-6 lg:pl-8">
          <Eyebrow>AURA Design Intelligence</Eyebrow>
          <h2 className="mt-4 text-display-md text-balance text-ink">
            An interior designer, available whenever inspiration strikes.
          </h2>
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
// Craft + Interactive Materials Tactile Bar
// ---------------------------------------------------------------------------
const FEATURED_MATERIALS: { key: MaterialKey; swatchClass: string }[] = [
  { key: 'boucle', swatchClass: 'bg-ivory' },
  { key: 'oak', swatchClass: 'bg-sand' },
  { key: 'walnut', swatchClass: 'bg-espresso' },
  { key: 'marble', swatchClass: 'bg-beige' },
  { key: 'brass', swatchClass: 'bg-accent' },
];

function CraftSection() {
  const [matKey, setMatKey] = useState<MaterialKey>('boucle');
  const activeMaterial = MATERIALS.find((m) => m.key === matKey) ?? MATERIALS[0]!;

  return (
    <section className="bg-surface py-section">
      <div className="container-x">
        <Reveal className="max-w-3xl">
          <Eyebrow>Our promise</Eyebrow>
          <h2 className="mt-4 text-display-lg text-balance text-ink">Made slowly, to be kept.</h2>
          <p className="mt-6 text-[15px] leading-relaxed text-ink-muted md:text-[17px]">
            Every AURA piece begins with solid timber, natural fibre and a maker's name. We visit every workshop, pay for craftsmanship rather than volume and guarantee every frame for fifteen years.
          </p>
        </Reveal>

        <div className="mt-16 grid gap-10 lg:grid-cols-12">
          <div className="flex flex-col justify-between gap-10 lg:col-span-5">
            <div className="grid grid-cols-2 gap-8 lg:grid-cols-1 lg:gap-6">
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

            {/* Interactive Material Selector */}
            <Reveal delay={0.15} className="border-t border-line pt-6">
              <div className="eyebrow text-ink-muted">Explore materials</div>
              <div className="mt-4 flex flex-wrap gap-2">
                {FEATURED_MATERIALS.map(({ key, swatchClass }) => {
                  const mat = MATERIALS.find((m) => m.key === key)!;
                  const active = key === matKey;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setMatKey(key)}
                      className={cn(
                        'inline-flex items-center gap-2 border px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] transition-colors',
                        active
                          ? 'border-ink bg-ink text-canvas'
                          : 'border-line text-ink-muted hover:border-ink hover:text-ink',
                      )}
                    >
                      <span className={cn('h-3 w-3 rounded-full border border-line-strong', swatchClass)} />
                      {mat.label}
                    </button>
                  );
                })}
              </div>
              <p className="mt-4 text-[14px] leading-relaxed text-ink-soft">{activeMaterial.description}</p>
              <Link
                to={`/shop?material=${activeMaterial.key}`}
                className="link-underline mt-4 inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-accent"
              >
                Shop pieces in {activeMaterial.label} <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Reveal>
          </div>

          <div className="grid grid-cols-12 gap-4 lg:col-span-7 lg:gap-6">
            {[
              ['/uploads/seed/sideboard-02.jpg', 'Dovetailed joinery', 'col-span-12 aspect-[16/9]', 0],
              ['/uploads/seed/shelf-01.jpg', 'Hand-finished oak', 'col-span-6 aspect-[4/5]', 0.1],
              ['/uploads/seed/vase-02.jpg', 'Small-batch ceramics', 'col-span-6 aspect-[4/5]', 0.2],
            ].map(([src, cap, cls, delay]) => (
              <Reveal key={src as string} delay={delay as number} className={cls as string}>
                <figure
                  className="relative h-full overflow-hidden bg-surface-2"
                  style={{ aspectRatio: (cls as string).includes('16/9') ? '16/9' : '4/5' }}
                >
                  <ImageSmart src={src as string} alt={cap as string} sizes="(max-width: 1024px) 100vw, 50vw" />
                  <figcaption className="absolute bottom-3 left-3 bg-canvas/85 px-3 py-1.5 text-[11px] uppercase tracking-[0.16em] text-ink backdrop-blur-sm">
                    {cap as string}
                  </figcaption>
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
// Planner promo — Interactive 4-template live blueprint switcher
// ---------------------------------------------------------------------------
function PlannerPromo() {
  const [tplIdx, setTplIdx] = useState(0);
  const template = PLANNER_TEMPLATES[tplIdx] ?? PLANNER_TEMPLATES[0]!;

  return (
    <section className="container-x py-section">
      <div className="grid items-center gap-12 lg:grid-cols-12">
        <Reveal className="lg:col-span-5">
          <Eyebrow>Room Planner</Eyebrow>
          <h2 className="mt-4 text-display-md text-balance text-ink">
            Plan the room before you buy a single thing.
          </h2>
          <p className="mt-5 max-w-lg text-[15px] leading-relaxed text-ink-muted md:text-[16px]">
            Start from a designer template or an empty floor. Move, rotate and resize pieces to exact scale, try wall and floor palettes, then step into 3D.
          </p>

          <div className="mt-7 divide-y divide-line border-y border-line">
            {PLANNER_TEMPLATES.map((t, i) => {
              const active = i === tplIdx;
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setTplIdx(i)}
                  className={cn(
                    'flex w-full items-center justify-between gap-4 py-3.5 text-left transition-colors',
                    active ? 'text-ink' : 'text-ink-muted hover:text-ink',
                  )}
                >
                  <div>
                    <div className="flex items-center gap-2.5 text-[14px] font-semibold">
                      <span
                        className={cn(
                          'h-1.5 w-1.5 rounded-full transition-colors',
                          active ? 'bg-accent' : 'bg-line-strong',
                        )}
                      />
                      {t.name}
                    </div>
                    {active && <p className="mt-1 pl-4 text-[12px] text-ink-muted">{t.description}</p>}
                  </div>
                  <span className="shrink-0 text-[11px] uppercase tracking-[0.14em] tabular">
                    {t.room.width.toFixed(1)}×{t.room.depth.toFixed(1)}m
                  </span>
                </button>
              );
            })}
          </div>

          <div className="mt-8 flex flex-wrap gap-3">
            <Button size="lg" to={`/planner?template=${template.key}`} iconRight={<ArrowRight className="h-4 w-4" />}>
              Open {template.name.split(' ')[0]} Template
            </Button>
            <Button size="lg" variant="ghost" to="/rooms">
              Explore 3D rooms
            </Button>
          </div>
        </Reveal>

        <Reveal delay={0.1} className="lg:col-span-7">
          <FloorPlanIllustration template={template} />
        </Reveal>
      </div>
    </section>
  );
}

function FloorPlanIllustration({ template }: { template: RoomTemplate }) {
  const { room, items } = template;
  const vbW = 560;
  const vbH = 400;
  const pad = 42;
  const scale = Math.min((vbW - pad * 2) / room.width, (vbH - pad * 2) / room.depth);
  const rw = room.width * scale;
  const rd = room.depth * scale;
  const ox = (vbW - rw) / 2;
  const oy = (vbH - rd) / 2;

  return (
    <div className="relative overflow-hidden border border-line bg-surface p-6 sm:p-8" data-cursor="drag" data-cursor-label="Open">
      <AnimatePresence mode="wait">
        <motion.svg
          key={template.key}
          initial={{ opacity: 0, scale: 0.985 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.99 }}
          transition={{ duration: 0.35, ease }}
          viewBox={`0 0 ${vbW} ${vbH}`}
          className="w-full"
          role="img"
          aria-label={`Architectural floor plan of ${template.name}`}
        >
          <defs>
            <pattern id={`grid-${template.key}`} width={scale / 2} height={scale / 2} patternUnits="userSpaceOnUse">
              <path d={`M ${scale / 2} 0 L 0 0 0 ${scale / 2}`} fill="none" stroke="var(--line)" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width={vbW} height={vbH} fill={`url(#grid-${template.key})`} />
          <rect x={ox} y={oy} width={rw} height={rd} fill={room.floorColor} stroke="var(--ink)" strokeWidth={2.5} />
          <rect x={ox + 5} y={oy + 5} width={rw - 10} height={rd - 10} fill="none" stroke="var(--ink)" strokeOpacity={0.14} strokeDasharray="4 4" />
          {/* Dimension labels */}
          <text
            x={ox + rw / 2}
            y={oy - 12}
            textAnchor="middle"
            className="fill-ink-muted"
            fontSize={10}
            fontFamily="Manrope, sans-serif"
            letterSpacing={2}
          >
            {room.width.toFixed(1)} M
          </text>
          <text
            x={ox - 12}
            y={oy + rd / 2}
            textAnchor="middle"
            className="fill-ink-muted"
            fontSize={10}
            fontFamily="Manrope, sans-serif"
            letterSpacing={2}
            transform={`rotate(-90 ${ox - 12} ${oy + rd / 2})`}
          >
            {room.depth.toFixed(1)} M
          </text>
          {/* Door & window markers */}
          <rect x={ox + 0.3 * scale} y={oy - 4} width={1.0 * scale} height={8} fill="var(--surface)" stroke="var(--ink)" strokeWidth={1.5} />
          <rect x={ox + Math.max(1.5, room.width - 2.1) * scale} y={oy - 4} width={1.6 * scale} height={8} fill="var(--surface-2)" stroke="var(--ink)" strokeWidth={1.5} />
          {items.map((item, idx) => {
            const w = item.width * scale;
            const d = item.depth * scale;
            const fill =
              item.modelKey === 'rug'
                ? item.zones.body?.hex ?? 'var(--color-beige)'
                : item.modelKey === 'plant'
                  ? 'var(--color-success)'
                  : item.zones.upholstery?.hex ?? item.zones.top?.hex ?? item.zones.body?.hex ?? 'var(--color-sand)';
            const isRound = item.modelKey === 'plant' || item.modelKey === 'pendant' || item.modelKey === 'vase';
            const rx = ['sofa', 'armchair', 'bed', 'bench'].includes(item.modelKey) ? 6 : 2;
            return (
              <g key={`${template.key}-${idx}`} transform={`translate(${ox + item.x * scale} ${oy + item.y * scale}) rotate(${item.rotation})`}>
                {isRound ? (
                  <circle r={Math.max(w, d) / 2} fill={fill} opacity={0.9} stroke="var(--ink)" strokeOpacity={0.5} strokeWidth={1} />
                ) : (
                  <rect
                    x={-w / 2}
                    y={-d / 2}
                    width={w}
                    height={d}
                    rx={rx}
                    fill={fill}
                    opacity={item.modelKey === 'rug' ? 0.85 : 0.96}
                    stroke="var(--ink)"
                    strokeOpacity={item.modelKey === 'rug' ? 0.35 : 0.6}
                    strokeDasharray={item.modelKey === 'rug' ? '6 4' : undefined}
                    strokeWidth={1.2}
                  />
                )}
                {item.modelKey !== 'rug' && w > 34 && (
                  <text
                    y={2}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fontSize={9}
                    fontFamily="Manrope, sans-serif"
                    fontWeight={600}
                    fill="var(--color-espresso)"
                    opacity={0.78}
                    transform={`rotate(${-item.rotation})`}
                  >
                    {(MODEL_FOOTPRINT[item.modelKey]?.label ?? item.name).slice(0, 12)}
                  </text>
                )}
              </g>
            );
          })}
        </motion.svg>
      </AnimatePresence>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4 text-[11px] uppercase tracking-[0.16em] text-ink-muted">
        <span className="tabular">
          {template.name} · {room.width.toFixed(1)} × {room.depth.toFixed(1)} m · {items.length} pieces
        </span>
        <span className="flex items-center gap-2">
          <Ruler className="h-3.5 w-3.5 text-accent" /> True to scale
        </span>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Editorial Voices — Verified owner & design press pull-quotes
// ---------------------------------------------------------------------------
const EDITORIAL_VOICES = [
  {
    rating: 5,
    quote: 'The low back keeps the sightline across our apartment completely open. It reads as quiet architecture rather than furniture.',
    author: 'Maya Thornton',
    city: 'Portland, OR',
    productName: 'Seren Sofa',
    to: '/product/seren-sofa',
  },
  {
    rating: 5,
    quote: 'Nothing about it is loud, and that is exactly the point. Pale ash, soft linen and clean joinery — our bedroom finally feels calm.',
    author: 'Noah Lindqvist',
    city: 'Boston, MA',
    productName: 'Somnus Bed',
    to: '/product/somnus-bed',
  },
  {
    rating: 5,
    quote: 'The honed marble does not shout or glare. Stepping into the 3D showroom let us confirm the proportions before placing an order.',
    author: 'Sofia Marchetti',
    city: 'Brooklyn, NY',
    productName: 'Halcyon Coffee Table',
    to: '/product/halcyon-coffee-table',
  },
];

function EditorialVoicesSection() {
  return (
    <section className="border-t border-line bg-surface py-section">
      <div className="container-x">
        <Reveal>
          <SectionHeader
            eyebrow="Voices"
            title="Lived in, loved for years"
            description="Notes from architects, homeowners and collectors living with AURA pieces across the world."
          />
        </Reveal>
        <div className="mt-14 grid gap-10 md:grid-cols-3 lg:gap-12">
          {EDITORIAL_VOICES.map((v, i) => (
            <Reveal key={v.author} delay={i * 0.08} className="flex flex-col justify-between border-t border-line-strong pt-6">
              <div>
                <RatingStars value={v.rating} size={13} />
                <blockquote className="mt-5 font-display text-[23px] leading-[1.3] text-ink">
                  &ldquo;{v.quote}&rdquo;
                </blockquote>
              </div>
              <div className="mt-8 flex items-end justify-between gap-4 border-t border-line pt-4">
                <div>
                  <div className="text-[13px] font-semibold text-ink">{v.author}</div>
                  <div className="text-[11px] uppercase tracking-[0.14em] text-ink-muted">{v.city}</div>
                </div>
                <Link
                  to={v.to}
                  className="link-underline text-[11px] font-semibold uppercase tracking-[0.14em] text-accent"
                >
                  {v.productName}
                </Link>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
