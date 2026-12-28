import { MODEL_FOOTPRINT, PLANNER_TEMPLATES } from '@shared/constants';
import type { MaterialKey, ModelKey, PlannerItem, PlannerRoom, RoomKey, RoomTemplate, ZoneKey } from '@shared/types';
import { uid } from '@/lib/utils';

export const DECOR_KEYS: ModelKey[] = ['rug', 'plant', 'vase', 'art', 'cushion', 'book', 'bowl', 'mirror', 'bench', 'shelf', 'floorLamp', 'tableLamp', 'pendant'];
export const FURNITURE_ZONES: Record<ModelKey, ZoneKey[]> = {
  sofa: ['upholstery', 'legs'],
  armchair: ['upholstery', 'legs'],
  coffeeTable: ['top', 'legs'],
  sideTable: ['top', 'legs'],
  diningTable: ['top', 'legs'],
  diningChair: ['upholstery', 'legs'],
  bed: ['upholstery', 'linen', 'legs'],
  nightstand: ['body', 'legs'],
  sideboard: ['body', 'legs'],
  shelf: ['body'],
  desk: ['top', 'legs'],
  officeChair: ['upholstery', 'legs'],
  floorLamp: ['shade', 'legs'],
  tableLamp: ['shade', 'legs'],
  pendant: ['shade'],
  rug: ['body'],
  plant: ['pot'],
  vase: ['body'],
  mirror: ['frame'],
  cushion: ['body'],
  art: ['body', 'frame'],
  bench: ['upholstery', 'legs'],
  book: [],
  bowl: ['body'],
};

export const PLAN_COLORS: { label: string; hex: string }[] = [
  { label: 'Ivory', hex: '#EFE8DC' },
  { label: 'Cream', hex: '#F4EFE6' },
  { label: 'Sand', hex: '#D7C8B2' },
  { label: 'Oat', hex: '#C9BBA8' },
  { label: 'Taupe', hex: '#A99A86' },
  { label: 'Bronze', hex: '#A58B68' },
  { label: 'Clay', hex: '#B98B70' },
  { label: 'Olive', hex: '#7E7F64' },
  { label: 'Sage', hex: '#B9BBA6' },
  { label: 'Espresso', hex: '#302820' },
  { label: 'Charcoal', hex: '#252525' },
];
export const PLAN_MATERIALS: { label: string; key: MaterialKey }[] = [
  { label: 'Bouclé', key: 'boucle' },
  { label: 'Velvet', key: 'velvet' },
  { label: 'Linen', key: 'linen' },
  { label: 'Leather', key: 'leather' },
  { label: 'Oak', key: 'oak' },
  { label: 'Walnut', key: 'walnut' },
  { label: 'Ash', key: 'ash' },
  { label: 'Black steel', key: 'blackMetal' },
  { label: 'Brass', key: 'brass' },
  { label: 'Ceramic', key: 'ceramic' },
  { label: 'Marble', key: 'marble' },
  { label: 'Paper', key: 'paper' },
  { label: 'Wool', key: 'wool' },
];
export const FLOOR_MATERIALS: { key: PlannerRoom['floorMaterial']; label: string }[] = [
  { key: 'oak', label: 'Oak' },
  { key: 'walnut', label: 'Walnut' },
  { key: 'ash', label: 'Ash' },
  { key: 'stone', label: 'Stone' },
  { key: 'concrete', label: 'Concrete' },
];

export const DEFAULT_ROOM: PlannerRoom = { width: 5.2, depth: 4.2, floorColor: '#C7A983', floorMaterial: 'oak', wallColor: '#F1EBE1' };

export function makeItem(modelKey: ModelKey, partial: Partial<PlannerItem> = {}): PlannerItem {
  const f = MODEL_FOOTPRINT[modelKey];
  return {
    id: uid('it'),
    productId: null,
    modelKey,
    name: f.label,
    x: DEFAULT_ROOM.width / 2,
    y: DEFAULT_ROOM.depth / 2,
    rotation: 0,
    width: f.width,
    depth: f.depth,
    zones: {},
    ...partial,
  };
}

export function itemsFromTemplate(t: RoomTemplate): PlannerItem[] {
  return t.items.map((i) => ({ ...i, id: uid('it') }));
}

export function templateByKey(key: string | null | undefined): RoomTemplate | undefined {
  return PLANNER_TEMPLATES.find((t) => t.key === key);
}

