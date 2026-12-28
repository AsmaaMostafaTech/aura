import type { MaterialKey, ModelKey, RoomKey, RoomTemplate, StyleKey, ZoneKey } from './types';

export const BRAND = {
  name: 'AURA',
  tagline: 'Make Space for Beautiful Living.',
  currency: 'USD',
  supportEmail: 'concierge@aura.studio',
};

export const CENTS_PER_DOLLAR = 100;

export const STYLES: { key: StyleKey; label: string; description: string }[] = [
  { key: 'modern', label: 'Modern', description: 'Clean lines, quiet luxury, contemporary silhouettes.' },
  { key: 'scandinavian', label: 'Scandinavian', description: 'Light woods, soft neutrals and honest craft.' },
  { key: 'midCentury', label: 'Mid-Century', description: 'Organic curves, tapered legs and warm walnut.' },
  { key: 'minimalist', label: 'Minimalist', description: 'Only what matters, rendered beautifully.' },
  { key: 'japandi', label: 'Japandi', description: 'The calm meeting of Japanese wabi-sabi and Nordic warmth.' },
  { key: 'industrial', label: 'Industrial', description: 'Raw materials, black steel and urban character.' },
  { key: 'bohemian', label: 'Bohemian', description: 'Layered textures, natural fibres and global craft.' },
];

export const ROOMS: { key: RoomKey; label: string }[] = [
  { key: 'living', label: 'Living Room' },
  { key: 'bedroom', label: 'Bedroom' },
  { key: 'dining', label: 'Dining Room' },
  { key: 'office', label: 'Home Office' },
  { key: 'any', label: 'Any Room' },
];

export const MATERIALS: { key: MaterialKey; label: string; description: string }[] = [
  { key: 'boucle', label: 'Bouclé', description: 'A looped wool-blend weave with a soft, cloud-like hand feel. Durable and naturally stain resistant.' },
  { key: 'velvet', label: 'Velvet', description: 'Dense cotton pile with a deep, light-catching lustre. Best kept out of direct sunlight.' },
  { key: 'linen', label: 'Linen', description: 'Breathable European flax that softens beautifully with age. Naturally temperature regulating.' },
  { key: 'leather', label: 'Leather', description: 'Full-grain, vegetable-tanned hide that develops a rich patina over time.' },
  { key: 'oak', label: 'Oak', description: 'FSC-certified European oak with a matte natural oil finish.' },
  { key: 'walnut', label: 'Walnut', description: 'American black walnut, hand-finished with hardwax oil for depth and warmth.' },
  { key: 'ash', label: 'Ash', description: 'Pale, tight-grained ash with a soapy matte finish.' },
  { key: 'blackMetal', label: 'Black Steel', description: 'Powder-coated steel with a soft matte black finish.' },
  { key: 'brass', label: 'Brushed Brass', description: 'Solid brass, lightly brushed and lacquered to age gracefully.' },
  { key: 'ceramic', label: 'Ceramic', description: 'Hand-thrown stoneware, glazed in small batches.' },
  { key: 'marble', label: 'Marble', description: 'Honed Carrara marble with a smooth, unpolished surface.' },
  { key: 'glass', label: 'Glass', description: 'Mouth-blown opal glass, diffusing a soft ambient glow.' },
  { key: 'wool', label: 'Wool', description: 'Undyed, hand-loomed New Zealand wool.' },
  { key: 'rattan', label: 'Rattan', description: 'Steam-bent natural rattan, woven by hand.' },
  { key: 'paper', label: 'Paper', description: 'Mulberry paper shade, treated for durability.' },
];

export const ZONE_LABELS: Record<ZoneKey, string> = {
  upholstery: 'Upholstery',
  legs: 'Legs & frame',
  top: 'Table top',
  shade: 'Shade',
  body: 'Body',
  linen: 'Bedding',
  pot: 'Pot',
  frame: 'Frame',
  accent: 'Accent',
};

