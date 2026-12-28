/**
 * AURA shared domain types.
 * Used by the React client, the Express API, the seeder and the 3D furniture library.
 * Prices are integer cents (USD). Dates are ISO-8601 strings.
 */

// ---------------------------------------------------------------------------
// Enumerations
// ---------------------------------------------------------------------------

export type UserRole = 'customer' | 'admin' | 'superadmin';
export type UserStatus = 'active' | 'blocked';

export type StyleKey =
  | 'modern'
  | 'scandinavian'
  | 'midCentury'
  | 'minimalist'
  | 'japandi'
  | 'industrial'
  | 'bohemian';

export type RoomKey = 'living' | 'bedroom' | 'dining' | 'office' | 'any';

/** Procedural 3D furniture models available in the client's furniture library. */
export type ModelKey =
  | 'sofa'
  | 'armchair'
  | 'coffeeTable'
  | 'sideTable'
  | 'diningTable'
  | 'diningChair'
  | 'bed'
  | 'nightstand'
  | 'sideboard'
  | 'shelf'
  | 'desk'
  | 'officeChair'
  | 'floorLamp'
  | 'tableLamp'
  | 'pendant'
  | 'rug'
  | 'plant'
  | 'vase'
  | 'mirror'
  | 'cushion'
  | 'art'
  | 'bench'
  | 'book'
  | 'bowl';

/** Material slots a 3D model exposes for customisation. */
export type ZoneKey =
  | 'upholstery'
  | 'legs'
  | 'top'
  | 'shade'
  | 'body'
  | 'linen'
  | 'pot'
  | 'frame'
  | 'accent';

export type MaterialKey =
  | 'boucle'
  | 'velvet'
  | 'linen'
  | 'leather'
  | 'oak'
  | 'walnut'
  | 'ash'
  | 'blackMetal'
  | 'brass'
  | 'ceramic'
  | 'marble'
  | 'glass'
  | 'wool'
  | 'rattan'
  | 'paper';

export type OrderStatus = 'pending' | 'paid' | 'shipped' | 'delivered' | 'cancelled';
export type PaymentStatus = 'unpaid' | 'paid' | 'refunded' | 'failed';
export type PaymentMethod = 'stripe' | 'test';
export type ReviewStatus = 'pending' | 'approved' | 'rejected';
export type CouponType = 'percent' | 'fixed' | 'freeship';

// ---------------------------------------------------------------------------
// Users & auth
// ---------------------------------------------------------------------------

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  phone: string | null;
  avatarUrl: string | null;
  provider: 'local' | 'google';
  status: UserStatus;
  createdAt: string;
}

export interface Address {
  id?: string;
  label?: string;
  fullName: string;
  line1: string;
  line2?: string | null;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  phone: string;
}

export interface AuthResponse {
  user: User;
}

// ---------------------------------------------------------------------------
// Catalog
// ---------------------------------------------------------------------------

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  imageUrl: string | null;
  displayOrder: number;
  productCount?: number;
}

export interface Collection {
  id: string;
  name: string;
  slug: string;
  tagline: string;
  description: string;
  imageUrl: string | null;
  displayOrder: number;
  isFeatured: boolean;
  productCount?: number;
  isFollowing?: boolean;
}

export interface ProductImage {
  id: string;
  url: string;
  alt: string;
  displayOrder: number;
}

export interface ProductOptionValue {
  id: string;
  label: string;
  /** Swatch colour used by the UI and the 3D viewer. */
  hex: string | null;
  /** Optional photo swatch (e.g. a wood grain). */
  swatchUrl: string | null;
  /** 3D material preset applied to the option's zone. */
  material: MaterialKey | null;
  /** Size variants scale the 3D model (relative to the default). */
  scale: [number, number, number] | null;
  priceDelta: number;
  skuSuffix: string;
  stock: number | null;
  isDefault: boolean;
}

export interface ProductOption {
  id: string;
  name: string;
  /** What the option changes: a material, a colour or the size. */
  kind: 'material' | 'color' | 'finish' | 'size';
  zone: ZoneKey;
  displayOrder: number;
  values: ProductOptionValue[];
}

export interface ProductDimension {
  label: string;
  value: string;
}

export interface ProductDetail {
  id: string;
  name: string;
  slug: string;
  tagline: string;
  description: string;
  details: ProductDimension[];
  dimensions: ProductDimension[];
  style: StyleKey;
  room: RoomKey;
  materials: MaterialKey[];
  modelKey: ModelKey;
  categoryId: string;
  category: Pick<Category, 'id' | 'name' | 'slug'>;
  collections: Pick<Collection, 'id' | 'name' | 'slug'>[];
  price: number;
  compareAtPrice: number | null;
  sku: string;
  stock: number;
  lowStockThreshold: number;
  isActive: boolean;
  isFeatured: boolean;
  trendingRank: number | null;
  ratingAverage: number;
  ratingCount: number;
  images: ProductImage[];
  options: ProductOption[];
  createdAt: string;
  updatedAt: string;
}

