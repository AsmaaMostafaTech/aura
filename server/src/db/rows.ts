/**
 * Database row shapes (snake_case, as returned by the drivers) and the mappers
 * that turn them into the camelCase API types from `shared/src/types`.
 */
import type {
  Address,
  Category,
  Collection,
  Coupon,
  CouponType,
  MaterialKey,
  ModelKey,
  Order,
  OrderStatusEvent,
  PaymentMethod,
  PaymentStatus,
  ProductDetail,
  ProductDimension,
  ProductImage,
  ProductOption,
  ProductOptionValue,
  ProductSummary,
  Review,
  ReviewStatus,
  RoomCamera,
  RoomDesign,
  RoomItem,
  RoomPalette,
  RoomScene,
  User,
  UserRole,
  UserStatus,
  ZoneKey,
} from '../../../shared/src/types';
import { parseDate, toIso, toSql } from '../utils/dates';

/* ------------------------------ helpers ------------------------------ */

export function parseJson<T>(value: unknown, fallback: T): T {
  if (value === null || value === undefined) return fallback;
  if (typeof value === 'object') return value as T;
  if (typeof value !== 'string') return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

export function toJson(value: unknown): string | null {
  return value === undefined || value === null ? null : JSON.stringify(value);
}

export function flag(value: unknown): boolean {
  return value === 1 || value === true || value === '1';
}

export function num(value: unknown, fallback = 0): number {
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) ? n : fallback;
}

export function nullableNum(value: unknown): number | null {
  return value === null || value === undefined ? null : num(value);
}

export function str(value: unknown): string {
  return value === null || value === undefined ? '' : String(value);
}

export function nullableStr(value: unknown): string | null {
  return value === null || value === undefined ? null : String(value);
}

/* ------------------------------ users ------------------------------ */

export interface UserRow {
  id: string;
  name: string;
  email: string;
  password_hash: string | null;
  role: UserRole;
  phone: string | null;
  avatar_url: string | null;
  provider: 'local' | 'google';
  provider_id: string | null;
  status: UserStatus;
  created_at: string;
  updated_at: string;
}

export function mapUser(row: UserRow): User {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    phone: row.phone ?? null,
    avatarUrl: row.avatar_url ?? null,
    provider: row.provider,
    status: row.status,
    createdAt: toIso(row.created_at) ?? new Date().toISOString(),
  };
}

/* --------------------------- categories / collections --------------------------- */

export interface CategoryRow {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  image_url: string | null;
  display_order: number;
  product_count?: number;
}

export function mapCategory(row: CategoryRow): Category {
  const out: Category = {
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description ?? '',
    imageUrl: row.image_url ?? null,
    displayOrder: num(row.display_order),
  };
  if (row.product_count !== undefined && row.product_count !== null) out.productCount = num(row.product_count);
  return out;
}

export interface CollectionRow {
  id: string;
  name: string;
  slug: string;
  tagline: string | null;
  description: string | null;
  image_url: string | null;
  display_order: number;
  is_featured: number | boolean;
  product_count?: number;
  is_following?: number | boolean | null;
}

export function mapCollection(row: CollectionRow): Collection {
  const out: Collection = {
    id: row.id,
    name: row.name,
    slug: row.slug,
    tagline: row.tagline ?? '',
    description: row.description ?? '',
    imageUrl: row.image_url ?? null,
    displayOrder: num(row.display_order),
    isFeatured: flag(row.is_featured),
  };
  if (row.product_count !== undefined && row.product_count !== null) out.productCount = num(row.product_count);
  if (row.is_following !== undefined && row.is_following !== null) out.isFollowing = flag(row.is_following);
  return out;
}

/* ------------------------------ products ------------------------------ */

export interface ProductRow {
  id: string;
  name: string;
  slug: string;
  tagline: string | null;
  description: string | null;
  details: string | null;
  dimensions: string | null;
  style: string;
  room: string;
  materials: string | null;
  model_key: string;
  category_id: string;
  price: number;
  compare_at_price: number | null;
  sku: string;
  stock: number;
  low_stock_threshold: number;
  is_active: number | boolean;
  is_featured: number | boolean;
  trending_rank: number | null;
  rating_average: number;
  rating_count: number;
  created_at: string;
  updated_at: string;
  units_sold?: number;
}

export interface ProductImageRow {
  id: string;
  product_id: string;
  url: string;
  alt: string | null;
  display_order: number;
}

export interface ProductOptionRow {
  id: string;
  product_id: string;
  name: string;
  kind: 'material' | 'color' | 'finish' | 'size';
  zone: string;
  display_order: number;
}

