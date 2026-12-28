import { useEffect, useMemo, useRef, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { SlidersHorizontal } from 'lucide-react';
import { MATERIALS, ROOMS, STYLES } from '@shared/constants';
import { ApiError, catalogApi, productsApi } from '@/services';
import { useMediaQuery } from '@/hooks';
import { Button, Drawer, EmptyState, Pagination, Skeleton } from '@/components/ui';
import { ActiveFilterChips, type FilterChip } from '@/components/shop/ActiveFilterChips';
import { CollectionHero } from '@/components/shop/CollectionHero';
import { FilterPanel } from '@/components/shop/FilterPanel';
import { ProductMosaic } from '@/components/shop/ProductMosaic';
import { RecentlyViewedStrip } from '@/components/shop/RecentlyViewedStrip';
import { ShopHeader } from '@/components/shop/ShopHeader';
import { SortSelect } from '@/components/shop/SortSelect';
import { shopFiltersToApi, useShopFilters } from '@/components/shop/useShopFilters';
import NotFoundPage from './NotFoundPage';

/** `lg:` breakpoint — the grid switches to 4 columns and 16 pieces per page. */
const DESKTOP_QUERY = '(min-width: 1024px)';
const dollars = (n: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(n);

type LenisLike = { scrollTo: (target: HTMLElement, options?: { offset?: number; duration?: number }) => void };

/** Scrolls to the grid toolbar (below the fixed announcement bar + navbar). */
function scrollToToolbar(el: HTMLElement | null) {
  if (!el) return;
  const lenis = (window as unknown as { __lenis?: LenisLike }).__lenis;
  if (lenis) lenis.scrollTo(el, { offset: -104, duration: 0.9 });
  else el.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

export default function ShopPage() {
  const { filters, collectionSlug, isCollectionRoute, activeCount, update, clearAll } = useShopFilters();
  const isDesktop = useMediaQuery(DESKTOP_QUERY);
  const pageSize = isDesktop ? 16 : 12;
  const [drawerOpen, setDrawerOpen] = useState(false);
  const toolbarRef = useRef<HTMLDivElement>(null);
  const lastPage = useRef(filters.page);

  const apiFilters = useMemo(() => shopFiltersToApi(filters, pageSize, isCollectionRoute && collectionSlug ? collectionSlug : undefined), [filters, pageSize, isCollectionRoute, collectionSlug]);

  // keepPreviousData: paging/filtering keeps the current grid on screen (dimmed) instead of flashing skeletons.
  const products = useQuery({
    queryKey: ['products', apiFilters],
    queryFn: ({ signal }) => productsApi.list(apiFilters, signal),
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });
  const facets = useQuery({ queryKey: ['facets'], queryFn: productsApi.facets, staleTime: 5 * 60_000 });
  const collection = useQuery({
    queryKey: ['collection', collectionSlug],
    queryFn: () => catalogApi.collection(String(collectionSlug)),
    enabled: Boolean(collectionSlug),
    staleTime: 60_000,
  });

  // Changing page scrolls the grid back into view (filters keep the scroll position).
  useEffect(() => {
    if (lastPage.current === filters.page) return;
    lastPage.current = filters.page;
    scrollToToolbar(toolbarRef.current);
  }, [filters.page]);

  const category = facets.data?.categories.find((c) => c.slug === filters.category);
  const singleStyle = filters.style.length === 1 ? STYLES.find((s) => s.key === filters.style[0]) : undefined;
  const singleRoom = filters.room.length === 1 ? ROOMS.find((r) => r.key === filters.room[0]) : undefined;

  // Header copy follows the strongest context on the page.
  const heading = useMemo(() => {
    if (filters.q) return { eyebrow: 'Search', title: <>Results for &ldquo;{filters.q}&rdquo;</>, description: 'Pieces from every room and edit that match your search.' };
    if (category) return { eyebrow: 'The Collection', title: category.name, description: category.description };
    if (singleStyle) return { eyebrow: 'Style', title: singleStyle.label, description: singleStyle.description };
    if (singleRoom) return { eyebrow: 'Room', title: singleRoom.label, description: `Everything we make for the ${singleRoom.label.toLowerCase()}, from the season's edits.` };
    return { eyebrow: 'The Collection', title: 'Everything for slow evenings', description: 'Furniture, lighting and objects designed in Copenhagen and made to be kept — every piece in the AURA collection.' };
  }, [filters.q, category, singleStyle, singleRoom]);

  const title = filters.q ? `Search — AURA` : isCollectionRoute ? `${collection.data?.name ?? 'Collection'} — AURA` : category ? `${category.name} — AURA` : singleStyle ? `${singleStyle.label} — AURA` : 'Shop — AURA';
  useEffect(() => {
    document.title = title;
  }, [title]);

  const chips = useMemo<FilterChip[]>(() => {
    const list: FilterChip[] = [];
    if (filters.q) list.push({ key: 'q', label: `"${filters.q}"`, onRemove: () => update({ q: null }) });
    if (filters.category) list.push({ key: 'category', label: category?.name ?? filters.category, onRemove: () => update({ category: null }) });
    if (!isCollectionRoute && filters.collection) list.push({ key: 'collection', label: collection.data?.name ?? filters.collection, onRemove: () => update({ collection: null }) });
    filters.style.forEach((k) => list.push({ key: `style:${k}`, label: STYLES.find((s) => s.key === k)?.label ?? k, onRemove: () => update({ style: filters.style.filter((x) => x !== k) }) }));
    filters.room.forEach((k) => list.push({ key: `room:${k}`, label: ROOMS.find((r) => r.key === k)?.label ?? k, onRemove: () => update({ room: filters.room.filter((x) => x !== k) }) }));
    filters.material.forEach((k) => list.push({ key: `material:${k}`, label: MATERIALS.find((m) => m.key === k)?.label ?? k, onRemove: () => update({ material: filters.material.filter((x) => x !== k) }) }));
    if (filters.minPrice !== null || filters.maxPrice !== null) {
      const label = filters.minPrice !== null && filters.maxPrice !== null ? `${dollars(filters.minPrice)} – ${dollars(filters.maxPrice)}` : filters.minPrice !== null ? `From ${dollars(filters.minPrice)}` : `Up to ${dollars(filters.maxPrice ?? 0)}`;
      list.push({ key: 'price', label, onRemove: () => update({ minPrice: null, maxPrice: null }) });
    }
    if (filters.inStock) list.push({ key: 'inStock', label: 'In stock', onRemove: () => update({ inStock: false }) });
    return list;
  }, [filters, category, collection.data, isCollectionRoute, update]);

  if (isCollectionRoute && collection.error instanceof ApiError && collection.error.status === 404) return <NotFoundPage />;

  const data = products.data;
  const total = data?.total;
  const totalPages = data?.totalPages ?? 0;
  const outOfRange = Boolean(data && data.total > 0 && data.page > data.totalPages);
  const hasFilters = activeCount > 0;
  const piecesLabel = typeof total === 'number' ? `${total.toLocaleString('en-US')} ${total === 1 ? 'piece' : 'pieces'}` : 'pieces';

  return (
    <div className="bg-canvas">
      {isCollectionRoute && (
        <section className="pt-28">
          {collection.isLoading ? (
            <div className="aspect-[16/9] w-full md:aspect-[21/9]">
              <Skeleton className="h-full w-full rounded-none" />
            </div>
          ) : collection.data ? (
            <CollectionHero collection={collection.data} count={total} />
          ) : collection.error ? (
            <div className="container-x py-20">
              <EmptyState title="This collection could not be loaded" description={collection.error.message} action={<Button variant="outline" onClick={() => collection.refetch()}>Try again</Button>} />
            </div>
          ) : null}
          {collection.data?.description && (
            <div className="container-x flex flex-col gap-2 border-b border-line pb-8 pt-8 lg:flex-row lg:items-end lg:justify-between lg:pt-10">
              <p className="max-w-2xl text-[15px] leading-relaxed text-ink-muted md:text-[16px]">{collection.data.description}</p>
              <span className="eyebrow text-ink-muted tabular">{products.isLoading ? 'Counting pieces' : piecesLabel}</span>
            </div>
          )}
        </section>
      )}

      {!isCollectionRoute && <div className="pt-28"><ShopHeader eyebrow={heading.eyebrow} title={heading.title} description={heading.description} count={total} loading={products.isLoading} className="border-b border-line" /></div>}

      <div className={isCollectionRoute ? 'container-x pt-10 lg:pt-14' : 'container-x pt-10 lg:pt-14'}>
        <div className="grid gap-10 pb-section lg:grid-cols-[18rem_minmax(0,1fr)] lg:gap-14">
          {/* Desktop filters */}
          <aside className="hidden lg:block" aria-label="Filters">
            <div className="sticky top-28 max-h-[calc(100vh-8rem)] overflow-y-auto pb-6 pr-3" data-lenis-prevent>
              <FilterPanel filters={filters} facets={facets.data} onUpdate={(patch) => update(patch)} onClear={clearAll} activeCount={activeCount} />
            </div>
          </aside>

          <div className="min-w-0">
            {/* Toolbar */}
            <div ref={toolbarRef} className="flex scroll-mt-28 items-center justify-between gap-4 border-b border-line pb-4">
              <div className="flex items-center gap-4">
                <Button variant="outline" size="sm" className="lg:hidden" icon={<SlidersHorizontal className="h-4 w-4" strokeWidth={1.5} />} onClick={() => setDrawerOpen(true)} aria-haspopup="dialog">
                  Filters{hasFilters ? ` (${activeCount})` : ''}
                </Button>
                <span className="eyebrow hidden text-ink-muted tabular lg:block" aria-live="polite">
                  {products.isLoading ? 'Loading pieces' : piecesLabel}
                </span>
              </div>
              <SortSelect value={filters.sort} onChange={(sort) => update({ sort })} />
            </div>

            <ActiveFilterChips chips={chips} onClearAll={clearAll} className="mt-4 flex flex-wrap items-center gap-2" />

            <div className="mt-8 lg:mt-10">
              {outOfRange ? (
                <EmptyState
                  title="Nothing on this page"
                  description="The collection changed while you were browsing. Head back to the first page to keep exploring."
                  action={
                    <Button variant="outline" onClick={() => update({ page: 1 }, { keepPage: true })}>
                      Back to the start
                    </Button>
                  }
                />
              ) : (
                <ProductMosaic
                  items={data?.items ?? []}
                  loading={products.isLoading}
                  refreshing={products.isPlaceholderData}
                  error={products.error}
                  onRetry={() => products.refetch()}
                  hasFilters={hasFilters}
                  onClearFilters={clearAll}
                  skeletonCount={8}
                />
              )}
            </div>

            {totalPages > 1 && !outOfRange && <Pagination className="mt-16 border-t border-line pt-8" page={data?.page ?? filters.page} totalPages={totalPages} onChange={(p) => update({ page: p }, { keepPage: true })} />}
          </div>
        </div>
      </div>

      <RecentlyViewedStrip />

      {/* Mobile filters */}
      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        width="max-w-md"
        title={
          <div>
            <div className="eyebrow text-accent">Refine</div>
            <div className="mt-1 font-display text-[26px] leading-none text-ink">Filters</div>
          </div>
        }
        footer={
          <div className="flex gap-3">
            <Button variant="outline" full onClick={clearAll} disabled={!hasFilters}>
              Clear all
            </Button>
            <Button full onClick={() => setDrawerOpen(false)}>
              {typeof total === 'number' ? `Show ${piecesLabel}` : 'Show pieces'}
            </Button>
          </div>
        }
      >
        <div className="px-6 py-5">
          <FilterPanel filters={filters} facets={facets.data} onUpdate={(patch) => update(patch)} onClear={clearAll} activeCount={activeCount} />
        </div>
      </Drawer>
    </div>
  );
}