export interface ProductSummary {
  id: string;
  name: string;
  slug: string;
  tagline: string;
  price: number;
  compareAtPrice: number | null;
  stock: number;
  ratingAverage: number;
  ratingCount: number;
  style: StyleKey;
  room: RoomKey;
  modelKey: ModelKey;
  isFeatured: boolean;
  isNew: boolean;
  image: string;
  hoverImage: string | null;
  category: Pick<Category, 'id' | 'name' | 'slug'>;
  swatches: { label: string; hex: string }[];
}

export interface ProductFilters {
  q?: string;
  ids?: string; // comma separated product ids (bypasses other filters)
  category?: string; // slug
  collection?: string; // slug
  style?: string; // comma separated StyleKeys
  room?: string; // comma separated RoomKeys
  material?: string; // comma separated MaterialKeys
  minPrice?: number;
  maxPrice?: number;
  sort?: 'featured' | 'newest' | 'priceAsc' | 'priceDesc' | 'rating' | 'popular';
  page?: number;
  pageSize?: number;
  inStock?: boolean;
  trending?: boolean;
}

export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface CatalogFacets {
  styles: { key: StyleKey; label: string; count: number }[];
  rooms: { key: RoomKey; label: string; count: number }[];
  materials: { key: MaterialKey; label: string; count: number }[];
  priceRange: { min: number; max: number };
  categories: Category[];
}

export interface SearchSuggestions {
  products: Pick<ProductSummary, 'id' | 'name' | 'slug' | 'image' | 'price'>[];
  categories: Pick<Category, 'id' | 'name' | 'slug'>[];
  collections: Pick<Collection, 'id' | 'name' | 'slug'>[];
  styles: { key: StyleKey; label: string }[];
  query: string;
}

// ---------------------------------------------------------------------------
// Reviews
// ---------------------------------------------------------------------------

export interface Review {
  id: string;
  productId: string;
  rating: number;
  title: string;
  body: string;
  status: ReviewStatus;
  verifiedPurchase: boolean;
  user: { id: string; name: string };
  createdAt: string;
}

export interface ReviewSummary {
  average: number;
  count: number;
  distribution: { star: number; count: number }[];
}

export interface ReviewInput {
  rating: number;
  title: string;
  body: string;
}

// ---------------------------------------------------------------------------
// Wishlist / views / recommendations
// ---------------------------------------------------------------------------

export interface RecentlyViewed {
  productId: string;
  viewedAt: string;
  product: ProductSummary;
}

// ---------------------------------------------------------------------------
// Orders & checkout
// ---------------------------------------------------------------------------

export interface CartLineInput {
  productId: string;
  quantity: number;
  options: Record<string, string>; // optionId -> valueId
}

export interface OrderItem {
  id: string;
  productId: string | null;
  name: string;
  slug: string | null;
  sku: string;
  imageUrl: string | null;
  unitPrice: number;
  quantity: number;
  options: { name: string; value: string }[];
  lineTotal: number;
}

export interface OrderStatusEvent {
  status: OrderStatus;
  at: string;
  note?: string;
}

export interface Order {
  id: string;
  number: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod | null;
  paymentIntentId: string | null;
  subtotal: number;
  discount: number;
  shipping: number;
  tax: number;
  total: number;
  coupon: { code: string; type: CouponType; value: number } | null;
  items: OrderItem[];
  shippingAddress: Address;
  email: string;
  userId: string | null;
  placedAt: string;
  statusHistory: OrderStatusEvent[];
}

export interface CouponValidation {
  valid: boolean;
  reason?: string;
  coupon: { code: string; type: CouponType; value: number } | null;
  discount: number;
  shipping: number;
  subtotal: number;
  total: number;
}

export interface Coupon {
  id: string;
  code: string;
  type: CouponType;
  value: number;
  minSubtotal: number;
  maxDiscount: number | null;
  usageLimit: number | null;
  usedCount: number;
  startsAt: string | null;
  endsAt: string | null;
  isActive: boolean;
}

export interface PaymentConfig {
  provider: 'stripe' | 'test';
  publishableKey: string | null;
}

export interface CheckoutInput {
  items: CartLineInput[];
  shippingAddress: Address;
  couponCode?: string | null;
  paymentMethod: PaymentMethod;
  saveAddress?: boolean;
  notes?: string;
}

export interface CreateOrderResult {
  order: Order;
  payment: {
    provider: 'stripe' | 'test';
    clientSecret: string | null;
    publishableKey: string | null;
  };
}