export interface ProductOptionValueRow {
  id: string;
  option_id: string;
  label: string;
  hex: string | null;
  swatch_url: string | null;
  material: string | null;
  scale: string | null;
  price_delta: number;
  sku_suffix: string;
  stock: number | null;
  is_default: number | boolean;
  display_order: number;
}

export interface ProductChildren {
  images: ProductImageRow[];
  options: ProductOptionRow[];
  values: ProductOptionValueRow[];
}

export function mapProductImage(row: ProductImageRow): ProductImage {
  return {
    id: row.id,
    url: row.url,
    alt: row.alt ?? '',
    displayOrder: num(row.display_order),
  };
}

export function mapProductOptionValue(row: ProductOptionValueRow): ProductOptionValue {
  const scale = parseJson<unknown>(row.scale, null);
  return {
    id: row.id,
    label: row.label,
    hex: row.hex ?? null,
    swatchUrl: row.swatch_url ?? null,
    material: (row.material as MaterialKey | null) ?? null,
    scale: Array.isArray(scale) && scale.length === 3 ? (scale as [number, number, number]) : null,
    priceDelta: num(row.price_delta),
    skuSuffix: row.sku_suffix ?? '',
    stock: nullableNum(row.stock),
    isDefault: flag(row.is_default),
  };
}

export function mapProductOptions(children: Pick<ProductChildren, 'options' | 'values'>): ProductOption[] {
  const valuesByOption = new Map<string, ProductOptionValueRow[]>();
  for (const v of children.values) {
    const list = valuesByOption.get(v.option_id) ?? [];
    list.push(v);
    valuesByOption.set(v.option_id, list);
  }
  return [...children.options]
    .sort((a, b) => num(a.display_order) - num(b.display_order) || a.id.localeCompare(b.id))
    .map((o) => ({
      id: o.id,
      name: o.name,
      kind: o.kind,
      zone: o.zone as ZoneKey,
      displayOrder: num(o.display_order),
      values: [...(valuesByOption.get(o.id) ?? [])]
        .sort((a, b) => num(a.display_order) - num(b.display_order) || a.id.localeCompare(b.id))
        .map(mapProductOptionValue),
    }));
}

export function parseDimensions(value: string | null): ProductDimension[] {
  const parsed = parseJson<unknown>(value, []);
  if (!Array.isArray(parsed)) return [];
  return parsed
    .filter((d): d is Record<string, unknown> => typeof d === 'object' && d !== null)
    .map((d) => ({ label: str(d.label), value: str(d.value) }));
}

export function productMaterials(row: Pick<ProductRow, 'materials'>): string[] {
  const parsed = parseJson<unknown>(row.materials, []);
  return Array.isArray(parsed) ? parsed.map((m) => String(m)) : [];
}

export const NEW_PRODUCT_DAYS = 30;
const NEW_PRODUCT_MS = NEW_PRODUCT_DAYS * 86_400_000;

export function isNewProduct(createdAt: string, now = Date.now()): boolean {
  const time = parseDate(createdAt)?.getTime();
  return time !== undefined && Number.isFinite(time) && now - time < NEW_PRODUCT_MS;
}

/** Builds the swatch strip: the first `color` option, else the coloured values of the first material option. */
export function productSwatches(options: ProductOption[]): { label: string; hex: string }[] {
  const colour = options.find((o) => o.kind === 'color');
  const source = colour ?? options.find((o) => o.kind === 'material');
  if (!source) return [];
  return source.values
    .filter((v) => (colour ? true : v.hex !== null))
    .slice(0, 5)
    .map((v) => ({ label: v.label, hex: v.hex ?? '#CCCCCC' }));
}

export interface ProductCategoryRef {
  id: string;
  name: string;
  slug: string;
}

export interface ProductCollectionRef {
  id: string;
  name: string;
  slug: string;
}

export function mapProductSummary(
  row: ProductRow,
  children: ProductChildren,
  category: ProductCategoryRef,
): ProductSummary {
  const images = [...children.images].sort((a, b) => num(a.display_order) - num(b.display_order) || a.id.localeCompare(b.id));
  const options = mapProductOptions(children);
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    tagline: row.tagline ?? '',
    price: num(row.price),
    compareAtPrice: nullableNum(row.compare_at_price),
    stock: num(row.stock),
    ratingAverage: num(row.rating_average),
    ratingCount: num(row.rating_count),
    style: row.style as ProductSummary['style'],
    room: row.room as ProductSummary['room'],
    modelKey: row.model_key as ModelKey,
    isFeatured: flag(row.is_featured),
    isNew: isNewProduct(row.created_at),
    image: images[0]?.url ?? '',
    hoverImage: images[1]?.url ?? null,
    category: { id: category.id, name: category.name, slug: category.slug },
    swatches: productSwatches(options),
  };
}

