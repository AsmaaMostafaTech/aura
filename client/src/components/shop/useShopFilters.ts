import { useCallback, useMemo } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import type { ProductFilters } from '@shared/types';

export type ShopSort = NonNullable<ProductFilters['sort']>;

export const SHOP_SORTS: { value: ShopSort; label: string }[] = [
  { value: 'featured', label: 'Featured' },
  { value: 'newest', label: 'Newest' },
  { value: 'priceAsc', label: 'Price ↑' },
  { value: 'priceDesc', label: 'Price ↓' },
  { value: 'rating', label: 'Top rated' },
  { value: 'popular', label: 'Popular' },
];

/** Every shop filter, mirrored in the URL. Prices are whole dollars here and converted to cents for the API. */
export interface ShopFilters {
  category: string | null;
  collection: string | null;
  style: string[];
  room: string[];
  material: string[];
  minPrice: number | null;
  maxPrice: number | null;
  sort: ShopSort;
  q: string | null;
  page: number;
  inStock: boolean;
}

const DEFAULT_SORT: ShopSort = 'featured';
const SORT_VALUES = SHOP_SORTS.map((s) => s.value) as string[];

const csv = (v: string | null): string[] => (v ? v.split(',').map((s) => s.trim()).filter(Boolean) : []);
const toPositiveInt = (v: string | null): number | null => {
  if (v === null || v.trim() === '') return null;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : null;
};

export function parseShopFilters(sp: URLSearchParams): ShopFilters {
  const sort = sp.get('sort');
  const page = toPositiveInt(sp.get('page'));
  return {
    category: sp.get('category'),
    collection: sp.get('collection'),
    style: csv(sp.get('style')),
    room: csv(sp.get('room')),
    material: csv(sp.get('material')),
    minPrice: toPositiveInt(sp.get('minPrice')),
    maxPrice: toPositiveInt(sp.get('maxPrice')),
    sort: sort && SORT_VALUES.includes(sort) ? (sort as ShopSort) : DEFAULT_SORT,
    q: sp.get('q'),
    page: page && page > 0 ? page : 1,
    inStock: sp.get('inStock') === '1' || sp.get('inStock') === 'true',
  };
}

/** Serialises back to the URL, dropping defaults so links stay clean. */
export function shopFiltersToParams(f: ShopFilters): URLSearchParams {
  const sp = new URLSearchParams();
  const set = (key: string, value: string | null | undefined) => {
    if (value !== null && value !== undefined && value !== '') sp.set(key, value);
  };
  set('category', f.category);
  set('collection', f.collection);
  set('style', f.style.join(',') || null);
  set('room', f.room.join(',') || null);
  set('material', f.material.join(',') || null);
  set('minPrice', f.minPrice !== null ? String(f.minPrice) : null);
  set('maxPrice', f.maxPrice !== null ? String(f.maxPrice) : null);
  if (f.sort !== DEFAULT_SORT) set('sort', f.sort);
  set('q', f.q);
  if (f.page > 1) set('page', String(f.page));
  if (f.inStock) set('inStock', '1');
  return sp;
}

/** Maps URL filters onto the API contract (prices → cents). `collectionOverride` is the `/collections/:slug` route param. */
export function shopFiltersToApi(f: ShopFilters, pageSize: number, collectionOverride?: string): ProductFilters {
  return {
    category: f.category ?? undefined,
    collection: collectionOverride ?? f.collection ?? undefined,
    style: f.style.join(',') || undefined,
    room: f.room.join(',') || undefined,
    material: f.material.join(',') || undefined,
    minPrice: f.minPrice !== null ? f.minPrice * 100 : undefined,
    maxPrice: f.maxPrice !== null ? f.maxPrice * 100 : undefined,
    sort: f.sort,
    q: f.q ?? undefined,
    page: f.page,
    pageSize,
    inStock: f.inStock || undefined,
  };
}

/** Number of removable filter chips (sort and page are not counted). */
export function countActiveFilters(f: ShopFilters, collectionOverride?: string): number {
  let n = 0;
  if (f.category) n++;
  if (collectionOverride || f.collection) n++;
  n += f.style.length + f.room.length + f.material.length;
  if (f.minPrice !== null || f.maxPrice !== null) n++;
  if (f.q) n++;
  if (f.inStock) n++;
  return n;
}

export interface ShopFilterUpdateOptions {
  /** Keep the current page (used by pagination itself). Every other change resets to page 1. */
  keepPage?: boolean;
}

/**
 * Shop filters as a function of the URL. Changing any filter writes the new state to the query
 * string and resets `page` to 1, so every view stays linkable and the back button undoes a filter.
 * On `/collections/:slug` the route param is the collection filter and takes precedence.
 */
export function useShopFilters() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { slug } = useParams();
  const navigate = useNavigate();
  const filters = useMemo(() => parseShopFilters(searchParams), [searchParams]);
  const collectionSlug = slug ?? filters.collection;
  const isCollectionRoute = Boolean(slug);
  const activeCount = useMemo(() => countActiveFilters(filters, slug), [filters, slug]);

  const update = useCallback(
    (patch: Partial<ShopFilters>, options: ShopFilterUpdateOptions = {}) => {
      const next: ShopFilters = { ...filters, ...patch };
      if (!options.keepPage) next.page = 1;
      if (next.minPrice !== null && next.maxPrice !== null && next.minPrice > next.maxPrice) {
        [next.minPrice, next.maxPrice] = [next.maxPrice, next.minPrice];
      }
      setSearchParams(shopFiltersToParams(next), { preventScrollReset: true });
    },
    [filters, setSearchParams],
  );

  /** Clears everything; on a collection route that also means leaving the collection. */
  const clearAll = useCallback(() => {
    if (slug) navigate('/shop', { preventScrollReset: true });
    else setSearchParams(new URLSearchParams(), { preventScrollReset: true });
  }, [slug, navigate, setSearchParams]);

  return { filters, collectionSlug, isCollectionRoute, activeCount, update, clearAll };
}
