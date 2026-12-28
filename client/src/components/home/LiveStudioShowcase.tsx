import { Suspense, lazy, useMemo, useRef, useState } from 'react';
import { useInView } from 'framer-motion';
import { ArrowRight, Box, Ruler, Sparkles } from 'lucide-react';
import type { MaterialKey, ModelKey, ZoneKey } from '@shared/types';
import type { ZoneMap } from '@/components/three/materials';
import { Badge, Button, Eyebrow, ImageSmart, Reveal, Spinner, Swatch } from '@/components/ui';
import { cn, formatPrice } from '@/lib/utils';

const LazyProduct3DViewer = lazy(() =>
  import('@/components/three/Product3DViewer').then((m) => ({ default: m.Product3DViewer })),
);

interface SwatchOption {
  label: string;
  hex: string;
  material: MaterialKey;
}

interface StudioPiece {
  slug: string;
  name: string;
  modelKey: ModelKey;
  price: number;
  image: string;
  tagline: string;
  primaryZone: ZoneKey;
  primaryLabel: string;
  primarySwatches: SwatchOption[];
  frameLabel: string;
  frameSwatches: SwatchOption[];
}

const STUDIO_PIECES: StudioPiece[] = [
  {
    slug: 'seren-sofa',
    name: 'Seren Sofa',
    modelKey: 'sofa',
    price: 289000,
    image: '/uploads/seed/sofa-01.jpg',
    tagline: 'Low-slung silhouette in cloud-soft upholstery, proportioned for calm living.',
    primaryZone: 'upholstery',
    primaryLabel: 'Upholstery',
    primarySwatches: [
      { label: 'Ivory Bouclé', hex: '#EFE8DC', material: 'boucle' },
      { label: 'Warm Clay Velvet', hex: '#B98B70', material: 'velvet' },
      { label: 'Sage Linen', hex: '#B9BBA6', material: 'linen' },
      { label: 'Espresso Leather', hex: '#302820', material: 'leather' },
    ],
    frameLabel: 'Legs & frame',
    frameSwatches: [
      { label: 'Walnut', hex: '#5B4332', material: 'walnut' },
      { label: 'Oak', hex: '#C8A97E', material: 'oak' },
      { label: 'Black Steel', hex: '#2A2A2A', material: 'blackMetal' },
      { label: 'Brushed Brass', hex: '#B08D57', material: 'brass' },
    ],
  },
  {
    slug: 'cloud-armchair',
    name: 'Cloud Armchair',
    modelKey: 'armchair',
    price: 145000,
    image: '/uploads/seed/armchair-01.jpg',
    tagline: 'Sculptural swivel lounge with a curved embrace and brushed brass base.',
    primaryZone: 'upholstery',
    primaryLabel: 'Upholstery',
    primarySwatches: [
      { label: 'Ivory Bouclé', hex: '#EFE8DC', material: 'boucle' },
      { label: 'Oatmeal Linen', hex: '#C9BBA8', material: 'linen' },
      { label: 'Bronze Velvet', hex: '#A58B68', material: 'velvet' },
      { label: 'Charcoal Wool', hex: '#252525', material: 'wool' },
    ],
    frameLabel: 'Base',
    frameSwatches: [
      { label: 'Brushed Brass', hex: '#B08D57', material: 'brass' },
      { label: 'Black Steel', hex: '#2A2A2A', material: 'blackMetal' },
      { label: 'Walnut', hex: '#5B4332', material: 'walnut' },
      { label: 'Oak', hex: '#C8A97E', material: 'oak' },
    ],
  },
  {
    slug: 'halcyon-coffee-table',
    name: 'Halcyon Coffee Table',
    modelKey: 'coffeeTable',
    price: 98000,
    image: '/uploads/seed/coffee-table-01.jpg',
    tagline: 'Honed stone top balanced on softly tapered solid timber legs.',
    primaryZone: 'top',
    primaryLabel: 'Surface',
    primarySwatches: [
      { label: 'Honed Marble', hex: '#E9E4DC', material: 'marble' },
      { label: 'Warm Travertine', hex: '#D7C8B2', material: 'marble' },
      { label: 'Smoked Oak', hex: '#8E7659', material: 'oak' },
      { label: 'Espresso Walnut', hex: '#5B4332', material: 'walnut' },
    ],
    frameLabel: 'Legs',
    frameSwatches: [
      { label: 'Walnut', hex: '#5B4332', material: 'walnut' },
      { label: 'Oak', hex: '#C8A97E', material: 'oak' },
      { label: 'Black Steel', hex: '#2A2A2A', material: 'blackMetal' },
      { label: 'Brushed Brass', hex: '#B08D57', material: 'brass' },
    ],
  },
];