export function mapProductDetail(
  row: ProductRow,
  children: ProductChildren,
  category: ProductCategoryRef,
  collections: ProductCollectionRef[],
): ProductDetail {
  const options = mapProductOptions(children);
  const images = [...children.images]
    .sort((a, b) => num(a.display_order) - num(b.display_order) || a.id.localeCompare(b.id))
    .map(mapProductImage);
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    tagline: row.tagline ?? '',
    description: row.description ?? '',
    details: parseDimensions(row.details),
    dimensions: parseDimensions(row.dimensions),
    style: row.style as ProductDetail['style'],
    room: row.room as ProductDetail['room'],
    materials: productMaterials(row) as MaterialKey[],
    modelKey: row.model_key as ModelKey,
    categoryId: row.category_id,
    category: { id: category.id, name: category.name, slug: category.slug },
    collections: collections.map((c) => ({ id: c.id, name: c.name, slug: c.slug })),
    price: num(row.price),
    compareAtPrice: nullableNum(row.compare_at_price),
    sku: row.sku,
    stock: num(row.stock),
    lowStockThreshold: num(row.low_stock_threshold, 5),
    isActive: flag(row.is_active),
    isFeatured: flag(row.is_featured),
    trendingRank: nullableNum(row.trending_rank),
    ratingAverage: num(row.rating_average),
    ratingCount: num(row.rating_count),
    images,
    options,
    createdAt: toIso(row.created_at) ?? new Date().toISOString(),
    updatedAt: toIso(row.updated_at) ?? new Date().toISOString(),
  };
}

/* ------------------------------ reviews ------------------------------ */

export interface ReviewRow {
  id: string;
  product_id: string;
  user_id: string;
  rating: number;
  title: string | null;
  body: string | null;
  status: ReviewStatus;
  verified_purchase: number | boolean;
  created_at: string;
  user_name?: string;
  product_name?: string;
  product_slug?: string;
}

export function mapReview(row: ReviewRow): Review {
  return {
    id: row.id,
    productId: row.product_id,
    rating: num(row.rating),
    title: row.title ?? '',
    body: row.body ?? '',
    status: row.status,
    verifiedPurchase: flag(row.verified_purchase),
    user: { id: row.user_id, name: str(row.user_name) },
    createdAt: toIso(row.created_at) ?? new Date().toISOString(),
  };
}

/* ------------------------------ orders ------------------------------ */

export interface OrderRow {
  id: string;
  user_id: string | null;
  number: string;
  status: Order['status'];
  payment_status: PaymentStatus;
  payment_method: PaymentMethod | null;
  payment_intent_id: string | null;
  email: string;
  subtotal: number;
  discount: number;
  shipping: number;
  tax: number;
  total: number;
  coupon_code: string | null;
  coupon_type: string | null;
  coupon_value: number | null;
  shipping_address: string;
  status_history: string;
  notes: string | null;
  placed_at: string;
  updated_at: string;
}

export interface OrderItemRow {
  id: string;
  order_id: string;
  product_id: string | null;
  name: string;
  slug: string | null;
  sku: string;
  image_url: string | null;
  unit_price: number;
  quantity: number;
  options: string | null;
}

export function mapOrder(order: OrderRow, items: OrderItemRow[]): Order {
  const address = parseJson<Partial<Address>>(order.shipping_address, {});
  const shippingAddress: Address = {
    id: typeof address.id === 'string' ? address.id : undefined,
    label: typeof address.label === 'string' ? address.label : undefined,
    fullName: str(address.fullName),
    line1: str(address.line1),
    line2: address.line2 ?? null,
    city: str(address.city),
    state: str(address.state),
    postalCode: str(address.postalCode),
    country: str(address.country),
    phone: str(address.phone),
  };
  const history = parseJson<OrderStatusEvent[]>(order.status_history, []);
  return {
    id: order.id,
    number: order.number,
    status: order.status,
    paymentStatus: order.payment_status,
    paymentMethod: order.payment_method ?? null,
    paymentIntentId: order.payment_intent_id ?? null,
    subtotal: num(order.subtotal),
    discount: num(order.discount),
    shipping: num(order.shipping),
    tax: num(order.tax),
    total: num(order.total),
    coupon:
      order.coupon_code && order.coupon_type
        ? { code: order.coupon_code, type: order.coupon_type as CouponType, value: num(order.coupon_value) }
        : null,
    items: items.map((it) => ({
      id: it.id,
      productId: it.product_id ?? null,
      name: it.name,
      slug: it.slug ?? null,
      sku: it.sku,
      imageUrl: it.image_url ?? null,
      unitPrice: num(it.unit_price),
      quantity: num(it.quantity),
      options: parseJson<{ name: string; value: string }[]>(it.options, []),
      lineTotal: num(it.unit_price) * num(it.quantity),
    })),
    shippingAddress,
    email: order.email,
    userId: order.user_id ?? null,
    placedAt: toIso(order.placed_at) ?? new Date().toISOString(),
    statusHistory: history,
  };
}

