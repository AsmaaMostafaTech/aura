import { z } from 'zod';
import type { PlannerItem, RoomDesign, RoomDesignSummary, RoomKey } from '../../../shared/src/types';
import type { Db } from '../db';
import { type RoomDesignRow, num, parseJson, toJson } from '../db/rows';
import { sqlNow, toIso } from '../utils/dates';
import { ApiError } from '../utils/http';
import { newId } from '../utils/ids';

export const MODEL_KEYS = [
  'sofa', 'armchair', 'coffeeTable', 'sideTable', 'diningTable', 'diningChair', 'bed', 'nightstand', 'sideboard', 'shelf', 'desk',
  'officeChair', 'floorLamp', 'tableLamp', 'pendant', 'rug', 'plant', 'vase', 'mirror', 'cushion', 'art', 'bench', 'book', 'bowl',
] as const;
export const ZONE_KEYS = ['upholstery', 'legs', 'top', 'shade', 'body', 'linen', 'pot', 'frame', 'accent'] as const;
export const MATERIAL_KEYS = [
  'boucle', 'velvet', 'linen', 'leather', 'oak', 'walnut', 'ash', 'blackMetal', 'brass', 'ceramic', 'marble', 'glass', 'wool', 'rattan', 'paper',
] as const;
export const FLOOR_MATERIALS = ['oak', 'walnut', 'ash', 'stone', 'concrete'] as const;
export const ROOM_TYPE_KEYS: RoomKey[] = ['living', 'bedroom', 'dining', 'office', 'any'];

export const MAX_DESIGN_ITEMS = 60;
export const THUMBNAIL_MAX_BYTES = 400 * 1024;

export const HEX_COLOR_RE = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;
export const hexColor = z.string().regex(HEX_COLOR_RE, 'Must be a hex colour like #C9B394');
const finite = z.number().finite();

export const zoneOverrideSchema = z
  .object({ hex: hexColor.optional(), material: z.enum(MATERIAL_KEYS).optional() })
  .refine((v) => v.hex !== undefined || v.material !== undefined, 'Provide a hex colour or a material');

export const plannerItemSchema = z.object({
  id: z.string().max(40).optional(),
  productId: z.string().max(40).nullable().optional().default(null),
  modelKey: z.enum(MODEL_KEYS),
  name: z.string().trim().min(1).max(120),
  x: finite,
  y: finite,
  rotation: finite,
  width: finite.positive(),
  depth: finite.positive(),
  zones: z.record(z.string(), zoneOverrideSchema).default({}),
});

export const plannerRoomSchema = z.object({
  width: finite.min(2).max(12),
  depth: finite.min(2).max(12),
  floorColor: hexColor,
  floorMaterial: z.enum(FLOOR_MATERIALS),
  wallColor: hexColor,
});

export const designInputSchema = z.object({
  name: z.string().trim().min(1, 'Give your design a name').max(120),
  roomType: z.enum(ROOM_TYPE_KEYS),
  templateKey: z.string().max(60).nullable().optional().default(null),
  room: plannerRoomSchema,
  items: z.array(plannerItemSchema).max(MAX_DESIGN_ITEMS, `A design can hold at most ${MAX_DESIGN_ITEMS} items`),
  thumbnail: z
    .string()
    .max(THUMBNAIL_MAX_BYTES, 'Thumbnail must be 400 KB or smaller')
    .refine((v) => v.startsWith('data:image/'), 'Thumbnail must be an image data URL')
    .nullable()
    .optional(),
});
export type DesignInput = z.infer<typeof designInputSchema>;

/** Σ price of linked products — every item counts once, even when several items link the same product. */
export async function estimateDesignTotal(db: Db, items: PlannerItem[]): Promise<number> {
  const ids = [...new Set(items.map((i) => i.productId).filter((id): id is string => Boolean(id)))];
  if (ids.length === 0) return 0;
  const rows = await db.query<{ id: string; price: number }>(
    `SELECT id, price FROM products WHERE id IN (${ids.map(() => '?').join(', ')})`,
    ids,
  );
  const priceById = new Map(rows.map((r) => [r.id, num(r.price)]));
  return items.reduce((sum, item) => sum + (item.productId ? (priceById.get(item.productId) ?? 0) : 0), 0);
}