/** Default footprint (metres) for each procedural model, used by the planner and the explorer. */
export const MODEL_FOOTPRINT: Record<ModelKey, { width: number; depth: number; height: number; label: string }> = {
  sofa: { width: 2.2, depth: 0.95, height: 0.8, label: 'Sofa' },
  armchair: { width: 0.85, depth: 0.9, height: 0.8, label: 'Armchair' },
  coffeeTable: { width: 1.1, depth: 0.6, height: 0.38, label: 'Coffee table' },
  sideTable: { width: 0.45, depth: 0.45, height: 0.5, label: 'Side table' },
  diningTable: { width: 1.9, depth: 0.95, height: 0.75, label: 'Dining table' },
  diningChair: { width: 0.5, depth: 0.55, height: 0.82, label: 'Dining chair' },
  bed: { width: 1.7, depth: 2.15, height: 1.0, label: 'Bed' },
  nightstand: { width: 0.5, depth: 0.42, height: 0.55, label: 'Nightstand' },
  sideboard: { width: 1.8, depth: 0.45, height: 0.72, label: 'Sideboard' },
  shelf: { width: 0.9, depth: 0.35, height: 1.9, label: 'Shelf' },
  desk: { width: 1.4, depth: 0.7, height: 0.75, label: 'Desk' },
  officeChair: { width: 0.6, depth: 0.6, height: 1.0, label: 'Office chair' },
  floorLamp: { width: 0.42, depth: 0.42, height: 1.6, label: 'Floor lamp' },
  tableLamp: { width: 0.3, depth: 0.3, height: 0.55, label: 'Table lamp' },
  pendant: { width: 0.45, depth: 0.45, height: 1.2, label: 'Pendant' },
  rug: { width: 2.6, depth: 1.8, height: 0.02, label: 'Rug' },
  plant: { width: 0.6, depth: 0.6, height: 1.5, label: 'Plant' },
  vase: { width: 0.26, depth: 0.26, height: 0.42, label: 'Vase' },
  mirror: { width: 0.8, depth: 0.06, height: 1.8, label: 'Mirror' },
  cushion: { width: 0.5, depth: 0.5, height: 0.14, label: 'Cushion' },
  art: { width: 1.2, depth: 0.04, height: 0.9, label: 'Wall art' },
  bench: { width: 1.2, depth: 0.4, height: 0.45, label: 'Bench' },
  book: { width: 0.3, depth: 0.22, height: 0.04, label: 'Books' },
  bowl: { width: 0.3, depth: 0.3, height: 0.1, label: 'Bowl' },
};

export const ORDER_STATUS_LABELS = {
  pending: 'Pending',
  paid: 'Paid',
  shipped: 'Shipped',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
} as const;

/** Shipping fee in cents; orders above this subtotal ship free. */
export const FREE_SHIPPING_THRESHOLD = 15000;
export const SHIPPING_FEE = 1200;
export const TAX_RATE = 0.08;