/* ------------------------------ coupons ------------------------------ */

export interface CouponRow {
  id: string;
  code: string;
  type: CouponType;
  value: number;
  min_subtotal: number;
  max_discount: number | null;
  usage_limit: number | null;
  used_count: number;
  starts_at: string | null;
  ends_at: string | null;
  is_active: number | boolean;
}

export function mapCoupon(row: CouponRow): Coupon {
  return {
    id: row.id,
    code: row.code,
    type: row.type,
    value: num(row.value),
    minSubtotal: num(row.min_subtotal),
    maxDiscount: nullableNum(row.max_discount),
    usageLimit: nullableNum(row.usage_limit),
    usedCount: num(row.used_count),
    startsAt: toIso(row.starts_at),
    endsAt: toIso(row.ends_at),
    isActive: flag(row.is_active),
  };
}

/* ------------------------------ rooms ------------------------------ */

export interface RoomRow {
  id: string;
  name: string;
  slug: string;
  tagline: string | null;
  description: string | null;
  palette: string;
  camera: string;
  is_active: number | boolean;
  display_order: number;
}

export interface RoomItemRow {
  id: string;
  room_id: string;
  product_id: string | null;
  model_key: string;
  label: string;
  position: string;
  rotation: number;
  scale: string;
  zones: string | null;
  featured: number | boolean;
  sort_order: number;
}

function triple(value: unknown): [number, number, number] {
  const parsed = parseJson<unknown>(value, null);
  if (Array.isArray(parsed) && parsed.length === 3 && parsed.every((n) => typeof n === 'number')) {
    return parsed as [number, number, number];
  }
  return [0, 0, 0];
}

export function mapRoomItem(row: RoomItemRow): RoomItem {
  return {
    id: row.id,
    productId: row.product_id ?? null,
    modelKey: row.model_key as ModelKey,
    label: row.label,
    position: triple(row.position),
    rotation: num(row.rotation),
    scale: triple(row.scale),
    zones: parseJson<RoomItem['zones']>(row.zones, {}),
    featured: flag(row.featured),
  };
}

export function mapRoomScene(
  row: RoomRow,
  items: RoomItemRow[],
  productPrice: Map<string, number>,
): RoomScene {
  const mappedItems = [...items]
    .sort((a, b) => num(a.sort_order) - num(b.sort_order) || a.id.localeCompare(b.id))
    .map(mapRoomItem);
  let totalValue = 0;
  for (const item of mappedItems) {
    if (item.productId && productPrice.has(item.productId)) totalValue += productPrice.get(item.productId)!;
  }
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    tagline: row.tagline ?? '',
    description: row.description ?? '',
    palette: parseJson<RoomPalette>(row.palette, {
      floor: '#CCCCCC',
      floorMaterial: 'oak',
      wall: '#FFFFFF',
      wallAccent: '#EEEEEE',
      trim: '#FFFFFF',
      rug: '#DDDDDD',
      ceiling: '#FFFFFF',
      lighting: 'day',
    }),
    camera: parseJson<RoomCamera>(row.camera, { position: [5, 2, 7], target: [3, 1, 2], fov: 40 }),
    items: mappedItems,
    displayOrder: num(row.display_order),
    totalValue,
  };
}

/* ------------------------------ room designs ------------------------------ */

export interface RoomDesignRow {
  id: string;
  user_id: string;
  name: string;
  room_type: string;
  template_key: string | null;
  room: string;
  items: string;
  thumbnail: string | null;
  created_at: string;
  updated_at: string;
}

/* ------------------------------ assistant ------------------------------ */

export interface AssistantMessageRow {
  id: string;
  user_id: string | null;
  role: 'user' | 'assistant';
  content: string;
  products: string | null;
  created_at: string;
}

export { toSql };
