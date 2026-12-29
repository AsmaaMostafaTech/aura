# AURA REST API contract

Base path: `/api`. All responses are JSON. Errors use `400/401/403/404/409/422/429/500` with body
`{ "error": { "message": string, "code"?: string, "details"?: { field: string } } }`.
Validation errors use `422` with `details` keyed by field name. Unauthenticated → `401`, wrong role → `403`.
Auth uses an httpOnly cookie `aura_token` (JWT, 7d). Clients send `credentials: 'include'`.
Types referenced below live in `shared/src/types.ts`.

Health: `GET /api/health` → `{ status: 'ok', db: 'mysql' | 'sqlite', time }`.
Config: `GET /api/config` → `{ payment: PaymentConfig, googleAuth: boolean, assistant: AssistantConfig }`.

## Auth
| Method | Path | Auth | Notes |
|---|---|---|---|
| POST | /auth/signup | – | `{ name, email, password }` → `AuthResponse`. bcrypt, 201. |
| POST | /auth/login | – | `{ email, password }` → `AuthResponse`. 401 on bad creds, 403 if blocked. |
| POST | /auth/logout | – | clears cookie → `{ ok: true }` |
| GET | /auth/me | user | → `User` |
| PUT | /auth/profile | user | `{ name?, phone?, currentPassword?, newPassword? }` → `User` (422 if currentPassword wrong) |
| POST | /auth/forgot-password | – | `{ email }` → `{ ok: true, devResetUrl?: string }` (always ok; devResetUrl only in local development when mail is unconfigured; `emailUnavailable: true` in production without mail) |
| POST | /auth/reset-password | – | `{ token, password }` → `{ ok: true }` |
| GET | /auth/google | – | 302 to Google (501 `{ error }` when GOOGLE_CLIENT_ID missing) |
| GET | /auth/google/callback | – | exchanges code, sets cookie, 302 to `/auth/google/success` |

## Catalog
| Method | Path | Auth | Notes |
|---|---|---|---|
| GET | /products | – | Query = `ProductFilters` → `Paged<ProductSummary>` |
| GET | /products/facets | – | → `CatalogFacets` |
| GET | /products/:slug | – | → `ProductDetail` |
| GET | /products/:slug/related | – | `?limit=4` → `ProductSummary[]` (same style or category) |
| GET | /products/:id/reviews | – | `?page&pageSize&sort` → `Paged<Review>` + header `X-Review-Summary`? No — returns `{ items, total, page, pageSize, totalPages, summary: ReviewSummary }` |
| POST | /products/:id/reviews | user | `ReviewInput` → `Review` (status pending; verifiedPurchase if user bought it) |
| GET | /products/:id/reviews/summary | – | → `ReviewSummary` |
| POST | /products/:id/view | user | records a view → `{ ok: true }` |
| GET | /me/recently-viewed | user | `?limit=12` → `RecentlyViewed[]` |
| GET | /me/recommendations | user/– | `?limit=8` → `ProductSummary[]` (content-based: orders + wishlist + views) |
| GET | /search/suggest | – | `?q=` → `SearchSuggestions` |
| GET | /categories | – | → `Category[]` (with productCount) |
| GET | /collections | – | `?featured=1` → `Collection[]` (isFollowing when authed) |
| GET | /collections/:slug | – | → `Collection` |
| POST | /collections/:id/follow | user | toggles → `{ following: boolean }` |

## Wishlist
| GET | /wishlist | user | → `ProductSummary[]` |
| POST | /wishlist/:productId | user | toggles → `{ wishlisted: boolean }` |

## Cart helpers
| POST | /coupons/validate | – | `{ code, subtotal }` → `CouponValidation` |

## Orders
| POST | /orders | user | `CheckoutInput` → `CreateOrderResult` (201). Server re-prices every line, checks stock, validates coupon, decrements stock, increments coupon usage. Emits socket `order:created`. |
| GET | /orders | user | → `Order[]` (mine, newest first) |
| GET | /orders/:id | user | → `Order` (owner or admin) |
| POST | /orders/:id/pay | user | test gateway only (403 when Stripe is configured) → `Order` paid |
| POST | /orders/:id/cancel | user | only while `pending` → `Order` (restores stock) |
| POST | /webhooks/stripe | – | raw body + `STRIPE_WEBHOOK_SECRET` verification → marks paid |

