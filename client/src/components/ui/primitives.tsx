import { useEffect, useRef, useState, type ReactNode, type ButtonHTMLAttributes } from 'react';
import { motion, useInView, AnimatePresence, type Variants } from 'framer-motion';
import { AlertTriangle, Inbox, Loader2, Minus, Plus } from 'lucide-react';
import { cn, formatPrice } from '@/lib/utils';
import { useLockBodyScroll } from '@/hooks';

// ---------------------------------------------------------------------------
// Typography helpers
// ---------------------------------------------------------------------------
export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cn('eyebrow text-accent', className)}>{children}</span>;
}

export function Price({ cents, compareAt, className, size = 'md' }: { cents: number; compareAt?: number | null; className?: string; size?: 'sm' | 'md' | 'lg' }) {
  const sizes = { sm: 'text-[14px]', md: 'text-[16px]', lg: 'text-[22px]' };
  return (
    <span className={cn('inline-flex flex-wrap items-baseline gap-2 tabular', className)}>
      <span className={cn('font-semibold text-ink', sizes[size])}>{formatPrice(cents)}</span>
      {compareAt && compareAt > cents && <span className="text-[13px] text-ink-faint line-through">{formatPrice(compareAt)}</span>}
    </span>
  );
}

export function Badge({ children, tone = 'neutral', className }: { children: ReactNode; tone?: 'neutral' | 'accent' | 'success' | 'danger' | 'warning' | 'dark' | 'light'; className?: string }) {
  const tones = {
    neutral: 'border-line text-ink-muted',
    accent: 'border-accent/40 bg-accent/10 text-accent',
    success: 'border-success/30 bg-success/10 text-success',
    danger: 'border-danger/30 bg-danger/10 text-danger',
    warning: 'border-warning/30 bg-warning/10 text-warning',
    dark: 'border-transparent bg-ink text-canvas',
    light: 'border-transparent bg-ivory text-espresso',
  };
  return <span className={cn('inline-flex items-center gap-1 border px-2 py-[3px] text-[10px] font-semibold uppercase tracking-[0.16em]', tones[tone], className)}>{children}</span>;
}

export function StatusBadge({ status }: { status: string }) {
  const map: Record<string, 'success' | 'warning' | 'danger' | 'neutral' | 'accent'> = {
    delivered: 'success',
    shipped: 'accent',
    paid: 'accent',
    pending: 'warning',
    cancelled: 'danger',
    approved: 'success',
    rejected: 'danger',
    active: 'success',
    blocked: 'danger',
    unpaid: 'warning',
    refunded: 'neutral',
    failed: 'danger',
  };
  return <Badge tone={map[status] ?? 'neutral'}>{status}</Badge>;
}

// ---------------------------------------------------------------------------
// Feedback
// ---------------------------------------------------------------------------
export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cn('animate-spin', className ?? 'h-5 w-5 text-accent')} strokeWidth={1.5} aria-label="Loading" />;
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('skeleton', className)} aria-hidden />;
}

