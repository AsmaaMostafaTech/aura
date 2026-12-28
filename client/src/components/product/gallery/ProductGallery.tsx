import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type TouchEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { ProductImage } from '@shared/types';
import { ImageSmart } from '@/components/ui';
import { useIsDesktop } from '@/hooks';
import { cn, mediaUrl } from '@/lib/utils';

const ZOOM = 2.2;
const LENS = 184;
const ease = [0.16, 1, 0.3, 1] as const;

interface ProductGalleryProps {
  images: ProductImage[];
  name: string;
  className?: string;
}

interface LensState {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Product photography: 4:5 main image with a hover zoom lens (desktop), thumbnail strip,
 * prev/next arrows, ← → keyboard support, touch swipe and an "n / total" counter.
 */
export function ProductGallery({ images, name, className }: ProductGalleryProps) {
  const list = images;
  const [active, setActive] = useState(0);
  const [lens, setLens] = useState<LensState | null>(null);
  const [hover, setHover] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const touchX = useRef<number | null>(null);
  const canZoom = useIsDesktop();

  const index = list.length ? Math.min(active, list.length - 1) : 0;
  const current = list[index];
  const many = list.length > 1;

  const go = useCallback(
    (delta: number) => {
      if (!list.length) return;
      setActive((i) => (i + delta + list.length) % list.length);
    },
    [list.length],
  );

  // Arrow keys while the gallery is hovered (the container itself also handles them when focused).
  useEffect(() => {
    if (!hover) return;
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        go(-1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        go(1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [hover, go]);

  const onMove = (e: MouseEvent<HTMLDivElement>) => {
    if (!canZoom || !current) return;
    const rect = boxRef.current?.getBoundingClientRect();
    if (!rect) return;
    setLens({ x: e.clientX - rect.left, y: e.clientY - rect.top, w: rect.width, h: rect.height });
  };

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      go(-1);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      go(1);
    }
  };

  const onTouchStart = (e: TouchEvent<HTMLDivElement>) => {
    touchX.current = e.touches[0]?.clientX ?? null;
  };
  const onTouchEnd = (e: TouchEvent<HTMLDivElement>) => {
    const start = touchX.current;
    touchX.current = null;
    if (start === null) return;
    const dx = (e.changedTouches[0]?.clientX ?? start) - start;
    if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1);
  };

  const arrow = 'absolute top-1/2 z-[4] flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-line-strong bg-canvas/85 text-ink backdrop-blur-sm transition-colors hover:bg-canvas';

  return (
    <div className={className}>
      <div
        ref={boxRef}
        role="group"
        aria-roledescription="carousel"
        aria-label={`${name} photography`}
        tabIndex={0}
        className="relative aspect-[4/5] overflow-hidden bg-surface-2 outline-none"
        onMouseEnter={() => setHover(true)}
        onMouseLeave={() => {
          setHover(false);
          setLens(null);
        }}
        onMouseMove={onMove}
        onKeyDown={onKey}
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
      >
        {!current ? (
          <div className="flex h-full w-full flex-col items-center justify-center gap-3 text-ink-faint">
            <span className="eyebrow">Photography coming soon</span>
            <span className="text-[13px]">See this piece in the 3D studio meanwhile.</span>
          </div>
        ) : (
          <AnimatePresence initial={false}>
            <motion.div key={current.id} initial={{ opacity: 0, scale: 1.03 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.7, ease }} className="absolute inset-0">
              <ImageSmart src={mediaUrl(current.url)} alt={current.alt || name} sizes="(max-width: 1024px) 100vw, 58vw" priority={index === 0} className="h-full w-full" />
            </motion.div>
          </AnimatePresence>
        )}

        {lens && current && (
          <div
            aria-hidden
            className="pointer-events-none absolute z-[3] rounded-full border border-ivory/70 shadow-float"
            style={{
              width: LENS,
              height: LENS,
              left: lens.x - LENS / 2,
              top: lens.y - LENS / 2,
              backgroundImage: `url("${mediaUrl(current.url)}")`,
              backgroundSize: `${lens.w * ZOOM}px ${lens.h * ZOOM}px`,
              backgroundPosition: `${-(lens.x * ZOOM - LENS / 2)}px ${-(lens.y * ZOOM - LENS / 2)}px`,
              backgroundRepeat: 'no-repeat',
              backgroundColor: 'var(--surface-2)',
            }}
          />
        )}

        {many && (
          <>
            <button type="button" onClick={() => go(-1)} aria-label="Previous image" className={cn(arrow, 'left-3')}>
              <ChevronLeft className="h-5 w-5" strokeWidth={1.5} />
            </button>
            <button type="button" onClick={() => go(1)} aria-label="Next image" className={cn(arrow, 'right-3')}>
              <ChevronRight className="h-5 w-5" strokeWidth={1.5} />
            </button>
          </>
        )}

        {list.length > 0 && (
          <span className="absolute bottom-3 right-3 z-[4] bg-canvas/85 px-2.5 py-1 text-[11px] text-ink tabular backdrop-blur-sm">
            {index + 1} / {list.length}
          </span>
        )}
      </div>

      {many && (
        <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto" aria-label="Image thumbnails">
          {list.map((img, i) => (
            <button
              key={img.id}
              type="button"
              onClick={() => setActive(i)}
              aria-label={`Show image ${i + 1}`}
              aria-current={i === index}
              className={cn('relative h-20 w-16 shrink-0 overflow-hidden border transition-all duration-300', i === index ? 'border-ink opacity-100' : 'border-transparent opacity-55 hover:opacity-100')}
            >
              <img src={mediaUrl(img.url)} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
