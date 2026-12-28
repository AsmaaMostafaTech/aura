import { useCallback, useEffect, useMemo, useSyncExternalStore } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { ProductDetail, ProductFilters, ProductSummary } from '@shared/types';
import { productsApi } from '@/services';
import { useAuthStore } from '@/store/auth';

/** localStorage key holding an array of product ids, newest first. */
export const RECENTLY_VIEWED_KEY = 'aura-recent';
export const RECENTLY_VIEWED_LIMIT = 12;

/**
 * `/products` accepts a comma separated `ids` filter (see `ServerProductFilters` on the server).
 * The shared `ProductFilters` type is frontend-owned and does not declare it yet, so the
 * extension is mirrored here instead of editing `shared/`.
 */
export type IdsProductFilter = ProductFilters & { ids?: string };

const EMPTY: string[] = [];

type Listener = () => void;
const listeners = new Set<Listener>();
let cache: string[] | null = null;

function parse(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value)) return [];
    const seen = new Set<string>();
    const ids: string[] = [];
    for (const entry of value) {
      if (typeof entry !== 'string' || !entry || seen.has(entry)) continue;
      seen.add(entry);
      ids.push(entry);
      if (ids.length >= RECENTLY_VIEWED_LIMIT) break;
    }
    return ids;
  } catch {
    return [];
  }
}

/** Reads the stored history (newest first, max 12). Safe when storage is unavailable. */
export function readRecentlyViewed(): string[] {
  if (cache) return cache;
  if (typeof window === 'undefined') return EMPTY;
  try {
    cache = parse(window.localStorage.getItem(RECENTLY_VIEWED_KEY));
  } catch {
    cache = EMPTY;
  }
  return cache;
}

function writeRecentlyViewed(ids: string[]): string[] {
  cache = ids;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(RECENTLY_VIEWED_KEY, JSON.stringify(ids));
    } catch {
      /* storage full or blocked — the in-memory copy still works for this session */
    }
  }
  listeners.forEach((l) => l());
  return ids;
}

/** Moves `id` to the front of the history, de-duplicating and capping the list. Returns the new list. */
export function recordRecentlyViewed(id: string): string[] {
  if (!id) return readRecentlyViewed();
  return writeRecentlyViewed([id, ...readRecentlyViewed().filter((x) => x !== id)].slice(0, RECENTLY_VIEWED_LIMIT));
}

export function clearRecentlyViewed(): void {
  writeRecentlyViewed([]);
}

function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key !== RECENTLY_VIEWED_KEY) return;
    cache = null;
    listener();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

/** Local recently-viewed history shared across every mounted component. */
export function useRecentlyViewed() {
  const ids = useSyncExternalStore(subscribe, readRecentlyViewed, () => EMPTY);
  const record = useCallback((id: string) => recordRecentlyViewed(id), []);
  const clear = useCallback(() => clearRecentlyViewed(), []);
  return useMemo(() => ({ ids, record, clear }), [ids, record, clear]);
}

/**
 * Records a product view once per product: locally (always) and on the server (signed-in only,
 * `/products/:id/view` requires a session). Safe to call on every render — it runs once per id.
 */
export function useRecordProductView(product: Pick<ProductDetail, 'id'> | undefined): void {
  const id = product?.id;
  useEffect(() => {
    if (!id) return;
    recordRecentlyViewed(id);
    if (useAuthStore.getState().status === 'authed') void productsApi.recordView(id);
  }, [id]);
}

/**
 * Resolves a list of product ids (e.g. the recent history) into summaries, keeping the given order.
 * Disabled while `ids` is empty so nothing is fetched for a fresh visitor.
 */
export function useProductsByIds(ids: string[], options: { enabled?: boolean; staleTime?: number } = {}) {
  const enabled = (options.enabled ?? true) && ids.length > 0;
  const query = useQuery({
    queryKey: ['products', 'by-ids', ids],
    queryFn: () => productsApi.list({ ids: ids.join(','), pageSize: RECENTLY_VIEWED_LIMIT } as IdsProductFilter),
    enabled,
    staleTime: options.staleTime ?? 60_000,
  });
  const items = useMemo<ProductSummary[]>(() => {
    if (!query.data) return [];
    const byId = new Map(query.data.items.map((p) => [p.id, p]));
    return ids.map((id) => byId.get(id)).filter((p): p is ProductSummary => Boolean(p));
  }, [query.data, ids]);
  return { ...query, items, enabled };
}
