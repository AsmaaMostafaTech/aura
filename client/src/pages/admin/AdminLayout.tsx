import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { BarChart3, Bell, Boxes, Layers, LayoutDashboard, LogOut, Menu, MessageSquare, Moon, Package, Search, ShoppingBag, Sofa, Store, Sun, Tag, Users, X } from 'lucide-react';
import { cn, initials } from '@/lib/utils';
import { Drawer, Segmented } from '@/components/ui';
import { useAuthStore } from '@/store/auth';
import { useThemeStore } from '@/store/theme';
import { ROLE_LABELS } from '@/components/admin/lib';
import { useUrlState } from '@/components/admin/useUrlState';
import { AdminLiveContext, useAdminLive } from './socket';

interface NavItem { to: string; label: string; icon: ReactNode; end?: boolean }
const NAV: { title: string; items: NavItem[] }[] = [
  { title: 'Overview', items: [
    { to: '/admin', label: 'Overview', icon: <LayoutDashboard className="h-4 w-4" strokeWidth={1.5} />, end: true },
    { to: '/admin/analytics', label: 'Analytics', icon: <BarChart3 className="h-4 w-4" strokeWidth={1.5} /> },
  ] },
  { title: 'Catalogue', items: [
    { to: '/admin/products', label: 'Products', icon: <Package className="h-4 w-4" strokeWidth={1.5} /> },
    { to: '/admin/categories', label: 'Categories', icon: <Layers className="h-4 w-4" strokeWidth={1.5} /> },
    { to: '/admin/inventory', label: 'Inventory', icon: <Boxes className="h-4 w-4" strokeWidth={1.5} /> },
    { to: '/admin/rooms', label: 'Rooms', icon: <Sofa className="h-4 w-4" strokeWidth={1.5} /> },
    { to: '/admin/discounts', label: 'Discounts', icon: <Tag className="h-4 w-4" strokeWidth={1.5} /> },
  ] },
  { title: 'Commerce', items: [
    { to: '/admin/orders', label: 'Orders', icon: <ShoppingBag className="h-4 w-4" strokeWidth={1.5} /> },
    { to: '/admin/customers', label: 'Customers', icon: <Users className="h-4 w-4" strokeWidth={1.5} /> },
    { to: '/admin/reviews', label: 'Reviews', icon: <MessageSquare className="h-4 w-4" strokeWidth={1.5} /> },
  ] },
];

function pageTitle(path: string): { eyebrow: string; title: string } {
  const p = path.replace(/\/+$/, '').replace(/^\/admin/, '') || '/';
  const map: Record<string, [string, string]> = {
    '/': ['Overview', 'Studio overview'], '/analytics': ['Overview', 'Analytics'], '/products': ['Catalogue', 'Products'], '/products/new': ['Catalogue', 'New product'],
    '/categories': ['Catalogue', 'Categories'], '/inventory': ['Catalogue', 'Inventory'], '/rooms': ['Catalogue', 'Rooms'], '/rooms/new': ['Catalogue', 'New room'],
    '/discounts': ['Catalogue', 'Discounts'], '/orders': ['Commerce', 'Orders'], '/customers': ['Commerce', 'Customers'], '/reviews': ['Commerce', 'Reviews'],
  };
  if (map[p]) { const [e, t] = map[p]; return { eyebrow: e, title: t }; }
  if (/^\/products\/[^/]+\/edit$/.test(p)) return { eyebrow: 'Catalogue', title: 'Edit product' };
  if (/^\/rooms\/[^/]+\/edit$/.test(p)) return { eyebrow: 'Catalogue', title: 'Edit room' };
  if (/^\/orders\/[^/]+$/.test(p)) return { eyebrow: 'Commerce', title: 'Order detail' };
  return { eyebrow: 'Back office', title: 'Not found' };
}

