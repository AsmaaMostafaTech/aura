import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useMotionValueEvent, useScroll } from 'framer-motion';
import { Heart, Menu, Moon, Search, ShoppingBag, Sun, User, X, ChevronRight } from 'lucide-react';
import { cn, initials } from '@/lib/utils';
import { useAuthStore } from '@/store/auth';
import { useCartStore, selectCartCount } from '@/store/cart';
import { useWishlistStore } from '@/store/wishlist';
import { useThemeStore } from '@/store/theme';
import { useUiStore } from '@/store/ui';
import { useScrollDirection } from '@/hooks';
import { useQuery } from '@tanstack/react-query';
import { catalogApi, configApi } from '@/services';
import { Tip } from '@/components/ui';

const NAV_LINKS = [
  { to: '/shop', label: 'Shop' },
  { to: '/rooms', label: 'Rooms' },
  { to: '/planner', label: 'Room Planner' },
  { to: '/design-intelligence', label: 'Design Intelligence' },
];

export function AnnouncementBar() {
  const items = ['Complimentary white-glove delivery over $1,500', 'New — The Autumn Edit 2026', '15-year guarantee on every frame', 'Book a complimentary design consultation'];
  const row = [...items, ...items];
  return (
    <div className="relative z-[60] h-8 overflow-hidden bg-ink text-canvas">
      <div className="flex h-full w-max animate-marquee items-center hover:[animation-play-state:paused]">
        {row.map((t, i) => (
          <span key={i} className="flex items-center gap-6 pr-6 text-[10px] font-semibold uppercase tracking-[0.2em]">
            {t}
            <span className="h-1 w-1 rounded-full bg-accent" />
          </span>
        ))}
      </div>
    </div>
  );
}

