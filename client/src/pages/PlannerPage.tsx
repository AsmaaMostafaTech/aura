import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Undo2, Redo2, Trash2, Copy, RotateCw, ZoomIn, ZoomOut, Maximize, Save, FolderOpen, ShoppingBag, Grid3x3, Box, X, Plus, Search, ChevronRight } from 'lucide-react';
import type { PlannerItem, PlannerRoom, ModelKey, RoomKey, RoomTemplate, ProductSummary } from '@shared/types';
import { MODEL_FOOTPRINT, PLANNER_TEMPLATES } from '@shared/constants';
import { productsApi, designsApi } from '@/services';
import { cn, formatPrice } from '@/lib/utils';
import { useMediaQuery } from '@/hooks';
import { Button, Input, Select, Swatch, EmptyState, Spinner, ConfirmDialog, Modal, useToast, Tip } from '@/components/ui';
import { useAuthStore } from '@/store/auth';
import { Furniture } from '@/components/three/models';
import { woodTexture } from '@/components/three/textures';
import { DEFAULT_ROOM, DECOR_KEYS, FLOOR_MATERIALS, FURNITURE_ZONES, PLAN_COLORS, PLAN_MATERIALS, ROOM_TYPES, clampToRoom, itemScale, itemsFromTemplate, makeItem, overlaps, planThumbnail, svgToDataUrl, templateByKey, type PlannerState } from '@/components/planner/plannerLib';
import { useAddToCart } from '@/components/product/ProductCard';

const HISTORY_LIMIT = 60;

