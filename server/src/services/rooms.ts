import { z } from 'zod';
import type { RoomCamera, RoomItem, RoomPalette, RoomScene } from '../../../shared/src/types';
import type { Db } from '../db';
import { type RoomItemRow, type RoomRow, mapRoomScene, num } from '../db/rows';
import { ApiError } from '../utils/http';
import { newId, slugify } from '../utils/ids';
import { FLOOR_MATERIALS, HEX_COLOR_RE, MATERIAL_KEYS, MODEL_KEYS } from './designs';

export const LIGHTING_KEYS = ['day', 'evening', 'night'] as const;

const triple = z.tuple([z.number().finite(), z.number().finite(), z.number().finite()]);

export const roomItemInputSchema = z.object({
  id: z.string().max(40).optional(),
  productId: z.string().max(40).nullable().optional().default(null),
  modelKey: z.enum(MODEL_KEYS),
  label: z.string().trim().min(1).max(120),
  position: triple,
  rotation: z.number().finite().default(0),
  scale: triple.default([1, 1, 1]),
  zones: z.record(z.string(), z.object({ hex: z.string().regex(HEX_COLOR_RE).optional().nullish(), material: z.enum(MATERIAL_KEYS).optional().nullish() })).default({}),
  featured: z.boolean().optional().default(false),
});

export const roomPaletteSchema = z.object({
  floor: z.string().regex(HEX_COLOR_RE),
  floorMaterial: z.enum(FLOOR_MATERIALS),
  wall: z.string().regex(HEX_COLOR_RE),
  wallAccent: z.string().regex(HEX_COLOR_RE),
  trim: z.string().regex(HEX_COLOR_RE),
  rug: z.string().regex(HEX_COLOR_RE),
  ceiling: z.string().regex(HEX_COLOR_RE),
  lighting: z.enum(LIGHTING_KEYS),
});

export const roomCameraSchema = z.object({
  position: triple,
  target: triple,
  fov: z.number().finite().min(10).max(120),
});

export const roomSceneInputSchema = z.object({
  name: z.string().trim().min(1).max(80),
  slug: z.string().trim().max(80).optional(),
  tagline: z.string().max(160).optional().nullable(),
  description: z.string().max(5000).optional().nullable(),
  palette: roomPaletteSchema,
  camera: roomCameraSchema,
  isActive: z.boolean().optional().default(true),
  displayOrder: z.number().int().optional().default(0),
  items: z.array(roomItemInputSchema).max(200),
});
export type RoomSceneInput = z.infer<typeof roomSceneInputSchema>;

export async function productPrices(db: Db, ids: string[]): Promise<Map<string, number>> {
  const map = new Map<string, number>();
  if (ids.length === 0) return map;
  const rows = await db.query<{ id: string; price: number }>(`SELECT id, price FROM products WHERE id IN (${ids.map(() => '?').join(', ')})`, ids);
  for (const r of rows) map.set(r.id, num(r.price));
  return map;
}

export async function loadRoomScenes(db: Db, opts: { includeInactive?: boolean } = {}): Promise<RoomScene[]> {
  const where = opts.includeInactive ? '' : 'WHERE is_active = 1';
  const rows = await db.query<RoomRow>(`SELECT * FROM rooms ${where} ORDER BY display_order ASC, name ASC`);
  if (rows.length === 0) return [];
  const items = await db.query<RoomItemRow>(
    `SELECT * FROM room_items WHERE room_id IN (${rows.map(() => '?').join(', ')}) ORDER BY sort_order ASC, id ASC`,
    rows.map((r) => r.id),
  );
  const prices = await productPrices(db, [...new Set(items.map((i) => i.product_id).filter((id): id is string => Boolean(id)))]);
  const itemsByRoom = new Map<string, RoomItemRow[]>();
  for (const item of items) {
    const list = itemsByRoom.get(item.room_id) ?? [];
    list.push(item);
    itemsByRoom.set(item.room_id, list);
  }
  return rows.map((r) => mapRoomScene(r, itemsByRoom.get(r.id) ?? [], prices));
}

export async function getRoomScene(db: Db, slugOrId: string, opts: { includeInactive?: boolean } = {}): Promise<RoomScene> {
  const scenes = await loadRoomScenes(db, opts);
  const scene = scenes.find((s) => s.slug === slugOrId || s.id === slugOrId);
  if (!scene) throw ApiError.notFound('Room not found', 'ROOM_NOT_FOUND');
  return scene;
}

/** Creates or replaces a room scene (items are replaced as a whole). */
export async function saveRoomScene(db: Db, input: RoomSceneInput, id?: string): Promise<RoomScene> {
  const roomId = id ?? newId();
  const slug = input.slug?.trim() ? slugify(input.slug) : slugify(input.name);
  const collision = await db.get<{ id: string }>('SELECT id FROM rooms WHERE slug = ? AND id <> ? LIMIT 1', [slug, roomId]);
  if (collision) throw ApiError.conflict('Another room already uses this slug', 'SLUG_IN_USE');
  if (!id) {
    await db.run(
      `INSERT INTO rooms (id, name, slug, tagline, description, palette, camera, is_active, display_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [roomId, input.name, slug, input.tagline ?? null, input.description ?? null, JSON.stringify(input.palette), JSON.stringify(input.camera), input.isActive ? 1 : 0, input.displayOrder],
    );
  } else {
    const result = await db.run(
      `UPDATE rooms SET name = ?, slug = ?, tagline = ?, description = ?, palette = ?, camera = ?, is_active = ?, display_order = ? WHERE id = ?`,
      [input.name, slug, input.tagline ?? null, input.description ?? null, JSON.stringify(input.palette), JSON.stringify(input.camera), input.isActive ? 1 : 0, input.displayOrder, roomId],
    );
    if (result.changes === 0) throw ApiError.notFound('Room not found', 'ROOM_NOT_FOUND');
    await db.run('DELETE FROM room_items WHERE room_id = ?', [roomId]);
  }
  await writeRoomItems(db, roomId, input.items);
  return getRoomScene(db, roomId, { includeInactive: true });
}

async function writeRoomItems(db: Db, roomId: string, items: RoomSceneInput['items']): Promise<void> {
  for (let index = 0; index < items.length; index++) {
    const item = items[index];
    const zones: RoomItem['zones'] = {};
    for (const [zone, override] of Object.entries(item.zones ?? {})) {
      const clean: { hex?: string; material?: (typeof MATERIAL_KEYS)[number] } = {};
      if (typeof override?.hex === 'string') clean.hex = override.hex;
      if (typeof override?.material === 'string') clean.material = override.material as (typeof MATERIAL_KEYS)[number];
      if (Object.keys(clean).length) zones[zone as keyof RoomItem['zones']] = clean;
    }
    await db.run(
      `INSERT INTO room_items (id, room_id, product_id, model_key, label, position, rotation, scale, zones, featured, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [item.id ?? newId(), roomId, item.productId ?? null, item.modelKey, item.label, JSON.stringify(item.position), item.rotation, JSON.stringify(item.scale), JSON.stringify(zones), item.featured ? 1 : 0, index],
    );
  }
}

export async function deleteRoomScene(db: Db, id: string): Promise<boolean> {
  const existing = await db.get<{ id: string }>('SELECT id FROM rooms WHERE id = ?', [id]);
  if (!existing) throw ApiError.notFound('Room not found', 'ROOM_NOT_FOUND');
  await db.transaction(async (tx) => {
    await tx.run('DELETE FROM room_items WHERE room_id = ?', [id]);
    await tx.run('DELETE FROM rooms WHERE id = ?', [id]);
  });
  return true;
}
