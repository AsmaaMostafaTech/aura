import type { OrderStatus, UserRole } from '@shared/types';
import { ApiError } from '@/services';

// ---------------------------------------------------------------------------
// Chart palette — token colours listed in FRONTEND.md §6 (+ dark-mode swaps)
// ---------------------------------------------------------------------------
export const CHART = {
  bronze: '#A58B68',
  espresso: '#302820',
  sand: '#C9BBA8',
  beige: '#E8DFD2',
  ivory: '#F7F4EE',
  bronzeLight: '#C6A77F',
  success: '#5f7f5a',
  warning: '#B08A3E',
  danger: '#B5543D',
  charcoal: '#252525',
} as const;

/** Ordered series colours for categorical charts (donut / bars). */
export const CHART_SERIES = [CHART.bronze, CHART.espresso, CHART.sand, CHART.success, CHART.bronzeLight, CHART.charcoal, CHART.warning, CHART.danger] as const;

export function seriesColor(i: number): string {
  return CHART_SERIES[i % CHART_SERIES.length];
}

// ---------------------------------------------------------------------------
// Money — forms work in dollars, the API stores integer cents
// ---------------------------------------------------------------------------
export const toCents = (dollars: number): number => Math.round(dollars * 100);
export const fromCents = (cents: number | null | undefined): number => (cents ?? 0) / 100;
/** Dollars as a form-friendly string ("1299", "1299.5"). */
export const dollarsInput = (cents: number | null | undefined): string => {
  const d = fromCents(cents);
  return Number.isInteger(d) ? String(d) : String(Math.round(d * 100) / 100);
};

// ---------------------------------------------------------------------------
// Angles — the UI edits degrees, the API stores radians
// ---------------------------------------------------------------------------
export const degToRad = (deg: number): number => (deg * Math.PI) / 180;
export const radToDeg = (rad: number): number => Math.round((rad * 180) / Math.PI * 10) / 10;

// ---------------------------------------------------------------------------
// Errors & formatting
// ---------------------------------------------------------------------------
export function errorMessage(err: unknown, fallback = 'Something went wrong'): string {
  if (err instanceof ApiError) return err.message || fallback;
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });
}

export function formatShortDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatNumber(n: number): string {
  return new Intl.NumberFormat('en-US').format(n);
}

export function formatChange(n: number | null | undefined): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return '';
  const sign = n > 0 ? '+' : '';
  return `${sign}${Math.round(n * 10) / 10}%`;
}

export function formatCompact(cents: number): string {
  const dollars = cents / 100;
  if (dollars >= 1_000_000) return `$${(dollars / 1_000_000).toFixed(1)}M`;
  if (dollars >= 10_000) return `$${(dollars / 1000).toFixed(dollars >= 100_000 ? 0 : 1)}k`;
  return `$${Math.round(dollars).toLocaleString('en-US')}`;
}

export const ORDER_STATUSES: OrderStatus[] = ['pending', 'paid', 'shipped', 'delivered', 'cancelled'];

export const ROLE_LABELS: Record<UserRole, string> = { customer: 'Customer', admin: 'Admin', superadmin: 'Super admin' };

export const PAYMENT_METHOD_LABELS: Record<string, string> = { stripe: 'Card · Stripe', test: 'Test gateway' };

/** Weekday label from a `YYYY-MM-DD` (UTC) day string. */
export function weekdayOf(day: string): number {
  const [y, m, d] = day.split('-').map(Number);
  if (!y || !m || !d) return new Date(day).getUTCDay();
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;
/** Monday-first weekday order used by the analytics chart. */
export const WEEKDAY_ORDER = [1, 2, 3, 4, 5, 6, 0] as const;

// ---------------------------------------------------------------------------
// Stock helpers
// ---------------------------------------------------------------------------
export type StockTone = 'success' | 'warning' | 'danger';

export function stockTone(stock: number, threshold: number): StockTone {
  if (stock <= 0) return 'danger';
  if (stock <= threshold) return 'warning';
  return 'success';
}

export const STOCK_TONE_CLASS: Record<StockTone, string> = {
  success: 'text-success',
  warning: 'text-warning',
  danger: 'text-danger',
};

export function stockLabel(stock: number, threshold: number): string {
  const tone = stockTone(stock, threshold);
  if (tone === 'danger') return 'Out of stock';
  if (tone === 'warning') return 'Low stock';
  return 'In stock';
}

// ---------------------------------------------------------------------------
// Dates for `<input type="date">`
// ---------------------------------------------------------------------------
export function toDateInput(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Converts a date-input value to an ISO string; `endOfDay` moves it to 23:59:59 local. */
export function fromDateInput(value: string, endOfDay = false): string | null {
  if (!value) return null;
  const d = new Date(`${value}T${endOfDay ? '23:59:59' : '00:00:00'}`);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

// ---------------------------------------------------------------------------
// CSV export (client-side blob)
// ---------------------------------------------------------------------------
function csvCell(v: string | number | null | undefined): string {
  const s = v === null || v === undefined ? '' : String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function exportCsv(filename: string, header: string[], rows: (string | number | null | undefined)[][]): void {
  const lines = [header, ...rows].map((r) => r.map(csvCell).join(','));
  const blob = new Blob([`\uFEFF${lines.join('\r\n')}`], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