## Room explorer
| GET | /rooms | – | → `RoomScene[]` (items included) |
| GET | /rooms/:slug | – | → `RoomScene` |

## Room planner designs
| GET | /designs | user | → `RoomDesignSummary[]` |
| POST | /designs | user | `{ name, roomType, templateKey?, room, items }` → `RoomDesign` (201) |
| GET | /designs/:id | user | → `RoomDesign` |
| PUT | /designs/:id | user | same body as POST → `RoomDesign` |
| DELETE | /designs/:id | user | → `{ ok: true }` |

## AURA Design Intelligence
| GET | /assistant/config | – | → `AssistantConfig` |
| POST | /assistant/chat | user | `AssistantChatInput` → `AssistantMessage` (503 with `code: 'AI_NOT_CONFIGURED'` when no key). The answer is ALSO streamed over socket.io (`assistant:token`, `assistant:done`) to the requesting socket when the client passes `socketId`. Tools: `search_products`, `get_product`, `materials_guide`. |
| GET | /assistant/history | user | `?limit=50` → `AssistantMessage[]` |
| DELETE | /assistant/history | user | → `{ ok: true }` |

## Misc
| POST | /newsletter | – | `{ email }` → `{ ok: true }` (idempotent) |

## Admin (role admin or superadmin)
| GET | /admin/overview | `?days=30` → `AdminOverview` |
| GET | /admin/products | query `ProductFilters` + `sku&status` → `Paged<AdminProductRow>` |
| POST | /admin/products | full product body incl. images/options JSON → `ProductDetail` |
| GET | /admin/products/:id | → `ProductDetail` |
| PUT | /admin/products/:id | → `ProductDetail` |
| DELETE | /admin/products/:id | → `{ ok: true }` |
| PUT | /admin/products/:id/stock | `{ stock, lowStockThreshold? }` → `ProductDetail` |
| POST | /admin/uploads | multipart `file` (jpeg/png/webp, ≤8MB) → `{ url }` (Cloudinary when configured, else `/uploads/<name>`) |
| GET/POST/PUT/DELETE | /admin/categories[/:id] | → `Category` |
| GET/POST/PUT/DELETE | /admin/collections[/:id] | body may include `productIds: string[]` → `Collection` |
| GET/POST/PUT/DELETE | /admin/coupons[/:id] | → `Coupon` |
| GET | /admin/orders | `?status&q&page&pageSize` → `Paged<AdminOrderRow>` |
| GET | /admin/orders/:id | → `Order` |
| PUT | /admin/orders/:id/status | `{ status }` → `Order` (emits socket `order:updated`) |
| GET | /admin/customers | `?q&page&pageSize` → `Paged<AdminCustomer>` |
| GET | /admin/customers/:id | → `AdminCustomer & { orders: AdminOrderRow[] }` |
| PUT | /admin/customers/:id | `{ status? }` → `AdminCustomer` |
| PUT | /admin/customers/:id/role | `{ role }` **superadmin** → `AdminCustomer` |
| GET | /admin/reviews | `?status&q&page&pageSize` → `Paged<AdminReviewRow>` |
| PUT | /admin/reviews/:id/moderate | `{ status: 'approved' | 'rejected' }` → `AdminReviewRow` (recomputes product rating) |
| GET/POST/PUT/DELETE | /admin/rooms[/:id] | room scene CRUD → `RoomScene` |
| GET | /admin/inventory | `?threshold=low` → `AdminProductRow[]` |

## Socket.io
Namespace `/`. Server → client events: `order:created` (Order), `order:updated` (Order), `assistant:token`
(`{ requestId, delta }`), `assistant:done` (`{ requestId, message: AssistantMessage }`), `assistant:error`
(`{ requestId, message }`). Client → server: `assistant:subscribe` (`{ requestId }`).