export function Navbar() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const dir = useScrollDirection();
  const { scrollY } = useScroll();
  const [scrolled, setScrolled] = useState(false);
  const [shopOpen, setShopOpen] = useState(false);
  const closeTimer = useRef<number | null>(null);
  useMotionValueEvent(scrollY, 'change', (y) => setScrolled(y > 40));

  const user = useAuthStore((s) => s.user);
  const cartCount = useCartStore(selectCartCount);
  const wishlistCount = useWishlistStore((s) => s.ids.length);
  const { theme, toggle } = useThemeStore();
  const { setCartOpen, setSearchOpen, setMobileNavOpen, setAssistantOpen } = useUiStore();

  const { data: categories } = useQuery({ queryKey: ['categories'], queryFn: catalogApi.categories, staleTime: 60_000 });
  const { data: config } = useQuery({ queryKey: ['config'], queryFn: configApi.get, staleTime: 60_000 });

  const overlayRoute = pathname.startsWith('/rooms');
  const light = overlayRoute && !scrolled;
  const hidden = dir === 1 && scrollY.get() > 200 && !shopOpen;

  useEffect(() => {
    setShopOpen(false);
  }, [pathname]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setSearchOpen]);

  const enterShop = () => {
    if (closeTimer.current) window.clearTimeout(closeTimer.current);
    setShopOpen(true);
  };
  const leaveShop = () => {
    closeTimer.current = window.setTimeout(() => setShopOpen(false), 180);
  };

  return (
    <>
      <header
        className={cn('fixed inset-x-0 z-50 transition-[top,transform,background-color,color,border-color] duration-500 ease-out-expo', scrolled ? 'top-0 glass text-ink' : light ? 'top-8 bg-transparent text-ivory' : 'top-8 bg-canvas/85 text-ink backdrop-blur-md border-b border-line/50', hidden ? '-translate-y-full' : 'translate-y-0')}
        onMouseLeave={leaveShop}
      >
        <div className="container-x flex h-[72px] items-center justify-between">
          {/* Left: links */}
          <nav className="hidden items-center gap-8 lg:flex" aria-label="Primary">
            {NAV_LINKS.map((l) =>
              l.to === '/shop' ? (
                <button key={l.to} onMouseEnter={enterShop} className={cn('relative py-2 text-[12px] font-semibold uppercase tracking-[0.18em] transition-opacity hover:opacity-70', shopOpen && 'opacity-100')}>
                  Shop
                  <span className={cn('absolute inset-x-0 -bottom-0.5 h-px origin-left bg-current transition-transform duration-500 ease-out-expo', shopOpen ? 'scale-x-100' : 'scale-x-0')} />
                </button>
              ) : (
                <NavLink key={l.to} to={l.to} onMouseEnter={leaveShop} className={({ isActive }) => cn('link-underline py-2 text-[12px] font-semibold uppercase tracking-[0.18em] transition-opacity hover:opacity-70', isActive && 'opacity-100 [&::after]:scale-x-100')}>
                  {l.label}
                </NavLink>
              ),
            )}
          </nav>
          <button onClick={() => setMobileNavOpen(true)} className="flex h-11 w-11 items-center justify-center lg:hidden" aria-label="Open menu">
            <Menu className="h-5 w-5" strokeWidth={1.5} />
          </button>

          {/* Centre: wordmark */}
          <Link to="/" className="absolute left-14 font-display text-[22px] sm:left-1/2 sm:-translate-x-1/2 leading-none tracking-[0.38em] sm:text-[26px]" aria-label="AURA home" style={{ textIndent: '0.38em' }}>
            AURA
          </Link>

          {/* Right: actions */}
          <div className="flex items-center gap-1 sm:gap-2">
            <Tip label="Search · ⌘K">
              <button onClick={() => setSearchOpen(true)} className="flex h-11 w-11 items-center justify-center transition-opacity hover:opacity-60" aria-label="Search">
                <Search className="h-[18px] w-[18px]" strokeWidth={1.5} />
              </button>
            </Tip>
            <Tip label={theme === 'dark' ? 'Light mode' : 'Dark mode'}>
              <button onClick={toggle} className="flex h-11 w-11 items-center justify-center transition-opacity hover:opacity-60" aria-label="Toggle theme">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.span key={theme} initial={{ rotate: -90, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} exit={{ rotate: 90, opacity: 0 }} transition={{ duration: 0.35 }} className="flex">
                    {theme === 'dark' ? <Sun className="h-[18px] w-[18px]" strokeWidth={1.5} /> : <Moon className="h-[18px] w-[18px]" strokeWidth={1.5} />}
                  </motion.span>
                </AnimatePresence>
              </button>
            </Tip>
            <Tip label={user ? 'Account' : 'Sign in'}>
              <button onClick={() => navigate(user ? '/account' : '/login')} className="hidden h-11 w-11 items-center justify-center transition-opacity hover:opacity-60 sm:flex" aria-label={user ? 'Account' : 'Sign in'}>
                {user ? (
                  <span className="flex h-7 w-7 items-center justify-center rounded-full border border-current text-[10px] font-bold tracking-[0.08em]">{initials(user.name)}</span>
                ) : (
                  <User className="h-[18px] w-[18px]" strokeWidth={1.5} />
                )}
              </button>
            </Tip>
            <Tip label="Wishlist">
              <button onClick={() => navigate('/wishlist')} className="relative flex h-11 w-11 items-center justify-center transition-opacity hover:opacity-60" aria-label={`Wishlist (${wishlistCount})`}>
                <Heart className="h-[18px] w-[18px]" strokeWidth={1.5} />
                <AnimatePresence>
                  {wishlistCount > 0 && (
                    <motion.span key={wishlistCount} initial={{ scale: 0.5 }} animate={{ scale: 1 }} exit={{ scale: 0.5 }} className="absolute right-1.5 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[9px] font-bold text-accent-ink tabular">
                      {wishlistCount}
                    </motion.span>
                  )}
                </AnimatePresence>
              </button>
            </Tip>
            <Tip label="Shopping bag">
              <button onClick={() => setCartOpen(true)} className="relative flex h-11 w-11 items-center justify-center transition-opacity hover:opacity-60" aria-label={`Bag (${cartCount})`}>
                <ShoppingBag className="h-[18px] w-[18px]" strokeWidth={1.5} />
                <AnimatePresence>
                  {cartCount > 0 && (
                    <motion.span key={cartCount} initial={{ scale: 0.5 }} animate={{ scale: 1 }} exit={{ scale: 0.5 }} className="absolute right-1.5 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[9px] font-bold text-accent-ink tabular">
                      {cartCount}
                    </motion.span>
                  )}
                </AnimatePresence>
              </button>
            </Tip>
          </div>
        </div>

        {/* Shop mega menu */}
        <AnimatePresence>
          {shopOpen && (
            <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }} onMouseEnter={enterShop} onMouseLeave={leaveShop} className="glass absolute inset-x-0 top-full hidden border-t border-line text-ink lg:block">
              <div className="container-x grid grid-cols-12 gap-10 py-10">
                <div className="col-span-7 grid grid-cols-2 content-start gap-x-10 gap-y-1 self-start">
                  <div className="eyebrow col-span-2 mb-3 text-ink-muted">Shop by room</div>
                  {(categories ?? []).map((c, i) => (
                    <Link key={c.id} to={`/shop?category=${c.slug}`} className="group flex items-center justify-between border-b border-line py-3.5 text-[15px] text-ink transition-colors hover:text-accent">
                      <span className="font-medium">{c.name}</span>
                      <span className="flex items-center gap-3 text-[11px] text-ink-muted tabular">
                        <span className="hidden sm:inline">{String(c.productCount ?? 0).padStart(2, '0')}</span>
                        <ChevronRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
                      </span>
                    </Link>
                  ))}
                </div>
                <div className="col-span-5">
                  <Link to="/shop" className="group relative block aspect-[4/3] overflow-hidden bg-surface-2" data-cursor="view" data-cursor-label="Shop all">
                    <img src="/uploads/seed/living-03.jpg" alt="Shop all furniture" className="h-full w-full object-cover transition-transform duration-[1200ms] ease-out-expo group-hover:scale-105" />
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-espresso/60 to-transparent p-5 text-ivory">
                      <div className="eyebrow text-ivory/80">All pieces</div>
                      <div className="mt-1 font-display text-2xl">The complete collection</div>
                    </div>
                  </Link>
                  {config?.assistant.enabled && (
                    <button onClick={() => setAssistantOpen(true)} className="link-underline mt-4 text-[12px] font-semibold uppercase tracking-[0.16em] text-accent">
                      Ask AURA Design Intelligence →
                    </button>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* Mobile menu */}
      <MobileNav />
    </>
  );
}

function MobileNav() {
  const open = useUiStore((s) => s.mobileNavOpen);
  const setOpen = useUiStore((s) => s.setMobileNavOpen);
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const navigate = useNavigate();
  const { data: categories } = useQuery({ queryKey: ['categories'], queryFn: catalogApi.categories, staleTime: 60_000 });
  const [shopOpen, setShopOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
    };
  }, [open]);
  const go = (to: string) => {
    setOpen(false);
    navigate(to);
  };
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[80] flex flex-col bg-canvas lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }} role="dialog" aria-modal>
          <div className="flex h-16 items-center justify-between px-5">
            <span className="font-display text-[20px] tracking-[0.38em]">AURA</span>
            <button onClick={() => setOpen(false)} aria-label="Close menu" className="flex h-11 w-11 items-center justify-center">
              <X className="h-5 w-5" strokeWidth={1.5} />
            </button>
          </div>
          <nav className="flex-1 overflow-y-auto px-5 pt-4" aria-label="Mobile">
            {NAV_LINKS.map((l, i) =>
              l.to === '/shop' ? (
                <div key={l.to}>
                  <button onClick={() => setShopOpen((v) => !v)} className="flex w-full items-center justify-between border-b border-line py-4 font-display text-[32px] leading-none" aria-expanded={shopOpen}>
                    Shop <ChevronRight className={cn('h-5 w-5 transition-transform', shopOpen && 'rotate-90')} strokeWidth={1.5} />
                  </button>
                  <AnimatePresence initial={false}>
                    {shopOpen && (
                      <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                        <div className="flex flex-col gap-1 py-3">
                          {(categories ?? []).map((c) => (
                            <button key={c.id} onClick={() => go(`/shop?category=${c.slug}`)} className="flex justify-between py-2.5 text-left text-[15px] text-ink-soft">
                              {c.name}
                            </button>
                          ))}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              ) : (
                <button key={l.to} onClick={() => go(l.to)} className="border-b border-line py-4 text-left font-display text-[32px] leading-none">
                  {l.label}
                </button>
              ),
            )}
            <div className="mt-8 flex flex-col gap-2 text-[13px] font-semibold uppercase tracking-[0.16em]">
              {user ? (
                <>
                  <button onClick={() => go('/account')} className="py-2 text-left">Account</button>
                  <button onClick={() => go('/wishlist')} className="py-2 text-left">Wishlist</button>
                  <button
                    onClick={async () => {
                      await logout();
                      go('/');
                    }}
                    className="py-2 text-left text-ink-muted"
                  >
                    Sign out
                  </button>
                </>
              ) : (
                <button onClick={() => go('/login')} className="py-2 text-left">
                  Sign in / Create account
                </button>
              )}
            </div>
          </nav>
          <div className="border-t border-line px-5 py-5 text-[11px] uppercase tracking-[0.2em] text-ink-muted">Make space for beautiful living.</div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
