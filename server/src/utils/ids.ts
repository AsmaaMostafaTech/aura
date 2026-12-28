import { monotonicFactory } from 'ulid';

/**
 * Monotonic ULID generator. Unlike the default `ulid()` export, ids generated
 * within the same millisecond always increase, so `ORDER BY id` is a reliable
 * insertion order (order items, review lists, order numbers).
 */
const monotonic = monotonicFactory();

/** Generates a 26-character ULID (the id format used by every table). */
export function newId(): string {
  return monotonic();
}

/** Random hex token (password resets, nonces). */
export function randomToken(bytes = 32): string {
  const buf = new Uint8Array(bytes);
  crypto.getRandomValues(buf);
  return Array.from(buf, (b) => b.toString(16).padStart(2, '0')).join('');
}

/** Slugifies a free-text name: "Seren  Sofa (Large)!" -> "seren-sofa-large". */
export function slugify(input: string): string {
  return input
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}