export function LiveStudioShowcase() {
  const sectionRef = useRef<HTMLElement>(null);
  const nearViewport = useInView(sectionRef, { once: true, margin: '250px' });
  const [pieceIdx, setPieceIdx] = useState(0);
  const [primaryIdx, setPrimaryIdx] = useState(0);
  const [frameIdx, setFrameIdx] = useState(0);

  const piece = STUDIO_PIECES[pieceIdx]!;
  const activePrimary = piece.primarySwatches[primaryIdx] ?? piece.primarySwatches[0]!;
  const activeFrame = piece.frameSwatches[frameIdx] ?? piece.frameSwatches[0]!;

  const zones = useMemo<ZoneMap>(
    () => ({
      [piece.primaryZone]: { hex: activePrimary.hex, material: activePrimary.material },
      legs: { hex: activeFrame.hex, material: activeFrame.material },
    }),
    [piece.primaryZone, activePrimary, activeFrame],
  );

  const selectPiece = (idx: number) => {
    setPieceIdx(idx);
    setPrimaryIdx(0);
    setFrameIdx(0);
  };

  return (
    <section ref={sectionRef} className="border-b border-line bg-surface py-section">
      <div className="container-x">
        <div className="grid items-stretch gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Interactive 3D Canvas */}
          <Reveal className="lg:col-span-7">
            <div
              className="relative aspect-[4/3] overflow-hidden border border-line bg-surface-2 lg:aspect-[5/4]"
              data-cursor="rotate"
              data-cursor-label="360°"
            >
              {nearViewport ? (
                <Suspense
                  fallback={
                    <div className="relative h-full w-full">
                      <ImageSmart src={piece.image} alt={piece.name} sizes="(max-width: 1024px) 100vw, 58vw" />
                      <div className="absolute inset-0 flex items-center justify-center bg-canvas/50 backdrop-blur-sm">
                        <Spinner />
                      </div>
                    </div>
                  }
                >
                  <LazyProduct3DViewer
                    key={piece.slug}
                    modelKey={piece.modelKey}
                    zones={zones}
                    className="h-full w-full"
                  />
                </Suspense>
              ) : (
                <ImageSmart src={piece.image} alt={piece.name} sizes="(max-width: 1024px) 100vw, 58vw" />
              )}
              <div className="pointer-events-none absolute left-4 top-4 z-10">
                <Badge tone="light" className="gap-1.5 shadow-paper">
                  <Box className="h-3 w-3" strokeWidth={1.5} /> Interactive 3D Studio · Live Materials
                </Badge>
              </div>
            </div>
          </Reveal>

          {/* Controls & Story */}
          <Reveal delay={0.08} className="flex flex-col justify-between lg:col-span-5 lg:py-2">
            <div>
              <Eyebrow className="inline-flex items-center gap-2">
                <Sparkles className="h-3.5 w-3.5" strokeWidth={1.5} /> Touch the craft
              </Eyebrow>
              <h2 className="mt-4 text-display-md text-balance text-ink">
                Turn it. Recolour it. Make it yours.
              </h2>
              <p className="mt-4 max-w-md text-[15px] leading-relaxed text-ink-muted">
                Every signature piece comes alive in 3D right here. Swap fabrics, stones and timber finishes and watch the light respond in real time.
              </p>

              {/* Piece switcher tabs */}
              <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2 border-b border-line">
                {STUDIO_PIECES.map((p, i) => (
                  <button
                    key={p.slug}
                    type="button"
                    onClick={() => selectPiece(i)}
                    className={cn(
                      'relative pb-3 text-[12px] font-semibold uppercase tracking-[0.16em] transition-colors',
                      i === pieceIdx ? 'text-ink' : 'text-ink-muted hover:text-ink',
                    )}
                  >
                    {p.name}
                    <span
                      className={cn(
                        'absolute inset-x-0 bottom-[-1px] h-[2px] bg-accent transition-transform duration-500 ease-out-expo',
                        i === pieceIdx ? 'scale-x-100' : 'scale-x-0',
                      )}
                    />
                  </button>
                ))}
              </div>

              {/* Active piece metadata */}
              <div className="mt-6 flex items-baseline justify-between gap-4">
                <h3 className="font-display text-[28px] leading-none text-ink">{piece.name}</h3>
                <span className="font-display text-[24px] leading-none text-ink tabular">
                  {formatPrice(piece.price)}
                </span>
              </div>
              <p className="mt-2 text-[14px] leading-relaxed text-ink-muted">{piece.tagline}</p>

              {/* Primary zone swatches */}
              <div className="mt-7 border-t border-line pt-5">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <span className="eyebrow text-ink-muted">{piece.primaryLabel}</span>
                  <span className="text-[12px] font-medium text-ink">{activePrimary.label}</span>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  {piece.primarySwatches.map((s, i) => (
                    <Swatch
                      key={s.label}
                      hex={s.hex}
                      label={s.label}
                      size={32}
                      selected={i === primaryIdx}
                      onClick={() => setPrimaryIdx(i)}
                    />
                  ))}
                </div>
              </div>

              {/* Frame zone swatches */}
              <div className="mt-5 border-t border-line pt-5">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <span className="eyebrow text-ink-muted">{piece.frameLabel}</span>
                  <span className="text-[12px] font-medium text-ink">{activeFrame.label}</span>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  {piece.frameSwatches.map((s, i) => (
                    <Swatch
                      key={s.label}
                      hex={s.hex}
                      label={s.label}
                      size={28}
                      selected={i === frameIdx}
                      onClick={() => setFrameIdx(i)}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-3 pt-4">
              <Button to={`/product/${piece.slug}`} size="lg" iconRight={<ArrowRight className="h-4 w-4" />}>
                Customise & Buy
              </Button>
              <Button to={`/planner?product=${piece.slug}`} size="lg" variant="outline" icon={<Ruler className="h-4 w-4" strokeWidth={1.5} />}>
                Place in Planner
              </Button>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
