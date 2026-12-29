import { get, post, put, del, upload } from './api';
import type {
  Address,
  AdminCustomer,
  AdminOrderRow,
  AdminOverview,
  AdminProductRow,
  AdminReviewRow,
  AssistantChatInput,
  AssistantConfig,
  AssistantMessage,
  AuthResponse,
  CatalogFacets,
  Category,
  CheckoutInput,
  Collection,
  Coupon,
  CouponValidation,
  CreateOrderResult,
  Order,
  OrderStatus,
  Paged,
  PaymentConfig,
  ProductDetail,
  ProductFilters,
  ProductSummary,
  RecentlyViewed,
  Review,
  ReviewInput,
  RoomDesign,
  RoomDesignSummary,
  RoomScene,
  SearchSuggestions,
  User,
} from '@shared/types';

export * from './api';

// Auth ---------------------------------------------------------------------
export const authApi = {
  me: () => get<User>('/auth/me'),
  login: (email: string, password: string) => post<AuthResponse>('/auth/login', { email, password }),
  signup: (name: string, email: string, password: string) => post<AuthResponse>('/auth/signup', { name, email, password }),
  logout: () => post<{ ok: true }>('/auth/logout'),
  updateProfile: (body: { name?: string; phone?: string; currentPassword?: string; newPassword?: string }) => put<User>('/auth/profile', body),
  forgotPassword: (email: string) => post<{ ok: true; devResetUrl?: string; emailUnavailable?: boolean }>('/auth/forgot-password', { email }),
  resetPassword: (token: string, password: string) => post<{ ok: true }>('/auth/reset-password', { token, password }),
};

// Catalog ------------------------------------------------------------------
export const productsApi = {
  list: (filters: ProductFilters, signal?: AbortSignal) => get<Paged<ProductSummary>>('/products', filters, signal),
  facets: () => get<CatalogFacets>('/products/facets'),
  detail: (slug: string, signal?: AbortSignal) => get<ProductDetail>(`/products/${slug}`, undefined, signal),
  related: (slug: string, limit = 4) => get<ProductSummary[]>(`/products/${slug}/related`, { limit }),
  suggest: (q: string) => get<SearchSuggestions>('/search/suggest', { q }),
  reviews: (id: string, page = 1, pageSize = 6, sort = 'newest') =>
    get<Paged<Review> & { summary: { average: number; count: number; distribution: { star: number; count: number }[] } }>(`/products/${id}/reviews`, { page, pageSize, sort }),
  addReview: (id: string, body: ReviewInput) => post<Review>(`/products/${id}/reviews`, body),
  recordView: (id: string) => post<{ ok: true }>(`/products/${id}/view`).catch(() => null),
  recentlyViewed: (limit = 12) => get<RecentlyViewed[]>('/me/recently-viewed', { limit }),
  recommendations: (limit = 8, signal?: AbortSignal) => get<ProductSummary[]>('/me/recommendations', { limit }, signal),
};

export const catalogApi = {
  categories: () => get<Category[]>('/categories'),
  collections: (featured?: boolean) => get<Collection[]>('/collections', featured ? { featured: 1 } : undefined),
  collection: (slug: string) => get<Collection>(`/collections/${slug}`),
  follow: (id: string) => post<{ following: boolean }>(`/collections/${id}/follow`),
};

export const wishlistApi = {
  list: () => get<ProductSummary[]>('/wishlist'),
  toggle: (productId: string) => post<{ wishlisted: boolean }>(`/wishlist/${productId}`),
};

export const configApi = {
  get: () => get<{ payment: PaymentConfig; googleAuth: boolean; assistant: AssistantConfig }>('/config'),
};

// Checkout -----------------------------------------------------------------
export const checkoutApi = {
  validateCoupon: (code: string, subtotal: number) => post<CouponValidation>('/coupons/validate', { code, subtotal }),
  createOrder: (body: CheckoutInput) => post<CreateOrderResult>('/orders', body),
  orders: () => get<Order[]>('/orders'),
  order: (id: string) => get<Order>(`/orders/${id}`),
  pay: (id: string) => post<Order>(`/orders/${id}/pay`),
  cancel: (id: string) => post<Order>(`/orders/${id}/cancel`),
};

// Rooms & planner ----------------------------------------------------------
export const roomsApi = {
  list: () => get<RoomScene[]>('/rooms'),
  detail: (slug: string) => get<RoomScene>(`/rooms/${slug}`),
};