export function EmptyState({ icon, title, description, action, className }: { icon?: ReactNode; title: string; description?: string; action?: ReactNode; className?: string }) {
  return (
    <div className={cn('flex flex-col items-center justify-center px-6 py-20 text-center', className)}>
      <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-full border border-line bg-surface-2 text-ink-muted">{icon ?? <Inbox className="h-6 w-6" strokeWidth={1.25} />}</div>
      <h3 className="text-display-sm">{title}</h3>
      {description && <p className="mt-2 max-w-sm text-[14px] leading-relaxed text-ink-muted">{description}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

export function ErrorState({ message, onRetry, className }: { message?: string; onRetry?: () => void; className?: string }) {
  return (
    <div className={cn('flex flex-col items-center justify-center px-6 py-16 text-center', className)} role="alert">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full border border-danger/30 bg-danger/5 text-danger">
        <AlertTriangle className="h-5 w-5" strokeWidth={1.5} />
      </div>
      <p className="text-[15px] font-semibold text-ink">{message ?? 'Something went wrong'}</p>
      <p className="mt-1 text-[13px] text-ink-muted">Please try again in a moment.</p>
      {onRetry && (
        <button onClick={onRetry} className="link-underline mt-5 text-[12px] font-semibold uppercase tracking-[0.16em] text-ink">
          Try again
        </button>
      )}
    </div>
  );
}

/** Full-screen brand loader: letters settle in, a hairline draws beneath. */
export function PageLoader({ label }: { label?: string }) {
  return (
    <div className="fixed inset-0 z-[130] flex flex-col items-center justify-center bg-canvas" aria-busy>
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.6 }} className="flex items-end gap-[0.18em] font-display text-[44px] leading-none tracking-[0.3em] text-ink sm:text-[64px]">
        {'AURA'.split('').map((c, i) => (
          <motion.span key={i} initial={{ y: 18, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.08 * i, duration: 0.8, ease: [0.16, 1, 0.3, 1] }}>
            {c}
          </motion.span>
        ))}
      </motion.div>
      <motion.div initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ delay: 0.3, duration: 1.1, ease: [0.65, 0, 0.35, 1] }} className="mt-4 h-px w-32 origin-left bg-accent" />
      {label && <p className="eyebrow mt-6 text-ink-muted">{label}</p>}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Layout helpers
// ---------------------------------------------------------------------------
export function SectionHeader({ eyebrow, title, description, action, align = 'left', inverted, className }: { eyebrow?: ReactNode; title: ReactNode; description?: ReactNode; action?: ReactNode; align?: 'left' | 'center'; inverted?: boolean; className?: string }) {
  return (
    <div className={cn('flex flex-col gap-6 md:flex-row md:items-end md:justify-between', align === 'center' && 'md:flex-col md:items-center md:text-center', className)}>
      <div className={cn('max-w-2xl', align === 'center' && 'mx-auto')}>
        {eyebrow && <Eyebrow className={cn('mb-4 block', inverted && 'text-ivory/75')}>{eyebrow}</Eyebrow>}
        <h2 className={cn('text-display-md text-balance', inverted ? 'text-ivory' : 'text-ink')}>{title}</h2>
        {description && <p className={cn('mt-4 max-w-xl text-[15px] leading-relaxed md:text-[16px]', inverted ? 'text-ivory/75' : 'text-ink-muted')}>{description}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export const revealVariants: Variants = {
  hidden: { opacity: 0, y: 28 },
  show: (i: number = 0) => ({ opacity: 1, y: 0, transition: { duration: 0.9, delay: i * 0.08, ease: [0.16, 1, 0.3, 1] } }),
};

/** Scroll-reveal wrapper. Pass `delay` (seconds) or `index` for staggered groups. */
export function Reveal({ children, className, delay = 0, once = true, amount = 0.05, y = 28, as = 'div' }: { children: ReactNode; className?: string; delay?: number; once?: boolean; amount?: number; y?: number; as?: 'div' | 'li' | 'span' | 'section' | 'article' }) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once, amount });
  const Comp = motion[as];
  return (
    <Comp ref={ref as never} initial={false} animate={inView ? { opacity: 1, y: 0 } : { opacity: 0, y }} transition={{ duration: 0.9, delay, ease: [0.16, 1, 0.3, 1] }} className={className}>
      {children}
    </Comp>
  );
}

export function Stagger({ children, className, stagger = 0.08, amount = 0.15 }: { children: ReactNode; className?: string; stagger?: number; amount?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, amount });
  return (
    <motion.div ref={ref} initial={false} animate={inView ? 'show' : 'hidden'} variants={{ show: { transition: { staggerChildren: stagger } }, hidden: {} }} className={className}>
      {children}
    </motion.div>
  );
}
export const staggerItem: Variants = {
  hidden: { opacity: 0, y: 24 },
  show: { opacity: 1, y: 0, transition: { duration: 0.8, ease: [0.16, 1, 0.3, 1] } },
};