function searchTarget(path: string): { to: string; placeholder: string } {
  if (path.startsWith('/admin/orders')) return { to: '/admin/orders', placeholder: 'Search orders…' };
  if (path.startsWith('/admin/customers')) return { to: '/admin/customers', placeholder: 'Search customers…' };
  if (path.startsWith('/admin/reviews')) return { to: '/admin/reviews', placeholder: 'Search reviews…' };
  return { to: '/admin/products', placeholder: 'Search products…' };
}

function Wordmark() {
  return <span className="font-display text-[20px] tracking-[0.32em] text-ink">AURA</span>;
}

function SidebarNav({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav className="flex-1 overflow-y-auto px-3 py-6" aria-label="Admin">
      {NAV.map((group) => (
        <div key={group.title} className="mb-6">
          <div className="eyebrow mb-2 px-3 text-ink-faint">{group.title}</div>
          <ul className="space-y-0.5">
            {group.items.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end={item.end}
                  onClick={onNavigate}
                  className={({ isActive }) =>
                    cn('relative flex h-10 items-center gap-3 px-3 text-[13px] font-medium transition-colors', isActive ? 'bg-surface-2 text-ink' : 'text-ink-muted hover:bg-surface-2/50 hover:text-ink')
                  }
                >
                  {({ isActive }) => (
                    <>
                      {isActive && <span aria-hidden className="absolute inset-y-0 left-0 w-0.5 bg-accent" />}
                      <span className={cn('shrink-0', isActive ? 'text-accent' : '')}>{item.icon}</span>
                      {item.label}
                    </>
                  )}
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function SidebarFooter({ onNavigate }: { onNavigate?: () => void }) {
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const navigate = useNavigate();
  return (
    <div className="border-t border-line p-4">
      <div className="flex items-center gap-3">
        <span className="flex h-9 w-9 items-center justify-center rounded-full border border-line-strong text-[11px] font-bold tracking-[0.08em] text-ink">{initials(user?.name ?? 'A')}</span>
        <div className="min-w-0">
          <p className="truncate text-[13px] font-semibold text-ink">{user?.name}</p>
          <p className="eyebrow text-ink-muted">{user ? ROLE_LABELS[user.role] : ''}</p>
        </div>
      </div>
      <div className="mt-4 flex flex-col gap-1">
        <NavLink to="/" onClick={onNavigate} className="flex h-9 items-center gap-2 px-2 text-[12px] font-semibold uppercase tracking-[0.12em] text-ink-muted transition-colors hover:text-ink">
          <Store className="h-4 w-4" strokeWidth={1.5} /> Back to store
        </NavLink>
        <button type="button" onClick={() => void logout().then(() => navigate('/'))} className="flex h-9 items-center gap-2 px-2 text-left text-[12px] font-semibold uppercase tracking-[0.12em] text-ink-muted transition-colors hover:text-ink">
          <LogOut className="h-4 w-4" strokeWidth={1.5} /> Sign out
        </button>
      </div>
    </div>
  );
}

/** Back-office shell: fixed `w-60` sidebar, sticky top bar, canvas content area. */
export function AdminLayout({ children }: { children: ReactNode }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { params, getNumber, update } = useUrlState();
  const live = useAdminLive();
  const { newOrders, clearNewOrders } = live;
  const { theme, toggle } = useThemeStore();
  const [navOpen, setNavOpen] = useState(false);
  const target = useMemo(() => searchTarget(location.pathname), [location.pathname]);
  const [term, setTerm] = useState(params.get('q') ?? '');
  const [rangeOpen, setRangeOpen] = useState(false);

  const path = location.pathname.replace(/\/+$/, '');
  const isOverview = path === '/admin';
  const isAnalytics = path === '/admin/analytics';
  const title = pageTitle(path);
  const days = getNumber('days', 30);
  const rangeOptions = (isAnalytics ? [7, 30, 90, 180] : [7, 30, 90]).map((d) => ({ value: String(d), label: `${d}d` }));

  useEffect(() => { setTerm(params.get('q') ?? ''); }, [location.pathname, params]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (path === '/admin/orders') clearNewOrders(); }, [path, clearNewOrders]);
  useEffect(() => { setNavOpen(false); }, [location.pathname]);

  const onSearch = (e: FormEvent) => {
    e.preventDefault();
    navigate(`${target.to}${term.trim() ? `?q=${encodeURIComponent(term.trim())}` : ''}`);
  };

  const badge = newOrders.length;

  return (
    <AdminLiveContext.Provider value={live}>
      <div className="min-h-screen bg-canvas text-ink">
        <aside className="fixed inset-y-0 left-0 z-40 hidden w-60 flex-col border-r border-line bg-surface lg:flex">
          <div className="flex h-16 items-center border-b border-line px-5"><Wordmark /></div>
          <SidebarNav />
          <SidebarFooter />
        </aside>

        <div className="lg:pl-60">
          <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-line bg-canvas/85 px-4 backdrop-blur-md sm:px-6 lg:px-10">
            <button type="button" onClick={() => setNavOpen(true)} className="flex h-10 w-10 items-center justify-center text-ink lg:hidden" aria-label="Open menu"><Menu className="h-5 w-5" strokeWidth={1.5} /></button>
            <div className="min-w-0 flex-1">
              <div className="eyebrow truncate text-ink-muted">{title.eyebrow}</div>
              <h2 className="truncate font-display text-[20px] leading-tight text-ink">{title.title}</h2>
            </div>
            {(isOverview || isAnalytics) && (
              <div className="hidden items-center sm:flex" onBlur={() => setRangeOpen(false)}>
                <Segmented size="sm" options={rangeOptions} value={String(days)} onChange={(v) => update({ days: v === '30' ? null : v })} />
              </div>
            )}
            <form onSubmit={onSearch} role="search" className="relative hidden w-64 md:block">
              <Search className="pointer-events-none absolute left-0 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" strokeWidth={1.5} />
              <input
                value={term}
                onChange={(e) => setTerm(e.target.value)}
                placeholder={target.placeholder}
                aria-label="Search"
                className="h-10 w-full border-b border-line-strong bg-transparent pl-7 pr-8 text-[13px] text-ink outline-none transition-colors placeholder:text-ink-faint focus:border-ink"
              />
              {term && (
                <button type="button" onClick={() => setTerm('')} className="absolute right-0 top-1/2 -translate-y-1/2 text-ink-muted hover:text-ink" aria-label="Clear search"><X className="h-3.5 w-3.5" strokeWidth={1.5} /></button>
              )}
            </form>
            <button type="button" onClick={toggle} className="flex h-10 w-10 items-center justify-center text-ink transition-opacity hover:opacity-60" aria-label="Toggle theme">
              {theme === 'dark' ? <Sun className="h-[18px] w-[18px]" strokeWidth={1.5} /> : <Moon className="h-[18px] w-[18px]" strokeWidth={1.5} />}
            </button>
            <button type="button" onClick={() => { clearNewOrders(); navigate('/admin/orders'); }} className="relative flex h-10 w-10 items-center justify-center text-ink transition-opacity hover:opacity-60" aria-label={`Notifications${badge ? `, ${badge} new orders` : ''}`}>
              <Bell className="h-[18px] w-[18px]" strokeWidth={1.5} />
              {badge > 0 && <span className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[9px] font-bold text-accent-ink tabular">{badge > 9 ? '9+' : badge}</span>}
              {live.connected && <span className="absolute right-2 bottom-2 h-1.5 w-1.5 rounded-full bg-success" aria-hidden />}
            </button>
          </header>

          <main className="mx-auto w-full max-w-[1500px] p-6 lg:p-10">
            <motion.div key={location.pathname} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}>
              {children}
            </motion.div>
          </main>
        </div>

        <Drawer open={navOpen} onClose={() => setNavOpen(false)} width="max-w-60" title={<Wordmark />}>
          <div className="flex h-full flex-col">
            <SidebarNav onNavigate={() => setNavOpen(false)} />
            <SidebarFooter onNavigate={() => setNavOpen(false)} />
          </div>
        </Drawer>
      </div>
    </AdminLiveContext.Provider>
  );
}
