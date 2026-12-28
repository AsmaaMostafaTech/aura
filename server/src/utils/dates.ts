/**
 * Date helpers. The database stores every DATETIME as a UTC string in the
 * SQL format `YYYY-MM-DD HH:MM:SS` (MySQL DATETIME and SQLite TEXT alike),
 * which keeps string comparisons (ranges, ORDER BY) identical on both drivers.
 * The API exposes ISO-8601 strings with a trailing `Z`.
 */

const SQL_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})(?:\.\d+)?(Z|[+-]\d{2}:?\d{2})?$/;

function pad(n: number, len = 2): string {
  return String(n).padStart(len, '0');
}

/** Formats a Date as `YYYY-MM-DD HH:MM:SS` (UTC). */
export function toSql(date: Date | number = Date.now()): string {
  const d = date instanceof Date ? date : new Date(date);
  return (
    `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ` +
    `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`
  );
}

/** Current UTC time in SQL format. */
export function sqlNow(): string {
  return toSql(new Date());
}

/** Parses a SQL/ISO date string into a Date (SQL strings are UTC). Returns null for invalid input. */
export function parseDate(value: string | Date | null | undefined): Date | null {
  if (value == null) return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  const str = String(value).trim();
  const m = SQL_DATE_RE.exec(str);
  if (!m) {
    const fallback = new Date(str);
    return Number.isNaN(fallback.getTime()) ? null : fallback;
  }
  const [, y, mo, da, h, mi, s, tz] = m;
  if (tz && tz !== 'Z') {
    // Has an explicit offset: let the engine handle it.
    const d = new Date(str.replace(' ', 'T'));
    return Number.isNaN(d.getTime()) ? null : d;
  }
  return new Date(Date.UTC(Number(y), Number(mo) - 1, Number(da), Number(h), Number(mi), Number(s)));
}

/** Converts a stored date to the ISO string exposed by the API. */
export function toIso(value: string | Date | null | undefined): string | null {
  const d = parseDate(value);
  return d ? d.toISOString() : null;
}

/** Converts an ISO date (or any parseable date) to the SQL storage format. */
export function isoToSql(value: string | Date): string {
  const d = parseDate(value) ?? new Date();
  return toSql(d);
}

/** SQL date string for `n` days before now (fractional days allowed). */
export function daysAgoSql(days: number, from: Date = new Date()): string {
  return toSql(new Date(from.getTime() - days * 86_400_000));
}

/** Calendar day (`YYYY-MM-DD`) of a stored SQL date, in UTC. */
export function sqlDay(value: string): string {
  return value.slice(0, 10);
}

/** Adds days to a SQL date string, returning a new SQL date string. */
export function addDaysSql(value: string, days: number): string {
  const d = parseDate(value) ?? new Date();
  return toSql(new Date(d.getTime() + days * 86_400_000));
}

/** Lists the `days` calendar days ending at `endDate` (inclusive), oldest first. */
export function eachDay(startDate: Date, endDate: Date): string[] {
  const days: string[] = [];
  const cursor = new Date(Date.UTC(startDate.getUTCFullYear(), startDate.getUTCMonth(), startDate.getUTCDate()));
  const end = Date.UTC(endDate.getUTCFullYear(), endDate.getUTCMonth(), endDate.getUTCDate());
  while (cursor.getTime() <= end) {
    days.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return days;
}