// ---------------------------------------------------------------------------
// Rating
// ---------------------------------------------------------------------------
export function RatingStars({ value, onChange, size = 14, className, count }: { value: number; onChange?: (v: number) => void; size?: number; className?: string; count?: number }) {
  const [hover, setHover] = useState(0);
  const display = hover || value;
  return (
    <div className={cn('inline-flex items-center gap-1', className)} role={onChange ? 'radiogroup' : undefined} aria-label={`Rated ${value} out of 5`}>
      <div className="inline-flex" onMouseLeave={() => onChange && setHover(0)}>
        {[1, 2, 3, 4, 5].map((i) => {
          const filled = display >= i - 0.25;
          const partial = !filled && display >= i - 0.75;
          const Star = () => (
            <span className="relative inline-block" style={{ width: size, height: size }}>
              <svg viewBox="0 0 24 24" width={size} height={size} className="absolute inset-0 text-line-strong" fill="currentColor">
                <path d="M12 2.5l2.9 6.3 6.9.8-5.1 4.7 1.4 6.8L12 17.7l-6.1 3.4 1.4-6.8-5.1-4.7 6.9-.8z" />
              </svg>
              <span className="absolute inset-0 overflow-hidden" style={{ width: partial ? '50%' : filled ? '100%' : '0%' }}>
                <svg viewBox="0 0 24 24" width={size} height={size} className="text-accent" fill="currentColor">
                  <path d="M12 2.5l2.9 6.3 6.9.8-5.1 4.7 1.4 6.8L12 17.7l-6.1 3.4 1.4-6.8-5.1-4.7 6.9-.8z" />
                </svg>
              </span>
            </span>
          );
          if (!onChange) return <Star key={i} />;
          return (
            <button
              key={i}
              type="button"
              role="radio"
              aria-checked={value === i}
              aria-label={`${i} star${i > 1 ? 's' : ''}`}
              onMouseEnter={() => setHover(i)}
              onClick={() => onChange(i)}
              className="transition-transform hover:scale-110"
            >
              <Star />
            </button>
          );
        })}
      </div>
      {count !== undefined && <span className="text-[12px] text-ink-muted tabular">({count})</span>}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Swatches & segmented controls
// ---------------------------------------------------------------------------
export function Swatch({ hex, label, selected, onClick, size = 28, disabled }: { hex: string; label: string; selected?: boolean; onClick?: () => void; size?: number; disabled?: boolean }) {
  const inner = (
    <>
      <span className="absolute inset-[3px] rounded-full border border-black/10 dark:border-white/10" style={{ background: hex }} />
      {selected && <span className="absolute inset-0 rounded-full border-2 border-ink" />}
    </>
  );
  if (!onClick) return <span className="relative inline-block shrink-0" style={{ width: size, height: size }} title={label}>{inner}</span>;
  return (
    <button type="button" onClick={onClick} disabled={disabled} title={label} aria-pressed={selected} aria-label={label} className="relative inline-block shrink-0 rounded-full transition-transform duration-300 ease-out-expo hover:scale-110 disabled:cursor-not-allowed disabled:opacity-40" style={{ width: size, height: size }}>
      {inner}
    </button>
  );
}

export function Segmented<T extends string>({ options, value, onChange, className, size = 'md' }: { options: { value: T; label: ReactNode; icon?: ReactNode; ariaLabel?: string }[]; value: T; onChange: (v: T) => void; className?: string; size?: 'sm' | 'md' }) {
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [indicator, setIndicator] = useState({ left: 0, width: 0, ready: false });
  useEffect(() => {
    const el = refs.current[value];
    if (el) setIndicator({ left: el.offsetLeft, width: el.offsetWidth, ready: true });
  }, [value, options.length]);
  return (
    <div className={cn('relative inline-flex rounded-full border border-line bg-surface-2/60 p-1', className)} role="tablist">
      {indicator.ready && <motion.span className="absolute inset-y-1 rounded-full bg-surface shadow-paper" initial={false} animate={{ left: indicator.left, width: indicator.width }} transition={{ type: 'spring', stiffness: 400, damping: 36 }} />}
      {options.map((o) => (
        <button
          key={o.value}
          ref={(el) => {
            refs.current[o.value] = el;
          }}
          role="tab"
          aria-selected={value === o.value}
          aria-label={o.ariaLabel}
          onClick={() => onChange(o.value)}
          className={cn('relative z-10 inline-flex items-center gap-2 font-semibold whitespace-nowrap transition-colors', size === 'sm' ? 'h-8 px-3 text-[12px]' : 'h-10 px-5 text-[13px]', value === o.value ? 'text-ink' : 'text-ink-muted hover:text-ink')}
        >
          {o.icon}
          {o.label}
        </button>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Quantity, pagination
// ---------------------------------------------------------------------------
export function QuantityStepper({ value, onChange, min = 1, max = 99, size = 'md', className }: { value: number; onChange: (v: number) => void; min?: number; max?: number; size?: 'sm' | 'md'; className?: string }) {
  const dims = size === 'sm' ? 'h-8 w-8' : 'h-10 w-10';
  return (
    <div className={cn('inline-flex items-center border border-line-strong', className)}>
      <button type="button" aria-label="Decrease quantity" disabled={value <= min} onClick={() => onChange(Math.max(min, value - 1))} className={cn('flex items-center justify-center transition-colors hover:bg-ink/5 disabled:opacity-30', dims)}>
        <Minus className="h-3.5 w-3.5" strokeWidth={1.5} />
      </button>
      <span className={cn('tabular text-center text-[14px] font-semibold', size === 'sm' ? 'w-7' : 'w-10')} aria-live="polite">
        {value}
      </span>
      <button type="button" aria-label="Increase quantity" disabled={value >= max} onClick={() => onChange(Math.min(max, value + 1))} className={cn('flex items-center justify-center transition-colors hover:bg-ink/5 disabled:opacity-30', dims)}>
        <Plus className="h-3.5 w-3.5" strokeWidth={1.5} />
      </button>
    </div>
  );
}

export function Pagination({ page, totalPages, onChange, className }: { page: number; totalPages: number; onChange: (p: number) => void; className?: string }) {
  if (totalPages <= 1) return null;
  const pages: (number | '…')[] = [];
  for (let i = 1; i <= totalPages; i++) {
    if (i === 1 || i === totalPages || Math.abs(i - page) <= 1) pages.push(i);
    else if (pages[pages.length - 1] !== '…') pages.push('…');
  }
  return (
    <nav className={cn('flex items-center justify-center gap-1', className)} aria-label="Pagination">
      <PageBtn disabled={page === 1} onClick={() => onChange(page - 1)} aria-label="Previous page">
        ‹
      </PageBtn>
      {pages.map((p, i) =>
        p === '…' ? (
          <span key={`e${i}`} className="px-2 text-ink-faint">
            …
          </span>
        ) : (
          <button key={p} onClick={() => onChange(p)} aria-current={p === page ? 'page' : undefined} className={cn('h-10 min-w-10 px-2 text-[13px] font-semibold tabular transition-colors', p === page ? 'bg-ink text-canvas' : 'text-ink-muted hover:text-ink')}>
            {p}
          </button>
        ),
      )}
      <PageBtn disabled={page === totalPages} onClick={() => onChange(page + 1)} aria-label="Next page">
        ›
      </PageBtn>
    </nav>
  );
}
function PageBtn(props: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button {...props} className={cn('flex h-10 w-10 items-center justify-center text-[18px] text-ink transition-colors hover:bg-ink/5 disabled:opacity-30', props.className)} />;
}

// ---------------------------------------------------------------------------
// Images
// ---------------------------------------------------------------------------
/** Lazy image with fade-in on load and a warm placeholder while loading. */
export function ImageSmart({ src, alt, className, imgClassName, sizes, priority, onLoad }: { src: string; alt: string; className?: string; imgClassName?: string; sizes?: string; priority?: boolean; onLoad?: () => void }) {
  const imgRef = useRef<HTMLImageElement>(null);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!src) {
      setFailed(true);
      setLoaded(false);
      return;
    }
    setFailed(false);
    if (imgRef.current?.complete && imgRef.current.naturalWidth > 0) setLoaded(true);
    else setLoaded(false);
  }, [src]);
  return (
    <div className={cn('relative h-full w-full overflow-hidden bg-surface-2', className)}>
      {src && !failed && (
        <img
          ref={imgRef}
          src={src}
          alt={alt}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
          sizes={sizes}
          onLoad={() => {
            setLoaded(true);
            onLoad?.();
          }}
          onError={() => setFailed(true)}
          className={cn('h-full w-full object-cover transition-[opacity,transform] duration-[900ms] ease-out-expo', loaded ? 'opacity-100' : 'opacity-0', imgClassName)}
        />
      )}
      {failed && <div className="absolute inset-0 flex items-center justify-center bg-surface-2 text-[11px] uppercase tracking-[0.2em] text-ink-faint">Image unavailable</div>}
    </div>
  );
}

export function AspectRatio({ ratio = '4/5', children, className }: { ratio?: string; children: ReactNode; className?: string }) {
  return (
    <div className={cn('relative w-full', className)} style={{ aspectRatio: ratio }}>
      {children}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Confirm dialog
// ---------------------------------------------------------------------------
export function ConfirmDialog({ open, title, description, confirmLabel = 'Confirm', danger, loading, onConfirm, onCancel }: { open: boolean; title: string; description?: string; confirmLabel?: string; danger?: boolean; loading?: boolean; onConfirm: () => void; onCancel: () => void }) {
  useLockBodyScroll(open);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onCancel();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onCancel]);
  return (
    <AnimatePresenceWrap open={open} onCancel={onCancel}>
      <h3 className="text-display-sm">{title}</h3>
      {description && <p className="mt-2 text-[14px] leading-relaxed text-ink-muted">{description}</p>}
      <div className="mt-8 flex justify-end gap-3">
        <button onClick={onCancel} className="h-11 px-5 text-[13px] font-semibold uppercase tracking-[0.14em] text-ink-muted transition-colors hover:text-ink">
          Cancel
        </button>
        <button onClick={onConfirm} disabled={loading} className={cn('h-11 px-6 text-[13px] font-semibold uppercase tracking-[0.14em] transition-colors disabled:opacity-50', danger ? 'bg-danger text-white' : 'bg-ink text-canvas hover:bg-espresso')}>
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : confirmLabel}
        </button>
      </div>
    </AnimatePresenceWrap>
  );
}

function AnimatePresenceWrap({ open, onCancel, children }: { open: boolean; onCancel: () => void; children: ReactNode }) {
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <motion.div className="absolute inset-0 bg-overlay backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onCancel} />
          <motion.div initial={{ opacity: 0, y: 16, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8, scale: 0.99 }} className="relative w-full max-w-md bg-surface p-7 shadow-float">
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

/** Simple CSS tooltip for icon buttons. */
export function Tip({ label, children, side = 'bottom' }: { label: string; children: ReactNode; side?: 'top' | 'bottom' }) {
  return (
    <span className="group/tip relative inline-flex">
      {children}
      <span className={cn('pointer-events-none absolute left-1/2 z-50 -translate-x-1/2 whitespace-nowrap bg-ink px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-canvas opacity-0 shadow-paper transition-all duration-200 group-hover/tip:opacity-100', side === 'bottom' ? 'top-full mt-2' : 'bottom-full mb-2')}>
        {label}
      </span>
    </span>
  );
}
