import { useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';

type Patch = Record<string, string | number | null | undefined>;

/**
 * URL-backed state helpers. Filters live in the query string so admin links are
 * shareable and the back button behaves. Empty / null values remove the key.
 */
export function useUrlState() {
  const [params, setParams] = useSearchParams();

  const get = useCallback((key: string, fallback = '') => params.get(key) ?? fallback, [params]);

  const getNumber = useCallback(
    (key: string, fallback: number) => {
      const raw = params.get(key);
      const n = raw === null ? NaN : Number(raw);
      return Number.isFinite(n) && n > 0 ? n : fallback;
    },
    [params],
  );

  /** Merges a patch into the current query string. */
  const update = useCallback(
    (patch: Patch, options?: { replace?: boolean }) => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          for (const [key, value] of Object.entries(patch)) {
            if (value === null || value === undefined || value === '') next.delete(key);
            else next.set(key, String(value));
          }
          return next;
        },
        { replace: options?.replace },
      );
    },
    [setParams],
  );

  /** Replaces the whole query string (used when switching tabs/filters that reset paging). */
  const replace = useCallback(
    (patch: Patch) => {
      const next = new URLSearchParams();
      for (const [key, value] of Object.entries(patch)) {
        if (value !== null && value !== undefined && value !== '') next.set(key, String(value));
      }
      setParams(next);
    },
    [setParams],
  );

  return { params, get, getNumber, update, replace };
}