export function itemScale(item: PlannerItem): [number, number, number] {
  const f = MODEL_FOOTPRINT[item.modelKey];
  return [item.width / f.width, 1, item.depth / f.depth];
}

/** Axis-aligned bounds of a (possibly rotated) item in metres. */
export function itemBounds(item: PlannerItem) {
  const a = (item.rotation * Math.PI) / 180;
  const c = Math.abs(Math.cos(a));
  const s = Math.abs(Math.sin(a));
  const w = item.width * c + item.depth * s;
  const d = item.width * s + item.depth * c;
  return { x0: item.x - w / 2, y0: item.y - d / 2, x1: item.x + w / 2, y1: item.y + d / 2, w, d };
}

export function overlaps(a: PlannerItem, b: PlannerItem): boolean {
  if (a.modelKey === 'rug' || b.modelKey === 'rug' || a.modelKey === 'pendant' || b.modelKey === 'pendant' || a.modelKey === 'art' || b.modelKey === 'art') return false;
  const A = itemBounds(a);
  const B = itemBounds(b);
  return A.x0 < B.x1 && A.x1 > B.x0 && A.y0 < B.y1 && A.y1 > B.y0;
}

export function clampToRoom(item: PlannerItem, room: PlannerRoom): PlannerItem {
  const b = itemBounds(item);
  const x = Math.min(Math.max(item.x, b.w / 2), room.width - b.w / 2);
  const y = Math.min(Math.max(item.y, b.d / 2), room.depth - b.d / 2);
  return { ...item, x: Number(x.toFixed(3)), y: Number(y.toFixed(3)) };
}

export const snap = (v: number, step = 0.05) => Math.round(v / step) * step;

export const ROOM_TYPES: { key: RoomKey; label: string }[] = [
  { key: 'living', label: 'Living Room' },
  { key: 'bedroom', label: 'Bedroom' },
  { key: 'dining', label: 'Dining Room' },
  { key: 'office', label: 'Home Office' },
];

export interface PlannerState {
  name: string;
  roomType: RoomKey;
  templateKey: string | null;
  room: PlannerRoom;
  items: PlannerItem[];
}

/** Renders the plan as an SVG string (used for saved-design thumbnails). */
export function planThumbnail(state: PlannerState, size = 360): string {
  const { room, items } = state;
  const pad = 16;
  const s = Math.min((size - pad * 2) / room.width, (size - pad * 2) / room.depth);
  const w = room.width * s;
  const h = room.depth * s;
  const ox = (size - w) / 2;
  const oy = (size - h) / 2;
  const shapes = items
    .map((i: PlannerItem) => {
      const [hex] = [i.zones.body?.hex ?? i.zones.upholstery?.hex ?? i.zones.top?.hex ?? '#A58B68'];
      const fill = i.modelKey === 'rug' ? (i.zones.body?.hex ?? '#D9CDBC') : hex;
      const rx = i.modelKey === 'sofa' || i.modelKey === 'armchair' || i.modelKey === 'bed' || i.modelKey === 'cushion' ? 6 : 2;
      return `<g transform="translate(${(ox + i.x * s).toFixed(1)} ${(oy + i.y * s).toFixed(1)}) rotate(${i.rotation})"><rect x="${(-i.width * s) / 2}" y="${(-i.depth * s) / 2}" width="${(i.width * s).toFixed(1)}" height="${(i.depth * s).toFixed(1)}" rx="${rx}" fill="${fill}" stroke="#302820" stroke-opacity="0.5" stroke-width="1"/></g>`;
    })
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><rect width="${size}" height="${size}" fill="#F7F4EE"/><rect x="${ox}" y="${oy}" width="${w}" height="${h}" fill="${room.floorColor}" stroke="#302820" stroke-width="2"/>${shapes}</svg>`;
}

export async function svgToDataUrl(svg: string): Promise<string | null> {
  return new Promise((resolve) => {
    try {
      const img = new Image();
      const blob = new Blob([svg], { type: 'image/svg+xml' });
      const url = URL.createObjectURL(blob);
      img.onload = () => {
        const c = document.createElement('canvas');
        c.width = 360;
        c.height = 360;
        const ctx = c.getContext('2d')!;
        ctx.drawImage(img, 0, 0, 360, 360);
        URL.revokeObjectURL(url);
        const data = c.toDataURL('image/jpeg', 0.8);
        resolve(data.length < 400_000 ? data : null);
      };
      img.onerror = () => resolve(null);
      img.src = url;
    } catch {
      resolve(null);
    }
  });
}