export const designsApi = {
  list: () => get<RoomDesignSummary[]>('/designs'),
  get: (id: string) => get<RoomDesign>(`/designs/${id}`),
  create: (body: Partial<RoomDesign>) => post<RoomDesign>('/designs', body),
  update: (id: string, body: Partial<RoomDesign>) => put<RoomDesign>(`/designs/${id}`, body),
  remove: (id: string) => del<{ ok: true }>(`/designs/${id}`),
};

// Assistant ----------------------------------------------------------------
export const assistantApi = {
  config: () => get<AssistantConfig>('/assistant/config'),
  chat: (body: AssistantChatInput) => post<AssistantMessage>('/assistant/chat', body),
  history: (limit = 50) => get<AssistantMessage[]>('/assistant/history', { limit }),
  clear: () => del<{ ok: true }>('/assistant/history'),
};

export const miscApi = {
  newsletter: (email: string) => post<{ ok: true }>('/newsletter', { email }),
};

// Admin --------------------------------------------------------------------
export type AdminListQuery = Record<string, string | number | boolean | undefined>;
export const adminApi = {
  overview: (days = 30) => get<AdminOverview>('/admin/overview', { days }),
  products: (q: AdminListQuery) => get<Paged<AdminProductRow>>('/admin/products', q),
  product: (id: string) => get<ProductDetail>(`/admin/products/${id}`),
  createProduct: (body: unknown) => post<ProductDetail>('/admin/products', body),
  updateProduct: (id: string, body: unknown) => put<ProductDetail>(`/admin/products/${id}`, body),
  deleteProduct: (id: string) => del<{ ok: true }>(`/admin/products/${id}`),
  updateStock: (id: string, stock: number, lowStockThreshold?: number) => put<ProductDetail>(`/admin/products/${id}/stock`, { stock, lowStockThreshold }),
  upload: (file: File) => upload<{ url: string }>('/admin/uploads', file, file.name),
  categories: () => get<Category[]>('/admin/categories'),
  createCategory: (body: Partial<Category>) => post<Category>('/admin/categories', body),
  updateCategory: (id: string, body: Partial<Category>) => put<Category>(`/admin/categories/${id}`, body),
  deleteCategory: (id: string) => del<{ ok: true }>(`/admin/categories/${id}`),
  collections: () => get<Collection[]>('/admin/collections'),
  createCollection: (body: unknown) => post<Collection>('/admin/collections', body),
  updateCollection: (id: string, body: unknown) => put<Collection>(`/admin/collections/${id}`, body),
  deleteCollection: (id: string) => del<{ ok: true }>(`/admin/collections/${id}`),
  coupons: () => get<Coupon[]>('/admin/coupons'),
  createCoupon: (body: Partial<Coupon>) => post<Coupon>('/admin/coupons', body),
  updateCoupon: (id: string, body: Partial<Coupon>) => put<Coupon>(`/admin/coupons/${id}`, body),
  deleteCoupon: (id: string) => del<{ ok: true }>(`/admin/coupons/${id}`),
  orders: (q: AdminListQuery) => get<Paged<AdminOrderRow>>('/admin/orders', q),
  order: (id: string) => get<Order>(`/admin/orders/${id}`),
  updateOrderStatus: (id: string, status: OrderStatus) => put<Order>(`/admin/orders/${id}/status`, { status }),
  customers: (q: AdminListQuery) => get<Paged<AdminCustomer>>('/admin/customers', q),
  customer: (id: string) => get<AdminCustomer & { orders: AdminOrderRow[] }>(`/admin/customers/${id}`),
  updateCustomer: (id: string, body: { status?: 'active' | 'blocked' }) => put<AdminCustomer>(`/admin/customers/${id}`, body),
  changeRole: (id: string, role: 'customer' | 'admin' | 'superadmin') => put<AdminCustomer>(`/admin/customers/${id}/role`, { role }),
  reviews: (q: AdminListQuery) => get<Paged<AdminReviewRow>>('/admin/reviews', q),
  moderateReview: (id: string, status: 'approved' | 'rejected') => put<AdminReviewRow>(`/admin/reviews/${id}/moderate`, { status }),
  rooms: () => get<RoomScene[]>('/admin/rooms'),
  createRoom: (body: unknown) => post<RoomScene>('/admin/rooms', body),
  updateRoom: (id: string, body: unknown) => put<RoomScene>(`/admin/rooms/${id}`, body),
  deleteRoom: (id: string) => del<{ ok: true }>(`/admin/rooms/${id}`),
  inventory: (threshold?: 'low') => get<AdminProductRow[]>('/admin/inventory', { threshold }),
};

export type { Address };
