import { toQuery } from '@/lib/utils';
import type { ApiError as ApiErrorShape } from '@shared/types';

export class ApiError extends Error {
  status: number;
  code?: string;
  details?: Record<string, string>;
  constructor(status: number, message: string, code?: string, details?: Record<string, string>) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

type Options = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  query?: Record<string, unknown> | object;
  headers?: Record<string, string>;
  signal?: AbortSignal;
};

export async function api<T>(path: string, opts: Options = {}): Promise<T> {
  const { method = 'GET', body, query, headers = {}, signal } = opts;
  const q = query as Record<string, unknown> | undefined;
  const isForm = body instanceof FormData;
  const res = await fetch(`/api${path}${toQuery(q)}`, {
    method,
    credentials: 'include',
    signal,
    headers: { Accept: 'application/json', ...(body && !isForm ? { 'Content-Type': 'application/json' } : {}), ...headers },
    body: body ? (isForm ? (body as FormData) : JSON.stringify(body)) : undefined,
  });

  if (res.status === 204) return undefined as T;
  const text = await res.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }
  if (!res.ok) {
    const err = (data as ApiErrorShape | null)?.error;
    throw new ApiError(res.status, err?.message || `Request failed (${res.status})`, err?.code, err?.details);
  }
  return data as T;
}

export const get = <T>(path: string, query?: object, signal?: AbortSignal) => api<T>(path, { query, signal });
export const post = <T>(path: string, body?: unknown) => api<T>(path, { method: 'POST', body });
export const put = <T>(path: string, body?: unknown) => api<T>(path, { method: 'PUT', body });
export const del = <T>(path: string) => api<T>(path, { method: 'DELETE' });
export const upload = <T>(path: string, file: File | Blob, filename = 'upload.jpg') => {
  const fd = new FormData();
  fd.append('file', file, filename);
  return api<T>(path, { method: 'POST', body: fd });
};

/** Resolve relative upload URLs against the API origin when the client runs on another port. */
export function mediaUrl(url: string | null | undefined): string {
  if (!url) return '';
  if (/^(https?:)?\/\//i.test(url) || url.startsWith('data:')) return url;
  return url;
}