export const PLANNER_TEMPLATES: RoomTemplate[] = [
  {
    key: 'modern-living',
    name: 'Modern Living Room',
    roomType: 'living',
    description: 'A low, linear composition in ivory and walnut with a sculptural accent chair.',
    room: { width: 5.2, depth: 4.2, floorColor: '#C9B394', floorMaterial: 'oak', wallColor: '#F1EBE1' },
    items: [
      { productId: null, modelKey: 'rug', name: 'Rug', x: 2.6, y: 2.35, rotation: 0, width: 3, depth: 2, zones: { body: { hex: '#D9CDBC' } } },
      { productId: null, modelKey: 'sofa', name: 'Sofa', x: 2.6, y: 3.5, rotation: 0, width: 2.2, depth: 0.95, zones: { upholstery: { hex: '#E9E2D4', material: 'boucle' }, legs: { material: 'walnut' } } },
      { productId: null, modelKey: 'coffeeTable', name: 'Coffee table', x: 2.6, y: 2.3, rotation: 0, width: 1.1, depth: 0.6, zones: { top: { material: 'marble' }, legs: { material: 'blackMetal' } } },
      { productId: null, modelKey: 'armchair', name: 'Armchair', x: 0.9, y: 2.2, rotation: 60, width: 0.85, depth: 0.9, zones: { upholstery: { hex: '#A58B68', material: 'velvet' }, legs: { material: 'brass' } } },
      { productId: null, modelKey: 'sideboard', name: 'Sideboard', x: 2.6, y: 0.3, rotation: 0, width: 1.8, depth: 0.45, zones: { body: { material: 'walnut' }, legs: { material: 'blackMetal' } } },
      { productId: null, modelKey: 'floorLamp', name: 'Floor lamp', x: 4.6, y: 3.5, rotation: 0, width: 0.42, depth: 0.42, zones: { shade: { material: 'paper' }, legs: { material: 'brass' } } },
      { productId: null, modelKey: 'plant', name: 'Plant', x: 0.5, y: 3.6, rotation: 0, width: 0.6, depth: 0.6, zones: { pot: { material: 'ceramic' } } },
    ],
  },
  {
    key: 'scandinavian-bedroom',
    name: 'Scandinavian Bedroom',
    roomType: 'bedroom',
    description: 'Pale ash, washed linen and a single warm light for slow mornings.',
    room: { width: 4.4, depth: 4.6, floorColor: '#D9C9AE', floorMaterial: 'ash', wallColor: '#F4F0E8' },
    items: [
      { productId: null, modelKey: 'rug', name: 'Rug', x: 2.2, y: 3.1, rotation: 0, width: 2.8, depth: 2, zones: { body: { hex: '#E6DDCF' } } },
      { productId: null, modelKey: 'bed', name: 'Bed', x: 2.2, y: 2.3, rotation: 0, width: 1.7, depth: 2.15, zones: { upholstery: { hex: '#E4DACB', material: 'linen' }, linen: { hex: '#F2ECE2' }, legs: { material: 'ash' } } },
      { productId: null, modelKey: 'nightstand', name: 'Nightstand', x: 3.5, y: 1.3, rotation: 0, width: 0.5, depth: 0.42, zones: { body: { material: 'ash' }, legs: { material: 'ash' } } },
      { productId: null, modelKey: 'nightstand', name: 'Nightstand', x: 0.9, y: 1.3, rotation: 0, width: 0.5, depth: 0.42, zones: { body: { material: 'ash' }, legs: { material: 'ash' } } },
      { productId: null, modelKey: 'tableLamp', name: 'Table lamp', x: 3.5, y: 1.3, rotation: 0, width: 0.3, depth: 0.3, zones: { shade: { material: 'paper' }, legs: { material: 'ceramic' } } },
      { productId: null, modelKey: 'bench', name: 'Bench', x: 2.2, y: 3.75, rotation: 0, width: 1.2, depth: 0.4, zones: { upholstery: { hex: '#D8CDBB', material: 'wool' }, legs: { material: 'ash' } } },
      { productId: null, modelKey: 'plant', name: 'Plant', x: 3.9, y: 3.9, rotation: 0, width: 0.6, depth: 0.6, zones: { pot: { material: 'ceramic' } } },
    ],
  },
  {
    key: 'minimalist-dining',
    name: 'Minimalist Dining Room',
    roomType: 'dining',
    description: 'A solid oak table, six honest chairs and one long pendant.',
    room: { width: 4.8, depth: 4.0, floorColor: '#BFA88B', floorMaterial: 'oak', wallColor: '#EFE9DF' },
    items: [
      { productId: null, modelKey: 'diningTable', name: 'Dining table', x: 2.4, y: 2.0, rotation: 0, width: 1.9, depth: 0.95, zones: { top: { material: 'oak' }, legs: { material: 'oak' } } },
      { productId: null, modelKey: 'diningChair', name: 'Chair', x: 1.8, y: 1.3, rotation: 0, width: 0.5, depth: 0.55, zones: { upholstery: { hex: '#E9E2D4', material: 'linen' }, legs: { material: 'oak' } } },
      { productId: null, modelKey: 'diningChair', name: 'Chair', x: 2.4, y: 1.3, rotation: 0, width: 0.5, depth: 0.55, zones: { upholstery: { hex: '#E9E2D4', material: 'linen' }, legs: { material: 'oak' } } },
      { productId: null, modelKey: 'diningChair', name: 'Chair', x: 3.0, y: 1.3, rotation: 0, width: 0.5, depth: 0.55, zones: { upholstery: { hex: '#E9E2D4', material: 'linen' }, legs: { material: 'oak' } } },
      { productId: null, modelKey: 'diningChair', name: 'Chair', x: 1.8, y: 2.7, rotation: 180, width: 0.5, depth: 0.55, zones: { upholstery: { hex: '#E9E2D4', material: 'linen' }, legs: { material: 'oak' } } },
      { productId: null, modelKey: 'diningChair', name: 'Chair', x: 2.4, y: 2.7, rotation: 180, width: 0.5, depth: 0.55, zones: { upholstery: { hex: '#E9E2D4', material: 'linen' }, legs: { material: 'oak' } } },
      { productId: null, modelKey: 'diningChair', name: 'Chair', x: 3.0, y: 2.7, rotation: 180, width: 0.5, depth: 0.55, zones: { upholstery: { hex: '#E9E2D4', material: 'linen' }, legs: { material: 'oak' } } },
      { productId: null, modelKey: 'pendant', name: 'Pendant', x: 2.4, y: 2.0, rotation: 0, width: 0.45, depth: 0.45, zones: { shade: { material: 'brass' } } },
      { productId: null, modelKey: 'sideboard', name: 'Sideboard', x: 2.4, y: 0.3, rotation: 0, width: 1.8, depth: 0.45, zones: { body: { material: 'oak' }, legs: { material: 'blackMetal' } } },
      { productId: null, modelKey: 'vase', name: 'Vase', x: 2.4, y: 2.0, rotation: 0, width: 0.26, depth: 0.26, zones: { body: { material: 'ceramic' } } },
    ],
  },
  {
    key: 'contemporary-office',
    name: 'Contemporary Home Office',
    roomType: 'office',
    description: 'A focused walnut desk, a supportive chair and storage that disappears into the wall.',
    room: { width: 4.0, depth: 3.6, floorColor: '#8E7659', floorMaterial: 'walnut', wallColor: '#ECE6DC' },
    items: [
      { productId: null, modelKey: 'desk', name: 'Desk', x: 2.0, y: 1.0, rotation: 0, width: 1.4, depth: 0.7, zones: { top: { material: 'walnut' }, legs: { material: 'blackMetal' } } },
      { productId: null, modelKey: 'officeChair', name: 'Office chair', x: 2.0, y: 1.9, rotation: 180, width: 0.6, depth: 0.6, zones: { upholstery: { hex: '#302820', material: 'leather' }, legs: { material: 'blackMetal' } } },
      { productId: null, modelKey: 'shelf', name: 'Shelf', x: 0.5, y: 1.8, rotation: 90, width: 0.9, depth: 0.35, zones: { body: { material: 'walnut' } } },
      { productId: null, modelKey: 'shelf', name: 'Shelf', x: 3.5, y: 1.8, rotation: 90, width: 0.9, depth: 0.35, zones: { body: { material: 'walnut' } } },
      { productId: null, modelKey: 'tableLamp', name: 'Table lamp', x: 1.4, y: 1.0, rotation: 0, width: 0.3, depth: 0.3, zones: { shade: { material: 'paper' }, legs: { material: 'brass' } } },
      { productId: null, modelKey: 'plant', name: 'Plant', x: 3.5, y: 3.0, rotation: 0, width: 0.6, depth: 0.6, zones: { pot: { material: 'ceramic' } } },
      { productId: null, modelKey: 'rug', name: 'Rug', x: 2.0, y: 1.6, rotation: 0, width: 2.6, depth: 1.8, zones: { body: { hex: '#CDBFA9' } } },
    ],
  },
];

export function formatPrice(cents: number): string {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: cents % 100 === 0 ? 0 : 2 }).format(cents / 100);
}
