import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowRight, ArrowUpRight, Search, X, Minus, Plus, Trash2, ShoppingBag } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { Button, Drawer, EmptyState, ImageSmart, QuantityStepper } from '@/components/ui';
import { miscApi, productsApi } from '@/services';
import { formatPrice, cn, mediaUrl } from '@/lib/utils';
import { useDebounce, useLockBodyScroll } from '@/hooks';
import { useUiStore } from '@/store/ui';
import { useCartStore, type CartLine } from '@/store/cart';
import { FREE_SHIPPING_THRESHOLD, SHIPPING_FEE } from '@shared/constants';
import { useToast } from '@/components/ui/Toast';

// ---------------------------------------------------------------------------
// Footer
// ---------------------------------------------------------------------------
const COLUMNS = [
  {
    title: 'Shop',
    links: [
      ['All furniture', '/shop'],
      ['Living Room', '/shop?category=living-room'],
      ['Bedroom', '/shop?category=bedroom'],
      ['Dining Room', '/shop?category=dining-room'],
      ['Home Office', '/shop?category=home-office'],
      ['Lighting', '/shop?category=lighting'],
      ['Accessories', '/shop?category=home-accessories'],
    ],
  },
  {
    title: 'Design',
    links: [
      ['Immersive Rooms', '/rooms'],
      ['Room Planner', '/planner'],
      ['Design Intelligence', '/design-intelligence'],
      ['Wishlist', '/wishlist'],
      ['Saved designs', '/account?tab=designs'],
    ],
  },
  {
    title: 'Client care',
    links: [
      ['Delivery & installation', '/account'],
      ['Returns & guarantee', '/account'],
      ['Materials guide', '/design-intelligence'],
      ['Book a consultation', '/design-intelligence'],
      ['Contact the concierge', 'mailto:concierge@aura.studio'],
    ],
  },
];

export function Footer() {
  const { toast } = useToast();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      toast({ title: 'Please enter a valid email address', kind: 'error' });
      return;
    }
    setLoading(true);
    try {
      await miscApi.newsletter(email);
      toast({ title: 'Welcome to Letters from the Studio', description: 'A quiet letter, once a month. No noise.', kind: 'success' });
      setEmail('');
    } catch (err) {
      toast({ title: 'Could not subscribe', description: err instanceof Error ? err.message : undefined, kind: 'error' });
    } finally {
      setLoading(false);
    }
  };
  return (
    <footer className="relative z-10 border-t border-line bg-surface text-ink">
      <div className="container-x py-16 md:py-24">
        <div className="grid gap-14 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <div className="font-display text-[40px] leading-none tracking-[0.32em]">AURA</div>
            <p className="mt-6 max-w-md text-[15px] leading-relaxed text-ink-muted">Furniture, lighting and objects for rooms that feel like you. Designed in Copenhagen, made to last for generations, and delivered with white-glove care.</p>
            <form onSubmit={submit} className="mt-8 max-w-md">
              <label htmlFor="newsletter" className="eyebrow text-ink-muted">Letters from the studio</label>
              <div className="mt-3 flex items-center border-b border-line-strong focus-within:border-ink">
                <input id="newsletter" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Your email address" className="h-12 flex-1 bg-transparent text-[15px] outline-none placeholder:text-ink-faint" />
                <button type="submit" disabled={loading} aria-label="Subscribe" className="flex h-11 w-11 items-center justify-center text-ink transition-colors hover:text-accent disabled:opacity-40">
                  <ArrowRight className="h-5 w-5" strokeWidth={1.5} />
                </button>
              </div>
            </form>
          </div>
          <div className="grid grid-cols-2 gap-10 sm:grid-cols-3 lg:col-span-7">
            {COLUMNS.map((col) => (
              <div key={col.title}>
                <div className="eyebrow text-ink-muted">{col.title}</div>
                <ul className="mt-5 space-y-2.5">
                  {col.links.map(([label, to]) =>
                    to.startsWith('mailto') ? (
                      <li key={label}>
                        <a href={to} className="text-[14px] text-ink-soft transition-colors hover:text-accent">
                          {label}
                        </a>
                      </li>
                    ) : (
                      <li key={label}>
                        <Link to={to} className="text-[14px] text-ink-soft transition-colors hover:text-accent">
                          {label}
                        </Link>
                      </li>
                    ),
                  )}
                </ul>
              </div>
            ))}
          </div>
        </div>
        <div className="mt-16 flex flex-col gap-4 border-t border-line pt-6 text-[11px] uppercase tracking-[0.18em] text-ink-muted md:flex-row md:items-center md:justify-between">
          <span>© {new Date().getFullYear()} AURA Studio ApS. All rights reserved.</span>
          <div className="flex gap-6">
            <Link to="/account" className="transition-colors hover:text-ink">Privacy</Link>
            <Link to="/account" className="transition-colors hover:text-ink">Terms</Link>
            <Link to="/admin" className="transition-colors hover:text-ink">Admin</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}