export default function PlannerPage() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const qc = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const [state, setState] = useState<PlannerState>(() => {
    const saved = typeof window !== 'undefined' ? localStorage.getItem('aura-plan') : null;
    const tpl = templateByKey(params.get('template'));
    if (tpl) return { name: tpl.name, roomType: tpl.roomType, templateKey: tpl.key, room: { ...tpl.room }, items: itemsFromTemplate(tpl) };
    if (saved) {
      try {
        return JSON.parse(saved) as PlannerState;
      } catch {
        /* ignore */
      }
    }
    return { name: 'Untitled room', roomType: 'living', templateKey: 'modern-living', room: { ...DEFAULT_ROOM }, items: itemsFromTemplate(PLANNER_TEMPLATES[0]!) };
  });
  const [history, setHistory] = useState<PlannerState[]>([]);
  const [future, setFuture] = useState<PlannerState[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [view, setView] = useState<'2d' | '3d'>('2d');
  const [catalogQuery, setCatalogQuery] = useState('');
  const [openOpen, setOpenOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [designId, setDesignId] = useState<string | null>(params.get('design'));
  const isMobile = useMediaQuery('(max-width: 1023px)');
  const stateRef = useRef(state);
  stateRef.current = state;
  const loadedDesignIdRef = useRef<string | null>(null);

  const pushHistory = useCallback((prev: PlannerState) => {
    setHistory((h) => [...h.slice(-HISTORY_LIMIT + 1), prev]);
    setFuture([]);
  }, []);

  const commit = useCallback((next: PlannerState | ((s: PlannerState) => PlannerState)) => {
    const prev = stateRef.current;
    const n = typeof next === 'function' ? next(prev) : next;
    stateRef.current = n;
    setHistory((h) => [...h.slice(-HISTORY_LIMIT + 1), prev]);
    setFuture([]);
    setState(n);
  }, []);
  const undo = () => {
    if (!history.length) return;
    const prev = history[history.length - 1];
    if (!prev) return;
    setFuture((f) => [state, ...f]);
    setHistory((h) => h.slice(0, -1));
    setState(prev);
  };
  const redo = () => {
    if (!future.length) return;
    const next = future[0];
    if (!next) return;
    setHistory((h) => [...h, state]);
    setFuture((f) => f.slice(1));
    setState(next);
  };

  useEffect(() => {
    localStorage.setItem('aura-plan', JSON.stringify(state));
  }, [state]);

  const updateItem = (id: string, patch: Partial<PlannerItem>, record = true) => {
    const apply = (s: PlannerState) => ({ ...s, items: s.items.map((i) => (i.id === id ? clampToRoom({ ...i, ...patch }, s.room) : i)) });
    if (record) commit(apply);
    else setState(apply);
  };
  const removeItem = (id: string) => {
    commit((s) => ({ ...s, items: s.items.filter((i) => i.id !== id) }));
    setSelectedId(null);
  };
  const duplicateItem = (id: string) => {
    const src = state.items.find((i) => i.id === id);
    if (!src || state.items.length >= 60) return;
    const copy = clampToRoom({ ...src, id: `${src.id}-copy-${Date.now()}`, x: src.x + 0.4, y: src.y + 0.4 }, state.room);
    commit((s) => ({ ...s, items: [...s.items, copy] }));
    setSelectedId(copy.id);
  };
  const addItem = (modelKey: ModelKey, partial: Partial<PlannerItem> = {}) => {
    if (state.items.length >= 60) {
      toast({ title: 'Room is full', description: 'Up to 60 pieces per design.', kind: 'error' });
      return;
    }
    const item = clampToRoom(makeItem(modelKey, { x: state.room.width / 2 + (Math.random() - 0.5) * 0.6, y: state.room.depth / 2 + (Math.random() - 0.5) * 0.6, ...partial }), state.room);
    commit((s) => ({ ...s, items: [...s.items, item] }));
    setSelectedId(item.id);
  };
  const addProduct = (p: ProductSummary) => {
    addItem(p.modelKey, { productId: p.id, name: p.name });
    toast({ title: `${p.name} placed`, description: 'Drag it into position on the plan.', kind: 'success' });
  };
  const loadTemplate = (t: RoomTemplate) => {
    commit({ name: t.name, roomType: t.roomType, templateKey: t.key, room: { ...t.room }, items: itemsFromTemplate(t) });
    setSelectedId(null);
    setDesignId(null);
  };
  const clearRoom = () => {
    commit((s) => ({ ...s, items: [] }));
    setSelectedId(null);
    setDeleteOpen(false);
  };

  // Load a saved design or a product from the URL once
  const { data: savedDesign } = useQuery({ queryKey: ['design', designId], queryFn: () => designsApi.get(designId!), enabled: !!designId && !!user, staleTime: 0 });
  useEffect(() => {
    if (savedDesign && loadedDesignIdRef.current !== savedDesign.id) {
      loadedDesignIdRef.current = savedDesign.id;
      setState({ name: savedDesign.name, roomType: savedDesign.roomType, templateKey: savedDesign.templateKey, room: savedDesign.room, items: savedDesign.items });
    }
  }, [savedDesign]);
  const productSlug = params.get('product');
  const { data: productToAdd } = useQuery({ queryKey: ['product', productSlug], queryFn: () => productsApi.detail(productSlug!), enabled: !!productSlug, staleTime: 0 });
  useEffect(() => {
    if (productToAdd && !params.get('added')) {
      addItem(productToAdd.modelKey, { productId: productToAdd.id, name: productToAdd.name });
      setParams((p) => { p.set('added', '1'); return p; }, { replace: true });
    }
  }, [productToAdd]); // eslint-disable-line react-hooks/exhaustive-deps

  // Keyboard
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT' || (e.target as HTMLElement)?.tagName === 'TEXTAREA' || (e.target as HTMLElement)?.tagName === 'SELECT') return;
      const sel = state.items.find((i) => i.id === selectedId);
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        e.shiftKey ? redo() : undo();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        redo();
        return;
      }
      if (!sel) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        duplicateItem(sel.id);
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        removeItem(sel.id);
      } else if (e.key.toLowerCase() === 'r') {
        updateItem(sel.id, { rotation: (sel.rotation + 45) % 360 });
      } else if (e.key.startsWith('Arrow')) {
        e.preventDefault();
        const d = e.shiftKey ? 0.25 : 0.05;
        const dx = e.key === 'ArrowLeft' ? -d : e.key === 'ArrowRight' ? d : 0;
        const dy = e.key === 'ArrowUp' ? -d : e.key === 'ArrowDown' ? d : 0;
        updateItem(sel.id, { x: sel.x + dx, y: sel.y + dy }, false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedId, state.items]); // eslint-disable-line react-hooks/exhaustive-deps

  // Save
  const saveMutation = useMutation({
    mutationFn: async () => {
      const thumbnail = await svgToDataUrl(planThumbnail(state));
      const body = { name: state.name, roomType: state.roomType, templateKey: state.templateKey, room: state.room, items: state.items, thumbnail };
      const d = designId ? await designsApi.update(designId, body) : await designsApi.create(body);
      loadedDesignIdRef.current = d.id;
      setDesignId(d.id);
      return d;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['designs'] });
      toast({ title: 'Room saved', description: 'Find it later under Account › Saved designs.', kind: 'success' });
    },
    onError: (e: Error) => toast({ title: 'Could not save', description: e.message, kind: 'error' }),
  });
  const save = () => {
    if (!user) {
      toast({ title: 'Sign in to save your room', description: 'Your plan stays on this device until then.', action: { label: 'Sign in', onClick: () => navigate('/login', { state: { from: '/planner' } }) } });
      return;
    }
    saveMutation.mutate();
  };
  const openSaved = () => {
    if (!user) {
      toast({ title: 'Sign in to open saved rooms', description: 'Sign in to access your saved designs across devices.', action: { label: 'Sign in', onClick: () => navigate('/login', { state: { from: '/planner' } }) } });
      return;
    }
    setOpenOpen(true);
  };
  const { data: savedList, isLoading: savedLoading } = useQuery({ queryKey: ['designs'], queryFn: designsApi.list, enabled: !!user && openOpen });
  const deleteDesign = useMutation({
    mutationFn: (id: string) => designsApi.remove(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['designs'] });
      toast({ title: 'Design deleted' });
    },
  });

  const { data: catalog } = useQuery({ queryKey: ['products', 'planner', state.roomType, catalogQuery], queryFn: () => productsApi.list({ room: state.roomType === 'office' ? 'office' : state.roomType, q: catalogQuery || undefined, pageSize: 48, sort: 'featured' }), staleTime: 60_000 });
  const catalogItems = (catalog?.items ?? []).filter((p) => p.modelKey in MODEL_FOOTPRINT && !DECOR_KEYS.includes(p.modelKey) || ['floorLamp', 'tableLamp', 'pendant', 'rug', 'mirror', 'shelf', 'bench', 'plant', 'vase'].includes(p.modelKey));
  const selected = state.items.find((i) => i.id === selectedId) ?? null;
  const priceMap = usePriceMap(state.items);
  const total = state.items.reduce((n, i) => n + (i.productId ? (priceMap.get(i.productId) ?? 0) : 0), 0);
  const addToCart = useAddToCart();
  const addAllToBag = () => {
    const counts = new Map<string, number>();
    state.items.forEach((i) => {
      if (!i.productId) return;
      counts.set(i.productId, (counts.get(i.productId) ?? 0) + 1);
    });
    counts.forEach((quantity, id) => {
      const p = priceMap.product(id);
      if (p) addToCart({ id: p.id, slug: p.slug, name: p.name, image: p.image, price: p.price, compareAtPrice: p.compareAtPrice, stock: p.stock }, quantity);
    });
  };
  const intersecting = useMemo(() => {
    const set = new Set<string>();
    for (let a = 0; a < state.items.length; a++) for (let b = a + 1; b < state.items.length; b++) if (overlaps(state.items[a]!, state.items[b]!)) set.add(state.items[a]!.id).add(state.items[b]!.id);
    return set;
  }, [state.items]);

  return (
    <div className="flex h-[calc(100svh-2rem)] flex-col overflow-hidden bg-canvas pt-28 lg:pt-36" data-lenis-prevent>
      {/* Top bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-2 lg:px-6">
        <div className="flex items-center gap-3">
          <Input value={state.name} onChange={(e) => setState((s) => ({ ...s, name: e.target.value }))} aria-label="Design name" className="h-10 w-48 font-display text-[20px] sm:w-64" />
          <div className="hidden items-center gap-1 sm:flex">
            <Tip label="Undo · ⌘Z"><IconButton onClick={undo} disabled={!history.length} aria-label="Undo"><Undo2 className="h-4 w-4" strokeWidth={1.5} /></IconButton></Tip>
            <Tip label="Redo · ⌘⇧Z"><IconButton onClick={redo} disabled={!future.length} aria-label="Redo"><Redo2 className="h-4 w-4" strokeWidth={1.5} /></IconButton></Tip>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-2 text-[12px] text-ink-muted">
            <span className="hidden sm:inline">{state.items.length} pieces</span>
            {total > 0 && <span className="font-semibold text-ink tabular">{formatPrice(total)}</span>}
          </div>
          <Button size="sm" variant="outline" onClick={addAllToBag} disabled={total === 0} icon={<ShoppingBag className="h-4 w-4" />}>Add all to bag</Button>
          <Button size="sm" variant="outline" onClick={openSaved} icon={<FolderOpen className="h-4 w-4" />}>Open</Button>
          <Button size="sm" onClick={save} loading={saveMutation.isPending} icon={<Save className="h-4 w-4" />}>{designId ? 'Save' : 'Save design'}</Button>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        {/* Catalog */}
        <aside className="order-2 w-full shrink-0 border-t border-line bg-surface lg:order-1 lg:w-64 lg:border-r lg:border-t-0">
          <div className="flex h-full flex-col">
            <div className="border-b border-line px-4 py-3">
              <div className="eyebrow text-ink-muted">Add furniture</div>
              <div className="relative mt-2">
                <Search className="pointer-events-none absolute left-0 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" strokeWidth={1.5} />
                <input value={catalogQuery} onChange={(e) => setCatalogQuery(e.target.value)} placeholder={`Search ${ROOM_TYPES.find((r) => r.key === state.roomType)?.label.toLowerCase() ?? ''} pieces`} className="h-10 w-full border-b border-line-strong bg-transparent pl-6 text-[13px] outline-none placeholder:text-ink-faint focus:border-ink" />
              </div>
            </div>
            <div className="flex-1 overflow-y-auto px-3 py-3">
              {!catalog ? (
                <Spinner />
              ) : catalogItems.length === 0 ? (
                <EmptyState title="No pieces found" className="py-10" />
              ) : (
                <ul className="grid grid-cols-3 gap-2 lg:grid-cols-2">
                  {catalogItems.slice(0, 30).map((p) => (
                    <li key={p.id}>
                      <button onClick={() => addProduct(p)} className="group w-full text-left" data-cursor="view" data-cursor-label="Add">
                        <div className="aspect-[4/3] overflow-hidden bg-surface-2">
                          <img src={p.image} alt={p.name} loading="lazy" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
                        </div>
                        <div className="mt-1 truncate text-[11px] font-semibold text-ink">{p.name}</div>
                        <div className="text-[10px] text-ink-muted tabular">{formatPrice(p.price)}</div>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <div className="eyebrow mt-5 px-1 text-ink-muted">Decor & props</div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {DECOR_KEYS.map((k) => (
                  <button key={k} onClick={() => addItem(k)} className="border border-line px-2.5 py-1.5 text-[11px] text-ink-soft transition-colors hover:border-ink hover:text-ink">
                    <Plus className="mr-1 inline h-3 w-3" /> {MODEL_FOOTPRINT[k].label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </aside>

        {/* Canvas */}
        <section className="relative order-1 min-h-[320px] flex-1 overflow-hidden lg:order-2">
          {view === '2d' ? <PlanCanvas state={state} selectedId={selectedId} onSelect={setSelectedId} onChange={updateItem} onCommitDrag={pushHistory} intersecting={intersecting} /> : <PlanScene3D state={state} />}
          <div className="absolute left-3 top-3 flex items-center gap-1.5">
            <div className="flex border border-line bg-surface/90 p-0.5 backdrop-blur-sm">
              <button onClick={() => setView('2d')} className={cn('flex h-8 items-center gap-1.5 px-3 text-[11px] font-semibold uppercase tracking-[0.14em]', view === '2d' ? 'bg-ink text-canvas' : 'text-ink-muted')}><Grid3x3 className="h-3.5 w-3.5" /> Plan</button>
              <button onClick={() => setView('3d')} className={cn('flex h-8 items-center gap-1.5 px-3 text-[11px] font-semibold uppercase tracking-[0.14em]', view === '3d' ? 'bg-ink text-canvas' : 'text-ink-muted')}><Box className="h-3.5 w-3.5" /> 3D</button>
            </div>
          </div>
          {view === '3d' && <span className="absolute bottom-3 left-3 border border-line bg-surface/90 px-3 py-1.5 text-[10px] uppercase tracking-[0.16em] text-ink-muted backdrop-blur-sm">Drag to orbit · Scroll to zoom</span>}
          <div className="pointer-events-none absolute right-3 top-3 hidden text-[11px] text-ink-muted sm:block">
            {selected ? <span className="border border-line bg-surface/90 px-3 py-1.5 backdrop-blur-sm">Drag to move · R rotate · ⌘D duplicate · ⌫ delete</span> : <span className="border border-line bg-surface/90 px-3 py-1.5 backdrop-blur-sm">Select a piece to edit · Arrows nudge</span>}
          </div>
        </section>

        {/* Properties */}
        <aside className="order-3 hidden w-72 shrink-0 border-l border-line bg-surface lg:block">
          {selected ? (
            <PropertiesPanel item={selected} onChange={(patch, record) => updateItem(selected.id, patch, record)} onDuplicate={() => duplicateItem(selected.id)} onDelete={() => removeItem(selected.id)} onClose={() => setSelectedId(null)} />
          ) : (
            <RoomSettings state={state} onChange={(patch) => commit((s) => ({ ...s, ...patch }))} onTemplate={loadTemplate} onClear={() => setDeleteOpen(true)} />
          )}
        </aside>
      </div>

      {/* Mobile properties sheet */}
      <Modal open={!!selected && isMobile} onClose={() => setSelectedId(null)} title={selected?.name} size="sm" className="lg:hidden">
        {selected && <PropertiesPanel item={selected} onChange={(patch, record) => updateItem(selected.id, patch, record)} onDuplicate={() => duplicateItem(selected.id)} onDelete={() => removeItem(selected.id)} onClose={() => setSelectedId(null)} bare />}
      </Modal>

      <Modal open={openOpen} onClose={() => setOpenOpen(false)} title="Saved designs" size="md">
        {savedLoading ? <Spinner /> : !savedList?.length ? <EmptyState title="No saved designs yet" description="Save your current room to reopen it any time." /> : (
          <ul className="divide-y divide-line">
            {savedList.map((d) => (
              <li key={d.id} className="flex items-center gap-4 py-3">
                <div className="h-16 w-16 shrink-0 overflow-hidden bg-surface-2">{d.thumbnail ? <img src={d.thumbnail} alt="" className="h-full w-full object-cover" /> : null}</div>
                <button onClick={() => { loadedDesignIdRef.current = null; setDesignId(d.id); qc.invalidateQueries({ queryKey: ['design', d.id] }); setOpenOpen(false); }} className="flex-1 text-left">
                  <div className="font-display text-[19px] text-ink">{d.name}</div>
                  <div className="text-[12px] text-ink-muted">{d.itemCount} pieces · {formatPrice(d.estimatedTotal)}</div>
                </button>
                <IconButton onClick={() => deleteDesign.mutate(d.id)} aria-label="Delete design"><Trash2 className="h-4 w-4" strokeWidth={1.5} /></IconButton>
              </li>
            ))}
          </ul>
        )}
      </Modal>
      <ConfirmDialog open={deleteOpen} title="Clear the room?" description="All pieces will be removed from the plan. This cannot be undone except with Undo." confirmLabel="Clear room" danger onConfirm={clearRoom} onCancel={() => setDeleteOpen(false)} />
    </div>
  );
}

function IconButton({ children, className, ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button {...rest} className={cn('flex h-9 w-9 items-center justify-center text-ink transition-colors hover:bg-ink/5 disabled:opacity-30', className)}>
      {children}
    </button>
  );
}

function usePriceMap(items: PlannerItem[]) {
  const ids = Array.from(new Set(items.map((i) => i.productId).filter(Boolean) as string[]));
  const { data } = useQuery({ queryKey: ['products', 'ids', ids.join(',')], queryFn: () => productsApi.list({ ids: ids.join(','), pageSize: 48 }), enabled: ids.length > 0, staleTime: 60_000 });
  const map = new Map<string, number>((data?.items ?? []).map((p) => [p.id, p.price]));
  const products = new Map<string, ProductSummary>((data?.items ?? []).map((p) => [p.id, p]));
  return Object.assign(map, { product: (id: string) => products.get(id) });
}

// ---------------------------------------------------------------------------
// 2D plan canvas
// ---------------------------------------------------------------------------
function PlanCanvas({ state, selectedId, onSelect, onChange, onCommitDrag, intersecting }: { state: PlannerState; selectedId: string | null; onSelect: (id: string | null) => void; onChange: (id: string, patch: Partial<PlannerItem>, record?: boolean) => void; onCommitDrag: (prev: PlannerState) => void; intersecting: Set<string> }) {
  const { room, items } = state;
  const containerRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 800, h: 600 });
  const [zoom, setZoom] = useState(1);
  const fit = Math.min((size.w - 80) / room.width, (size.h - 80) / room.depth);
  const ppm = Math.max(20, fit * zoom);
  const ox = (size.w - room.width * ppm) / 2;
  const oy = (size.h - room.depth * ppm) / 2;
  const toMetres = (clientX: number, clientY: number) => {
    const r = containerRef.current!.getBoundingClientRect();
    return { x: (clientX - r.left - ox) / ppm, y: (clientY - r.top - oy) / ppm };
  };
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => e && setSize({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const dragRef = useRef<{ id: string; mode: 'move' | 'rotate' | 'resize'; start: { x: number; y: number }; item: PlannerItem; before: PlannerState; changed: boolean } | null>(null);

  const begin = (e: React.PointerEvent, item: PlannerItem, mode: 'move' | 'rotate' | 'resize') => {
    if (e.button !== 0) return;
    e.stopPropagation();
    onSelect(item.id);
    dragRef.current = { id: item.id, mode, start: toMetres(e.clientX, e.clientY), item, before: stateRef.current, changed: false };
    const move = (ev: PointerEvent) => {
      const d = dragRef.current;
      if (!d) return;
      const p = toMetres(ev.clientX, ev.clientY);
      if (d.mode === 'move') {
        const nx = Math.round((d.item.x + p.x - d.start.x) / 0.05) * 0.05;
        const ny = Math.round((d.item.y + p.y - d.start.y) / 0.05) * 0.05;
        if (nx !== d.item.x || ny !== d.item.y) d.changed = true;
        onChange(d.id, { x: nx, y: ny }, false);
      } else if (d.mode === 'rotate') {
        const ang = (Math.atan2(p.y - d.item.y, p.x - d.item.x) * 180) / Math.PI + 90;
        const snapped = ev.shiftKey ? Math.round(ang / 45) * 45 : Math.round(ang / 5) * 5;
        const rot = ((snapped % 360) + 360) % 360;
        if (rot !== d.item.rotation) d.changed = true;
        onChange(d.id, { rotation: rot }, false);
      } else {
        const a = (-d.item.rotation * Math.PI) / 180;
        const dx = p.x - d.item.x;
        const dy = p.y - d.item.y;
        const lx = dx * Math.cos(a) - dy * Math.sin(a);
        const ly = dx * Math.sin(a) + dy * Math.cos(a);
        const f = MODEL_FOOTPRINT[d.item.modelKey];
        const nw = Math.max(f.width * 0.4, Math.min(room.width, Math.round(Math.abs(lx) * 2 * 100) / 100));
        const nd = Math.max(f.depth * 0.4, Math.min(room.depth, Math.round(Math.abs(ly) * 2 * 100) / 100));
        if (nw !== d.item.width || nd !== d.item.depth) d.changed = true;
        onChange(d.id, { width: nw, depth: nd }, false);
      }
    };
    const up = () => {
      const d = dragRef.current;
      dragRef.current = null;
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      if (d?.changed) onCommitDrag(d.before);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };
  const stateRef = useRef(state);
  stateRef.current = state;

  return (
    <div ref={containerRef} className="h-full w-full touch-none select-none overflow-hidden bg-canvas" onWheel={(e) => setZoom((z) => Math.min(2.5, Math.max(0.6, z - e.deltaY * 0.0012)))} onPointerDown={() => onSelect(null)}>
      <svg width={size.w} height={size.h} className="block">
        <defs>
          <pattern id="grid" width={ppm / 2} height={ppm / 2} patternUnits="userSpaceOnUse">
            <path d={`M ${ppm / 2} 0 L 0 0 0 ${ppm / 2}`} fill="none" stroke="var(--line)" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width={size.w} height={size.h} fill="url(#grid)" />
        <rect x={ox} y={oy} width={room.width * ppm} height={room.depth * ppm} fill={room.floorColor} stroke="var(--ink)" strokeWidth={2} />
        <rect x={ox + 6} y={oy + 6} width={room.width * ppm - 12} height={room.depth * ppm - 12} fill="none" stroke="var(--ink)" strokeOpacity={0.12} strokeDasharray="4 4" />
        <text x={ox + (room.width * ppm) / 2} y={oy - 10} textAnchor="middle" className="fill-ink-muted" fontSize={11} fontFamily="Manrope" letterSpacing={1.5}>{room.width.toFixed(1)} m</text>
        <text x={ox - 10} y={oy + (room.depth * ppm) / 2} textAnchor="middle" className="fill-ink-muted" fontSize={11} fontFamily="Manrope" letterSpacing={1.5} transform={`rotate(-90 ${ox - 10} ${oy + (room.depth * ppm) / 2})`}>{room.depth.toFixed(1)} m</text>
        {/* door + window markers */}
        <rect x={ox + 0.3 * ppm} y={oy - 4} width={1.2 * ppm} height={8} fill="var(--canvas)" stroke="var(--ink)" strokeWidth={1.5} />
        <rect x={ox + (room.width - 2.4) * ppm} y={oy - 4} width={2 * ppm} height={8} fill="var(--surface-2)" stroke="var(--ink)" strokeWidth={1.5} />
        {items.map((item) => {
          const sel = item.id === selectedId;
          const w = item.width * ppm;
          const d = item.depth * ppm;
          const fill = item.modelKey === 'rug' ? (item.zones.body?.hex ?? '#D9CDBC') : item.modelKey === 'plant' ? '#7E7F64' : item.modelKey === 'art' || item.modelKey === 'mirror' ? (item.zones.frame?.hex ?? '#A58B68') : (item.zones.upholstery?.hex ?? item.zones.top?.hex ?? item.zones.body?.hex ?? item.zones.shade?.hex ?? (item.modelKey.includes('Lamp') || item.modelKey === 'pendant' ? '#F2E9DA' : '#C8A97E'));
          return (
            <g key={item.id} transform={`translate(${ox + item.x * ppm} ${oy + item.y * ppm}) rotate(${item.rotation})`} onPointerDown={(e) => begin(e, item, 'move')} className="cursor-move" style={{ touchAction: 'none' }}>
              {item.modelKey === 'rug' && <rect x={-w / 2} y={-d / 2} width={w} height={d} rx={3} fill={fill} opacity={0.85} stroke="var(--ink)" strokeOpacity={0.3} strokeDasharray="6 4" />}
              {item.modelKey === 'plant' && <><circle r={w / 2} fill={fill} opacity={0.9} /><circle r={w / 4} fill="#EFE8DC" /></>}
              {item.modelKey !== 'rug' && item.modelKey !== 'plant' && (
                <rect x={-w / 2} y={-d / 2} width={w} height={d} rx={item.modelKey === 'sofa' || item.modelKey === 'armchair' || item.modelKey === 'bed' || item.modelKey === 'cushion' || item.modelKey === 'bench' ? 5 : 2} fill={fill} stroke={sel ? 'var(--ink)' : intersecting.has(item.id) ? '#b5543d' : 'var(--ink)'} strokeOpacity={sel ? 1 : intersecting.has(item.id) ? 0.9 : 0.45} strokeWidth={sel ? 2 : 1} strokeDasharray={intersecting.has(item.id) && !sel ? '4 3' : undefined} />
              )}
              {(item.modelKey === 'sofa' || item.modelKey === 'diningTable' || item.modelKey === 'bed') && <rect x={-w / 2 + 4} y={-d / 2 + 4} width={w - 8} height={Math.min(10, d / 4)} fill="var(--ink)" opacity={0.12} />}
              <text y={1} textAnchor="middle" dominantBaseline="middle" fontSize={Math.min(11, Math.max(8, ppm * 0.09))} fontFamily="Manrope" fontWeight={600} fill="var(--ink)" opacity={0.75} transform={`rotate(${-item.rotation})`} pointerEvents="none">
                {item.name.length > 14 ? `${item.name.slice(0, 13)}…` : item.name}
              </text>
              {sel && (
                <g pointerEvents="none">
                  <line x1={0} y1={-d / 2} x2={0} y2={-d / 2 - 26} stroke="var(--ink)" strokeWidth={1} />
                  <circle cx={0} cy={-d / 2 - 26} r={7} fill="var(--ink)" />
                  {([[-1, -1], [1, -1], [-1, 1], [1, 1]] as const).map(([sx, sy]) => (
                    <rect key={`${sx}${sy}`} x={sx * (w / 2) - 5} y={sy * (d / 2) - 5} width={10} height={10} fill="var(--canvas)" stroke="var(--ink)" strokeWidth={1.5} />
                  ))}
                </g>
              )}
              {sel && <circle cx={0} cy={-d / 2 - 26} r={14} fill="transparent" style={{ cursor: 'grab' }} onPointerDown={(e) => begin(e, item, 'rotate')} />}
              {sel && ([[-1, -1], [1, -1], [-1, 1], [1, 1]] as const).map(([sx, sy]) => (
                <rect key={`h${sx}${sy}`} x={sx * (w / 2) - 9} y={sy * (d / 2) - 9} width={18} height={18} fill="transparent" style={{ cursor: 'nwse-resize' }} onPointerDown={(e) => begin(e, item, 'resize')} />
              ))}
            </g>
          );
        })}
      </svg>
      <div className="absolute bottom-3 left-3 flex flex-col gap-1 border border-line bg-surface/90 p-1 backdrop-blur-sm">
        <IconButton onClick={() => setZoom((z) => Math.min(2.5, z + 0.2))} aria-label="Zoom in"><ZoomIn className="h-4 w-4" strokeWidth={1.5} /></IconButton>
        <IconButton onClick={() => setZoom(1)} aria-label="Fit"><Maximize className="h-4 w-4" strokeWidth={1.5} /></IconButton>
        <IconButton onClick={() => setZoom((z) => Math.max(0.6, z - 0.2))} aria-label="Zoom out"><ZoomOut className="h-4 w-4" strokeWidth={1.5} /></IconButton>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 3D preview
// ---------------------------------------------------------------------------
function PlanScene3D({ state }: { state: PlannerState }) {
  const { room, items } = state;
  return (
    <div className="h-full w-full">
      <Canvas shadows dpr={[1, 1.5]} camera={{ position: [room.width * 1.05, room.depth * 1.25 + 2.2, room.depth * 1.7], fov: 40 }}>
        <ambientLight intensity={0.8} color="#fff6ea" />
        <hemisphereLight args={['#fff7ea', '#c9bba8', 0.6]} />
        <directionalLight position={[6, 7, 4]} intensity={2} color="#fff1dc" castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} shadow-normalBias={0.03} shadow-camera-left={-7} shadow-camera-right={7} shadow-camera-top={7} shadow-camera-bottom={-7} shadow-camera-near={0.5} shadow-camera-far={24} />
        <PlanRoomShell room={room} />
        {items.map((item) => (
          <Furniture key={item.id} modelKey={item.modelKey} zones={item.zones} scale={itemScale(item)} rotation={(-item.rotation * Math.PI) / 180} position={[item.x, 0, item.y]} lit={item.modelKey.includes('Lamp') || item.modelKey === 'pendant'} simple />
        ))}
        <OrbitControls target={[room.width / 2, 0.5, room.depth / 2]} enablePan={false} enableDamping minDistance={2} maxDistance={16} minPolarAngle={0.3} maxPolarAngle={Math.PI / 2 - 0.08} />
      </Canvas>
    </div>
  );
}

function PlanWall({ position, rotation, size, color, hideWhen }: { position: [number, number, number]; rotation: [number, number, number]; size: [number, number]; color: string; hideWhen: (cam: THREE.Vector3) => boolean }) {
  const ref = useRef<THREE.Mesh>(null);
  useFrame(({ camera }) => {
    if (ref.current) ref.current.visible = !hideWhen(camera.position);
  });
  return (
    <mesh ref={ref} position={position} rotation={rotation} receiveShadow>
      <planeGeometry args={size} />
      <meshStandardMaterial color={color} roughness={0.96} side={THREE.DoubleSide} />
    </mesh>
  );
}

function PlanCeiling({ width, depth, color }: { width: number; depth: number; color: string }) {
  const ref = useRef<THREE.Mesh>(null);
  useFrame(({ camera }) => {
    if (ref.current) ref.current.visible = camera.position.y < 2.65;
  });
  return (
    <mesh ref={ref} position={[width / 2, 2.7, depth / 2]} rotation={[Math.PI / 2, 0, 0]}>
      <planeGeometry args={[width, depth]} />
      <meshStandardMaterial color={color} roughness={1} side={THREE.DoubleSide} />
    </mesh>
  );
}

function PlanRoomShell({ room }: { room: PlannerRoom }) {
  const isWood = room.floorMaterial !== 'stone' && room.floorMaterial !== 'concrete';
  const tex = useMemo(() => (isWood ? woodTexture(room.floorColor, 10, 5) : undefined), [isWood, room.floorColor]);
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[room.width / 2, 0, room.depth / 2]} receiveShadow>
        <planeGeometry args={[room.width, room.depth]} />
        <meshStandardMaterial map={tex} roughness={isWood ? 0.55 : 0.9} color={isWood ? '#ffffff' : room.floorColor} />
      </mesh>
      <PlanWall position={[room.width / 2, 1.35, 0]} rotation={[0, 0, 0]} size={[room.width, 2.7]} color={room.wallColor} hideWhen={(c) => c.z < 0} />
      <PlanWall position={[0, 1.35, room.depth / 2]} rotation={[0, Math.PI / 2, 0]} size={[room.depth, 2.7]} color={room.wallColor} hideWhen={(c) => c.x < 0} />
      <PlanWall position={[room.width, 1.35, room.depth / 2]} rotation={[0, -Math.PI / 2, 0]} size={[room.depth, 2.7]} color={room.wallColor} hideWhen={(c) => c.x > room.width} />
      <PlanWall position={[room.width / 2, 1.35, room.depth]} rotation={[0, Math.PI, 0]} size={[room.width, 2.7]} color={room.wallColor} hideWhen={(c) => c.z > room.depth} />
      <PlanCeiling width={room.width} depth={room.depth} color={room.wallColor} />
    </group>
  );
}

// ---------------------------------------------------------------------------
// Properties & room settings
// ---------------------------------------------------------------------------
function PropertiesPanel({ item, onChange, onDuplicate, onDelete, onClose, bare }: { item: PlannerItem; onChange: (patch: Partial<PlannerItem>, record?: boolean) => void; onDuplicate: () => void; onDelete: () => void; onClose: () => void; bare?: boolean }) {
  const zones = FURNITURE_ZONES[item.modelKey];
  const [w, setW] = useState(String(item.width));
  const [dp, setD] = useState(String(item.depth));
  useEffect(() => {
    setW(String(item.width));
    setD(String(item.depth));
  }, [item.width, item.depth]);
  return (
    <div className={cn('flex flex-col', !bare && 'h-full')}>
      <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
        <div>
          <div className="eyebrow text-ink-muted">{MODEL_FOOTPRINT[item.modelKey].label}</div>
          <Input value={item.name} onChange={(e) => onChange({ name: e.target.value }, false)} aria-label="Piece name" className="h-9 font-display text-[20px]" />
        </div>
        {!bare && <IconButton onClick={onClose} aria-label="Close"><X className="h-4 w-4" /></IconButton>}
      </div>
      <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
        <div className="grid grid-cols-2 gap-3">
          <Input label="Width (m)" type="number" step={0.05} min={0.1} value={w} onChange={(e) => setW(e.target.value)} onBlur={() => { const v = parseFloat(w); if (v > 0) onChange({ width: Math.max(0.1, v) }); }} />
          <Input label="Depth (m)" type="number" step={0.05} min={0.1} value={dp} onChange={(e) => setD(e.target.value)} onBlur={() => { const v = parseFloat(dp); if (v > 0) onChange({ depth: Math.max(0.1, v) }); }} />
        </div>
        <div>
          <div className="mb-2 flex items-center justify-between"><span className="eyebrow text-ink-muted">Rotation</span><span className="text-[12px] text-ink-soft tabular">{item.rotation}°</span></div>
          <div className="flex items-center gap-2">
            <input type="range" min={0} max={360} step={5} value={item.rotation} onChange={(e) => onChange({ rotation: Number(e.target.value) }, false)} onMouseUp={() => onChange({ rotation: item.rotation })} className="flex-1" aria-label="Rotation" />
            <IconButton onClick={() => onChange({ rotation: (item.rotation + 45) % 360 })} aria-label="Rotate 45°"><RotateCw className="h-4 w-4" strokeWidth={1.5} /></IconButton>
          </div>
        </div>
        {zones.map((zone) => (
          <div key={zone}>
            <div className="mb-2 flex items-center justify-between"><span className="eyebrow text-ink-muted">{zone === 'upholstery' ? 'Upholstery colour' : zone === 'legs' ? 'Frame / legs' : zone === 'top' ? 'Top' : zone === 'shade' ? 'Shade' : zone === 'body' ? 'Colour' : zone === 'linen' ? 'Bedding' : zone === 'pot' ? 'Pot' : 'Frame'}</span></div>
            <div className="flex flex-wrap gap-1.5">
              {PLAN_COLORS.map((c) => (
                <Swatch key={c.hex} hex={c.hex} label={c.label} size={24} selected={item.zones[zone]?.hex === c.hex} onClick={() => onChange({ zones: { ...item.zones, [zone]: { ...item.zones[zone], hex: c.hex } } })} />
              ))}
            </div>
            {(zone !== 'body' || item.modelKey === 'sideboard' || item.modelKey === 'nightstand' || item.modelKey === 'shelf' || item.modelKey === 'vase' || item.modelKey === 'bowl') && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {PLAN_MATERIALS.filter((m) => !(zone === 'shade' && ['boucle', 'linen', 'leather', 'wool'].includes(m.key))).map((m) => (
                  <button key={m.key} onClick={() => onChange({ zones: { ...item.zones, [zone]: { ...item.zones[zone], material: m.key } } })} className={cn('border px-2.5 py-1 text-[11px] transition-colors', item.zones[zone]?.material === m.key ? 'border-ink bg-ink text-canvas' : 'border-line text-ink-soft hover:border-ink')}>{m.label}</button>
                ))}
              </div>
            )}
          </div>
        ))}
        {zones.length === 0 && <p className="text-[13px] text-ink-muted">This prop has no customisable materials.</p>}
      </div>
      <div className="flex gap-2 border-t border-line px-5 py-4">
        <Button variant="outline" size="sm" full onClick={onDuplicate} icon={<Copy className="h-4 w-4" />}>Duplicate</Button>
        <Button variant="danger" size="sm" onClick={onDelete} icon={<Trash2 className="h-4 w-4" />}>Delete</Button>
      </div>
    </div>
  );
}

function RoomSettings({ state, onChange, onTemplate, onClear }: { state: PlannerState; onChange: (patch: Partial<PlannerState>) => void; onTemplate: (t: RoomTemplate) => void; onClear: () => void }) {
  const { room } = state;
  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-line px-5 py-4">
        <div className="eyebrow text-ink-muted">Room settings</div>
      </div>
      <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
        <Select label="Room type" value={state.roomType} onChange={(e) => onChange({ roomType: e.target.value as RoomKey })} options={ROOM_TYPES.map((r) => ({ value: r.key, label: r.label }))} />
        <div>
          <div className="eyebrow mb-2 text-ink-muted">Templates</div>
          <div className="flex flex-col gap-1.5">
            {PLANNER_TEMPLATES.map((t) => (
              <button key={t.key} onClick={() => onTemplate(t)} className={cn('flex items-center justify-between border px-3 py-2 text-left text-[12px] transition-colors', state.templateKey === t.key ? 'border-ink bg-ink text-canvas' : 'border-line text-ink-soft hover:border-ink')}>
                <span>{t.name}</span>
                <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.5} />
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Input label="Width (m)" type="number" step={0.1} min={2} max={12} value={room.width} onChange={(e) => { const nextRoom = { ...room, width: Math.min(12, Math.max(2, Number(e.target.value) || 2)) }; onChange({ room: nextRoom, items: state.items.map((i) => clampToRoom(i, nextRoom)) }); }} />
          <Input label="Depth (m)" type="number" step={0.1} min={2} max={12} value={room.depth} onChange={(e) => { const nextRoom = { ...room, depth: Math.min(12, Math.max(2, Number(e.target.value) || 2)) }; onChange({ room: nextRoom, items: state.items.map((i) => clampToRoom(i, nextRoom)) }); }} />
        </div>
        <div>
          <div className="eyebrow mb-2 text-ink-muted">Floor material</div>
          <div className="flex flex-wrap gap-1.5">
            {FLOOR_MATERIALS.map((m) => (
              <button key={m.key} onClick={() => onChange({ room: { ...room, floorMaterial: m.key, floorColor: m.key === 'walnut' ? '#5C4632' : m.key === 'ash' ? '#D9C9AE' : m.key === 'stone' ? '#CFC9BE' : m.key === 'concrete' ? '#B9B5AE' : '#C7A983' } })} className={cn('border px-2.5 py-1 text-[11px]', room.floorMaterial === m.key ? 'border-ink bg-ink text-canvas' : 'border-line text-ink-soft hover:border-ink')}>{m.label}</button>
            ))}
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {['#C7A983', '#D9C9AE', '#5C4632', '#8E7659', '#CFC9BE', '#B9B5AE', '#E9E1D3'].map((hex) => (
              <Swatch key={hex} hex={hex} label="Floor colour" size={24} selected={room.floorColor.toLowerCase() === hex.toLowerCase()} onClick={() => onChange({ room: { ...room, floorColor: hex } })} />
            ))}
            <label className="relative flex h-6 w-6 items-center justify-center overflow-hidden rounded-full border border-line-strong text-[10px] text-ink-muted" title="Custom floor colour">+<input type="color" value={room.floorColor} onChange={(e) => onChange({ room: { ...room, floorColor: e.target.value } })} className="absolute inset-0 cursor-pointer opacity-0" aria-label="Custom floor colour" /></label>
          </div>
        </div>
        <div>
          <div className="eyebrow mb-2 text-ink-muted">Wall colour</div>
          <div className="flex flex-wrap gap-1.5">
            {['#F7F4EE', '#F1EBE1', '#E8DFD2', '#D7C8B2', '#C9BBA8', '#B9BBA6', '#302820'].map((hex) => (
              <Swatch key={hex} hex={hex} label="Wall colour" size={24} selected={room.wallColor.toLowerCase() === hex.toLowerCase()} onClick={() => onChange({ room: { ...room, wallColor: hex } })} />
            ))}
            <label className="relative flex h-6 w-6 items-center justify-center overflow-hidden rounded-full border border-line-strong text-[10px] text-ink-muted" title="Custom wall colour">+<input type="color" value={room.wallColor} onChange={(e) => onChange({ room: { ...room, wallColor: e.target.value } })} className="absolute inset-0 cursor-pointer opacity-0" aria-label="Custom wall colour" /></label>
          </div>
        </div>
      </div>
      <div className="border-t border-line px-5 py-4">
        <Button variant="outline" size="sm" full onClick={onClear} icon={<Trash2 className="h-4 w-4" />}>Clear room</Button>
      </div>
    </div>
  );
}