// ---------------------------------------------------------------------------
// Room explorer (immersive showroom)
// ---------------------------------------------------------------------------

export interface ZoneOverride {
  hex?: string;
  material?: MaterialKey;
}

export interface RoomItem {
  id: string;
  productId: string | null;
  modelKey: ModelKey;
  label: string;
  position: [number, number, number];
  rotation: number; // radians around Y
  scale: [number, number, number];
  zones: Partial<Record<ZoneKey, ZoneOverride>>;
  /** Marks the primary, must-see pieces of the scene. */
  featured?: boolean;
}

export interface RoomPalette {
  floor: string;
  floorMaterial: 'oak' | 'walnut' | 'ash' | 'stone' | 'concrete';
  wall: string;
  wallAccent: string;
  trim: string;
  rug: string;
  ceiling: string;
  lighting: 'day' | 'evening' | 'night';
}

export interface RoomCamera {
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
}

export interface RoomScene {
  id: string;
  name: string;
  slug: string;
  tagline: string;
  description: string;
  palette: RoomPalette;
  camera: RoomCamera;
  items: RoomItem[];
  displayOrder: number;
  totalValue: number;
}

// ---------------------------------------------------------------------------
// Room planner
// ---------------------------------------------------------------------------

export interface PlannerItem {
  id: string;
  productId: string | null;
  modelKey: ModelKey;
  name: string;
  /** Centre position in metres, origin at the room's top-left corner. */
  x: number;
  y: number;
  rotation: number; // degrees
  width: number; // metres (x axis when rotation = 0)
  depth: number; // metres (y axis when rotation = 0)
  zones: Partial<Record<ZoneKey, ZoneOverride>>;
}

export interface PlannerRoom {
  width: number; // metres
  depth: number; // metres
  floorColor: string;
  floorMaterial: 'oak' | 'walnut' | 'ash' | 'stone' | 'concrete';
  wallColor: string;
}

export interface RoomDesign {
  id: string;
  name: string;
  roomType: RoomKey;
  templateKey: string | null;
  room: PlannerRoom;
  items: PlannerItem[];
  thumbnail: string | null;
  estimatedTotal: number;
  createdAt: string;
  updatedAt: string;
}

export interface RoomDesignSummary {
  id: string;
  name: string;
  roomType: RoomKey;
  templateKey: string | null;
  thumbnail: string | null;
  itemCount: number;
  estimatedTotal: number;
  updatedAt: string;
}

export interface RoomTemplate {
  key: string;
  name: string;
  roomType: RoomKey;
  description: string;
  room: PlannerRoom;
  items: Omit<PlannerItem, 'id'>[];
}

// ---------------------------------------------------------------------------
// AURA Design Intelligence (assistant)
// ---------------------------------------------------------------------------

export interface AssistantProductRef {
  productId: string;
}

export interface AssistantMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  products: ProductSummary[];
  createdAt: string;
}

export interface AssistantConfig {
  enabled: boolean;
  model: string | null;
  provider: string;
  reason?: string;
}

export interface AssistantChatInput {
  message: string;
  history: { role: 'user' | 'assistant'; content: string }[];
  context?: {
    style?: StyleKey | null;
    room?: RoomKey | null;
    budget?: { min?: number; max?: number } | null;
    productId?: string | null;
  };
}

// ---------------------------------------------------------------------------
// Admin
// ---------------------------------------------------------------------------

export interface AdminCustomer {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  phone: string | null;
  ordersCount: number;
  totalSpent: number;
  lastOrderAt: string | null;
  createdAt: string;
}

export interface AdminOrderRow {
  id: string;
  number: string;
  customer: string;
  email: string;
  total: number;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  itemsCount: number;
  placedAt: string;
}

export interface AdminProductRow extends ProductSummary {
  sku: string;
  lowStockThreshold: number;
  isActive: boolean;
  trendingRank: number | null;
  categoryId: string;
  updatedAt: string;
}

export interface AdminReviewRow extends Review {
  product: { id: string; name: string; slug: string };
}

export interface AdminOverview {
  range: { from: string; to: string; days: number };
  kpis: {
    revenue: number;
    orders: number;
    customers: number;
    aov: number;
    revenueChange: number;
    ordersChange: number;
    customersChange: number;
    pendingOrders: number;
    lowStockCount: number;
    pendingReviews: number;
  };
  revenueByDay: { date: string; revenue: number; orders: number }[];
  salesByCategory: { name: string; revenue: number; orders: number }[];
  salesByStyle: { name: string; revenue: number }[];
  topProducts: { id: string; name: string; slug: string; units: number; revenue: number }[];
  recentOrders: AdminOrderRow[];
  lowStock: { id: string; name: string; slug: string; sku: string; stock: number }[];
}

export interface ApiError {
  error: { message: string; code?: string; details?: Record<string, string> };
}
