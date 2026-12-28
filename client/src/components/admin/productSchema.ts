import { z } from 'zod';
import type { MaterialKey, ModelKey, ProductDetail, RoomKey, StyleKey, ZoneKey } from '@shared/types';
import { MATERIALS, MODEL_FOOTPRINT, ROOMS, STYLES } from '@shared/constants';

export const STYLE_KEYS = STYLES.map((s) => s.key) as [StyleKey, ...StyleKey[]];
export const ROOM_KEYS = ROOMS.map((r) => r.key) as [RoomKey, ...RoomKey[]];
export const MATERIAL_KEYS = MATERIALS.map((m) => m.key) as [MaterialKey, ...MaterialKey[]];
export const MODEL_KEYS = Object.keys(MODEL_FOOTPRINT) as [ModelKey, ...ModelKey[]];
export const ZONE_KEYS: ZoneKey[] = ['upholstery', 'legs', 'top', 'shade', 'body', 'linen', 'pot', 'frame', 'accent'];

export const productScalarSchema = z.object({
  name: z.string().trim().min(2, 'Name is required'),
  slug: z.string().trim().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Lowercase letters, numbers and hyphens only'),
  sku: z.string().trim().min(1, 'SKU is required'),
  tagline: z.string().trim().min(1, 'Tagline is required'),
  description: z.string().trim().min(20, 'Description is required'),
  categoryId: z.string().min(1, 'Choose a category'),
  style: z.enum(STYLE_KEYS, { error: 'Choose a style' }),
  room: z.enum(ROOM_KEYS, { error: 'Choose a room' }),
  modelKey: z.enum(MODEL_KEYS, { error: 'Choose a 3D model' }),
  price: z.number({ error: 'Enter a price' }).positive('Price must be greater than zero'),
  compareAtPrice: z.number({ error: 'Enter a valid amount' }).positive().nullable(),
  stock: z.number({ error: 'Enter the stock' }).int('Whole numbers only').min(0, 'Cannot be negative'),
  lowStockThreshold: z.number({ error: 'Enter a threshold' }).int('Whole numbers only').min(0, 'Cannot be negative'),
  isActive: z.boolean(),
  isFeatured: z.boolean(),
  trendingRank: z.number({ error: 'Enter a rank' }).int().positive().nullable(),
});
export type ProductScalarValues = z.infer<typeof productScalarSchema>;

export interface ProductImageInput { id?: string; url: string; alt: string; displayOrder: number }
export interface ProductOptionValueInput { id?: string; label: string; hex: string | null; material: MaterialKey | null; priceDelta: number; skuSuffix: string; stock: number | null; isDefault: boolean; scale: [number, number, number] | null }
export interface ProductOptionInput { id?: string; name: string; kind: 'material' | 'color' | 'finish' | 'size'; zone: ZoneKey; displayOrder: number; values: ProductOptionValueInput[] }
export interface ProductPayload extends ProductScalarValues {
  materials: MaterialKey[];
  images: ProductImageInput[];
  options: ProductOptionInput[];
  dimensions: { label: string; value: string }[];
  details: { label: string; value: string }[];
}

/** Full payload validation (array editors are validated here, not by react-hook-form). */
export const productPayloadSchema = productScalarSchema.extend({
  materials: z.array(z.enum(MATERIAL_KEYS)).min(1, 'Pick at least one material'),
  images: z.array(z.object({ url: z.string().min(1, 'Image URL is required'), alt: z.string() })).min(1, 'Add at least one image'),
  options: z.array(
    z.object({
      name: z.string().trim().min(1, 'Option name is required'),
      values: z.array(z.object({ label: z.string().trim().min(1, 'Value label is required') })).min(1, 'Each option needs at least one value'),
    }),
  ),
});

export const emptyScalarValues: ProductScalarValues = {
  name: '', slug: '', sku: '', tagline: '', description: '', categoryId: '', style: 'modern', room: 'living', modelKey: 'sofa',
  price: NaN, compareAtPrice: null, stock: 0, lowStockThreshold: 5, isActive: false, isFeatured: false, trendingRank: null,
};

export function scalarFromProduct(p: ProductDetail): ProductScalarValues {
  return {
    name: p.name, slug: p.slug, sku: p.sku, tagline: p.tagline, description: p.description, categoryId: p.categoryId,
    style: p.style, room: p.room, modelKey: p.modelKey, price: p.price / 100, compareAtPrice: p.compareAtPrice ? p.compareAtPrice / 100 : null,
    stock: p.stock, lowStockThreshold: p.lowStockThreshold, isActive: p.isActive, isFeatured: p.isFeatured, trendingRank: p.trendingRank,
  };
}

/** ProductDetail → API body (dollars are already cents on the server type). */
export function productToPayload(p: ProductDetail): ProductPayload {
  return {
    ...scalarFromProduct(p),
    price: p.price, compareAtPrice: p.compareAtPrice,
    materials: p.materials.filter((m): m is MaterialKey => (MATERIAL_KEYS as readonly string[]).includes(m)),
    images: p.images.map((i, n) => ({ id: i.id, url: i.url, alt: i.alt, displayOrder: i.displayOrder ?? n })),
    options: p.options.map((o, n) => ({
      id: o.id, name: o.name, kind: o.kind, zone: o.zone, displayOrder: o.displayOrder ?? n,
      values: o.values.map((v) => ({ id: v.id, label: v.label, hex: v.hex, material: v.material, priceDelta: v.priceDelta, skuSuffix: v.skuSuffix, stock: v.stock, isDefault: v.isDefault, scale: v.scale })),
    })),
    dimensions: p.dimensions.map((d) => ({ label: d.label, value: d.value })),
    details: p.details.map((d) => ({ label: d.label, value: d.value })),
  };
}