// ---------------------------------------------------------------------------
// Search overlay
// ---------------------------------------------------------------------------
export function SearchOverlay() {
  const open = useUiStore((s) => s.searchOpen);
  const setOpen = useUiStore((s) => s.setSearchOpen);
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const debounced = useDebounce(q.trim(), 200);
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  useLockBodyScroll(open);
  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 60);
    else setQ('');
  }, [open]);

  const { data, isFetching } = useQuery({
    queryKey: ['suggest', debounced],
    queryFn: () => productsApi.suggest(debounced),
    enabled: debounced.length >= 2,
    staleTime: 60_000,
  });
  const results = [
    ...(data?.products ?? []).map((p) => ({ type: 'product' as const, key: `p${p.id}`, label: p.name, sub: formatPrice(p.price), image: p.image, to: `/product/${p.slug}` })),
    ...(data?.categories ?? []).map((c) => ({ type: 'category' as const, key: `c${c.id}`, label: c.name, sub: 'Category', to: `/shop?category=${c.slug}` })),
    ...(data?.collections ?? []).map((c) => ({ type: 'collection' as const, key: `k${c.id}`, label: c.name, sub: 'Collection', to: `/shop?collection=${c.slug}` })),
    ...(data?.styles ?? []).map((s) => ({ type: 'style' as const, key: `s${s.key}`, label: s.label, sub: 'Style', to: `/shop?style=${s.key}` })),
  ];
  useEffect(() => setActive(0), [debounced]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setOpen(false);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActive((a) => Math.min(a + 1, results.length - 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActive((a) => Math.max(a - 1, 0));
      } else if (e.key === 'Enter' && results[active]) {
        go(results[active].to);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, results, active]);
  const go = (to: string) => {
    setOpen(false);
    navigate(to);
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[95] flex flex-col bg-canvas/85 backdrop-blur-2xl" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }} role="dialog" aria-modal aria-label="Search">
          <div className="container-x flex h-20 items-center gap-4 border-b border-line-strong">
            <Search className="h-5 w-5 text-ink-muted" strokeWidth={1.5} />
            <input
              ref={inputRef}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search sofas, oak tables, lighting, styles…"
              className="h-16 flex-1 bg-transparent font-display text-[28px] text-ink outline-none placeholder:text-ink-faint sm:text-[36px]"
              aria-label="Search products"
              autoComplete="off"
            />
            <kbd className="hidden rounded-sm border border-line px-1.5 py-0.5 text-[10px] text-ink-muted sm:block">ESC</kbd>
            <button onClick={() => setOpen(false)} aria-label="Close search" className="flex h-11 w-11 items-center justify-center text-ink-muted hover:text-ink">
              <X className="h-5 w-5" strokeWidth={1.5} />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto">
            <div className="container-x py-8">
              {debounced.length < 2 ? (
                <div>
                  <div className="eyebrow text-ink-muted">Popular right now</div>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {['Bouclé sofa', 'Oak dining table', 'Floor lamp', 'Scandinavian', 'Bedroom', 'Japandi'].map((s) => (
                      <button key={s} onClick={() => setQ(s)} className="border border-line px-4 py-2 text-[13px] text-ink-soft transition-colors hover:border-ink hover:text-ink">
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              ) : isFetching && !data ? (
                <div className="eyebrow text-ink-muted animate-pulse">Searching…</div>
              ) : results.length === 0 ? (
                <EmptyState title={`No results for “${debounced}”`} description="Try a material, a room or a style — for example “walnut”, “bedroom” or “mid-century”." className="py-12" />
              ) : (
                <ul className="divide-y divide-line" role="listbox">
                  {results.map((r, i) => (
                    <li key={r.key} role="option" aria-selected={i === active}>
                      <button onClick={() => go(r.to)} onMouseEnter={() => setActive(i)} className={cn('flex w-full items-center gap-5 px-2 py-3 text-left transition-colors', i === active && 'bg-surface-2/70')}>
                        {r.type === 'product' && r.image ? <ImageSmart src={mediaUrl(r.image)} alt="" className="h-16 w-14 shrink-0" /> : <span className="flex h-16 w-14 shrink-0 items-center justify-center bg-surface-2 text-[10px] uppercase tracking-[0.18em] text-ink-muted">{r.type.slice(0, 3)}</span>}
                        <span className="flex-1">
                          <span className="block font-display text-[22px] leading-tight text-ink">{r.label}</span>
                          <span className="text-[12px] uppercase tracking-[0.14em] text-ink-muted">{r.sub}</span>
                        </span>
                        <ArrowUpRight className="h-5 w-5 text-ink-muted" strokeWidth={1.5} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// ---------------------------------------------------------------------------
// Cart drawer
// ---------------------------------------------------------------------------
export function CartDrawer() {
  const open = useUiStore((s) => s.cartOpen);
  const setOpen = useUiStore((s) => s.setCartOpen);
  const lines = useCartStore((s) => s.lines);
  const setQuantity = useCartStore((s) => s.setQuantity);
  const remove = useCartStore((s) => s.remove);
  void remove;
  const subtotal = lines.reduce((n, l) => n + l.price * l.quantity, 0);
  const navigate = useNavigate();
  const { toast } = useToast();
  const progress = Math.min(100, (subtotal / FREE_SHIPPING_THRESHOLD) * 100);
  const go = (to: string) => {
    setOpen(false);
    navigate(to);
  };
  return (
    <Drawer
      open={open}
      onClose={() => setOpen(false)}
      title={
        <div>
          <div className="eyebrow text-ink-muted">Your bag</div>
          <div className="mt-1 font-display text-2xl">{lines.length ? `${lines.length} piece${lines.length > 1 ? 's' : ''}` : 'Your bag is empty'}</div>
        </div>
      }
      width="sm:max-w-md"
      footer={
        lines.length > 0 ? (
          <div className="space-y-3">
            <div className="flex justify-between text-[14px] text-ink-muted">
              <span>Subtotal</span>
              <span className="tabular text-ink">{formatPrice(subtotal)}</span>
            </div>
            <div className="flex justify-between text-[14px] text-ink-muted">
              <span>Delivery</span>
              <span className="tabular">{subtotal >= FREE_SHIPPING_THRESHOLD ? 'Complimentary' : formatPrice(SHIPPING_FEE)}</span>
            </div>
            <div className="flex items-baseline justify-between border-t border-line pt-3">
              <span className="text-[13px] font-semibold uppercase tracking-[0.16em]">Total</span>
              <span className="font-display text-2xl tabular">{formatPrice(subtotal + (subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FEE))}</span>
            </div>
            <Button full size="lg" onClick={() => go('/checkout')} iconRight={<ArrowRight className="h-4 w-4" />}>
              Continue to checkout
            </Button>
            <button onClick={() => go('/bag')} className="w-full py-1 text-center text-[12px] font-semibold uppercase tracking-[0.16em] text-ink-muted hover:text-ink">
              View bag
            </button>
          </div>
        ) : undefined
      }
    >
      {lines.length === 0 ? (
        <EmptyState
          icon={<ShoppingBag className="h-6 w-6" strokeWidth={1.25} />}
          title="Nothing here yet"
          description="Explore the collection or step inside one of our immersive rooms to find pieces that belong together."
          action={<Button to="/shop" onClick={() => setOpen(false)}>Explore collection</Button>}
        />
      ) : (
        <div>
          <div className="border-b border-line px-6 py-4">
            <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.16em] text-ink-muted">
              <span>{subtotal >= FREE_SHIPPING_THRESHOLD ? 'White-glove delivery included' : `${formatPrice(FREE_SHIPPING_THRESHOLD - subtotal)} away from complimentary delivery`}</span>
              <span className="tabular">{Math.round(progress)}%</span>
            </div>
            <div className="mt-2 h-px w-full bg-line">
              <motion.div className="h-px bg-accent" animate={{ width: `${progress}%` }} transition={{ type: 'spring', stiffness: 120, damping: 20 }} />
            </div>
          </div>
          <ul className="divide-y divide-line">
            <AnimatePresence initial={false}>
              {lines.map((l) => (
                <motion.li key={l.key} layout initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
                  <CartLineItem line={l} onQty={(q) => setQuantity(l.key, q)} onRemove={() => remove(l.key)} onOpen={() => go(`/product/${l.slug}`)} />
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
          <div className="px-6 py-5">
            <Link to="/shop" onClick={() => setOpen(false)} className="link-underline text-[12px] font-semibold uppercase tracking-[0.16em] text-ink">
              Continue shopping
            </Link>
          </div>
        </div>
      )}
    </Drawer>
  );
}

export function CartLineItem({ line, onQty, onRemove, onOpen }: { line: CartLine; onQty: (q: number) => void; onRemove: () => void; onOpen?: () => void }) {
  return (
    <div className="flex gap-4 px-6 py-5">
      <button onClick={onOpen} className="block h-28 w-24 shrink-0 overflow-hidden bg-surface-2" aria-label={`View ${line.name}`}>
        <img src={mediaUrl(line.image)} alt={line.name} className="h-full w-full object-cover" />
      </button>
      <div className="flex flex-1 flex-col">
        <div className="flex items-start justify-between gap-3">
          <div>
            <button onClick={onOpen} className="text-left font-display text-[19px] leading-tight text-ink hover:text-accent">
              {line.name}
            </button>
            {line.options.length > 0 && <p className="mt-1 text-[11px] uppercase tracking-[0.12em] text-ink-muted">{line.options.map((o) => o.value).join(' · ')}</p>}
          </div>
          <span className="font-semibold tabular">{formatPrice(line.price * line.quantity)}</span>
        </div>
        <div className="mt-auto flex items-center justify-between pt-3">
          <QuantityStepper value={line.quantity} onChange={onQty} size="sm" />
          <button onClick={onRemove} className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted transition-colors hover:text-danger">
            <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} /> Remove
          </button>
        </div>
      </div>
    </div>
  );
}