export function mapDesign(row: RoomDesignRow, estimatedTotal: number): RoomDesign {
  return {
    id: row.id,
    name: row.name,
    roomType: row.room_type as RoomKey,
    templateKey: row.template_key ?? null,
    room: parseJson<RoomDesign['room']>(row.room, { width: 4, depth: 4, floorColor: '#C9B394', floorMaterial: 'oak', wallColor: '#F1EBE1' }),
    items: parseJson<PlannerItem[]>(row.items, []),
    thumbnail: row.thumbnail ?? null,
    estimatedTotal,
    createdAt: toIso(row.created_at) ?? new Date().toISOString(),
    updatedAt: toIso(row.updated_at) ?? new Date().toISOString(),
  };
}

export function designSummary(design: RoomDesign): RoomDesignSummary {
  return {
    id: design.id,
    name: design.name,
    roomType: design.roomType,
    templateKey: design.templateKey,
    thumbnail: design.thumbnail,
    itemCount: design.items.length,
    estimatedTotal: design.estimatedTotal,
    updatedAt: design.updatedAt,
  };
}

/** Persisted estimated total (kept in sync on every write so listings avoid N price lookups). */
async function storedTotal(db: Db, row: RoomDesignRow): Promise<number> {
  const items = parseJson<PlannerItem[]>(row.items, []);
  return estimateDesignTotal(db, items);
}

export async function listDesigns(db: Db, userId: string): Promise<RoomDesign[]> {
  const rows = await db.query<RoomDesignRow>(
    'SELECT * FROM room_designs WHERE user_id = ? ORDER BY updated_at DESC, id DESC',
    [userId],
  );
  const out: RoomDesign[] = [];
  for (const row of rows) out.push(mapDesign(row, await storedTotal(db, row)));
  return out;
}

export async function getDesign(db: Db, userId: string, id: string): Promise<RoomDesign> {
  const row = await db.get<RoomDesignRow>('SELECT * FROM room_designs WHERE id = ? AND user_id = ? LIMIT 1', [id, userId]);
  if (!row) throw ApiError.notFound('Design not found', 'DESIGN_NOT_FOUND');
  return mapDesign(row, await storedTotal(db, row));
}

export async function createDesign(db: Db, userId: string, input: DesignInput): Promise<RoomDesign> {
  const now = sqlNow();
  const id = newId();
  const items: PlannerItem[] = input.items.map((item, index) => ({ ...item, id: item.id ?? `item-${index + 1}-${newId().slice(-6)}` }));
  const estimatedTotal = await estimateDesignTotal(db, items);
  await db.run(
    `INSERT INTO room_designs (id, user_id, name, room_type, template_key, room, items, thumbnail, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, userId, input.name, input.roomType, input.templateKey ?? null, toJson(input.room)!, toJson(items)!, input.thumbnail ?? null, now, now],
  );
  return (await getDesign(db, userId, id))!;
}

export async function updateDesign(db: Db, userId: string, id: string, input: DesignInput): Promise<RoomDesign> {
  const existing = await db.get<RoomDesignRow>('SELECT * FROM room_designs WHERE id = ? AND user_id = ? LIMIT 1', [id, userId]);
  if (!existing) throw ApiError.notFound('Design not found', 'DESIGN_NOT_FOUND');
  const items: PlannerItem[] = input.items.map((item, index) => ({ ...item, id: item.id ?? `item-${index + 1}-${newId().slice(-6)}` }));
  const thumbnail = input.thumbnail === undefined ? existing.thumbnail : input.thumbnail;
  await db.run(
    `UPDATE room_designs SET name = ?, room_type = ?, template_key = ?, room = ?, items = ?, thumbnail = ?, updated_at = ? WHERE id = ?`,
    [input.name, input.roomType, input.templateKey ?? null, toJson(input.room), toJson(items), thumbnail, sqlNow(), id],
  );
  return (await getDesign(db, userId, id))!;
}

export async function deleteDesign(db: Db, userId: string, id: string): Promise<boolean> {
  const result = await db.run('DELETE FROM room_designs WHERE id = ? AND user_id = ?', [id, userId]);
  return result.changes > 0;
}
