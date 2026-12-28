# AURA Frontend Guide (read before writing any UI code)

Stack: React 19, Vite 8, TypeScript 7 (strict), Tailwind CSS v4 (CSS-first theme in `src/index.css`), Framer Motion 15,
React Router 7, TanStack Query 5, Zustand 5, react-hook-form 7 + zod 4, lucide-react icons, Recharts 3.
Path aliases: `@/` → `client/src`, `@shared/` → `shared/src` (types + constants). **Never edit files outside your ownership list.**

## 1. Art direction — what AURA looks like

Luxury interior-design magazine meets architectural studio. Editorial, warm, restrained.

- **Layout**: generous whitespace, asymmetric grids (12-col with varied spans), full-bleed images, hairline rules instead of boxes. Avoid rows of identical bordered cards; prefer text + image compositions and offset mosaics. Content width `container-x` (max 1480px, fluid gutters). Section padding `py-section`.
- **Shape**: square corners by default (`rounded-none`); `rounded-sm` only for tiny controls; pills only for filters/tags. Shadows only when floating (`shadow-paper`, `shadow-float`). No gradients except subtle image scrims for text legibility (`bg-gradient-to-t from-espresso/60 to-transparent`).
- **Colour tokens (use these classes, never raw hex in UI)**: `bg-canvas` (page), `bg-surface` (elevated panel), `bg-surface-2` (subtle fill / image placeholder), `text-ink` (primary text), `text-ink-soft`, `text-ink-muted` (secondary), `text-ink-faint` (placeholders), `border-line` / `border-line-strong`, `text-accent` / `bg-accent` (bronze, used sparingly for eyebrows, links, focus, highlights), `bg-ink text-canvas` (primary button / dark sections), `bg-ivory`, `bg-beige`, `bg-sand`, `bg-espresso`, `text-success|danger|warning`. All tokens flip automatically in dark mode (`.dark` on `<html>`). Brand palette classes `ivory beige sand espresso charcoal bronze bronze-light` also exist.
- **Typography**: headlines use the display serif automatically on `h1–h3` and with the class `font-display` / `serif`. Fluid sizes: `text-display-xl|lg|md|sm` (set line-height automatically). Body/UI = `font-sans` (Manrope) at 13–16px, `leading-relaxed` for paragraphs. Labels = the `eyebrow` utility (11px, uppercase, 0.22em tracking, semibold) — typically `eyebrow text-accent` or `eyebrow text-ink-muted`. Buttons are uppercase 0.14em tracking by default. Numerals that change: add `tabular`.
- **Iconography**: lucide-react at 16–20px, `strokeWidth={1.5}`. Never filled icons except the active wishlist heart.
- **Imagery**: always via `<ImageSmart src alt className sizes />` (fade-in, placeholder, error state). Product photos 4:5, rooms 16:9 or 4:3, editorial 3:2 or 4:5. Use `object-cover`.
- **Motion**: everything eases with `ease-out-expo` (0.16,1,0.3,1); durations 0.3–0.9s. Reveal on scroll with `<Reveal>` / `<Stagger>` + `staggerItem`. Hover: images scale 1.04–1.06 over 1.2s, links underline via `link-underline`, buttons darken. Never bounce/flash/spin (except loaders). Respect `prefers-reduced-motion` (global CSS handles it).
- **Cursor**: add `data-cursor="view|drag|rotate"` (+ `data-cursor-label="Shop all"`) on large clickable images / canvas areas; the global custom cursor does the rest. Nothing to initialise.
- **Dark mode**: never hardcode `bg-white`/`text-black`; use tokens. If a section must stay dark in both themes (immersive rooms), use `bg-espresso text-ivory`.
- **Empty / loading / error states are mandatory** for every data view: `Skeleton` grids while loading, `EmptyState` (title, description, action) when empty, `ErrorState` with retry on failure.

## 2. Components you must reuse (`@/components/ui` barrel)

```tsx
import { Button, Input, Textarea, Select, Checkbox, Modal, Drawer, FieldShell, useToast,
         Eyebrow, Price, Badge, StatusBadge, Spinner, Skeleton, EmptyState, ErrorState, PageLoader,
         SectionHeader, Reveal, Stagger, staggerItem, RatingStars, Swatch, Segmented, QuantityStepper,
         Pagination, ImageSmart, AspectRatio, ConfirmDialog, Tip } from '@/components/ui';
```
- `Button` — `variant: 'primary'|'outline'|'ghost'|'accent'|'light'|'danger'`, `size: 'sm'|'md'|'lg'|'icon'`, `loading`, `full`, `icon`, `iconRight`, and EITHER `to` (router link), `href`, or plain button props (`onClick`, `type`, `disabled`).
- `Input/Textarea/Select` — props `label, hint, error, leading` + native props; designed for `react-hook-form` `register`/`Controller`. `Select` takes `options: {value,label}[]` + `placeholder`. `Checkbox` takes `label`.
- `Modal` — `open, onClose, title, description, size: 'sm'|'md'|'lg'|'xl'|'full', footer, children`. `Drawer` — `open, onClose, title, footer, width` (e.g. `'max-w-lg'`).
- `useToast()` → `toast({ title, description?, kind?: 'success'|'error'|'info', action?: { label, onClick } })`.
- `Price cents compareAt size`, `Badge tone`, `StatusBadge status`, `RatingStars value onChange size count`, `Swatch hex label selected onClick size`, `Segmented options value onChange`, `QuantityStepper value onChange`, `Pagination page totalPages onChange`, `ConfirmDialog open title description confirmLabel danger loading onConfirm onCancel`, `Tip label` (icon-button tooltips).
- Product: `ProductCard product index ratio priority` (`@/components/product/ProductCard`), `ProductRow product onAdd onOpen`, `WishlistButton active onClick`, `useAddToCart()` → `(product, qty, options, origin?)` adds + toast + fly animation, `VariantPicker options selection onChange compact` and `defaultSelection / resolveVariant` from `@/lib/variant` (price, sku, outOfStock, options[] for checkout, zones, scale). `QuickViewModal` is global: `useUiStore.getState().setQuickView(slug)`.
- Layout: `Navbar`, `AnnouncementBar`, `Footer`, `CartDrawer`, `SearchOverlay` are already mounted globally in `App.tsx`. Pages render inside `<main>`; do not add another nav/footer. The navbar is transparent over `/` and `/rooms*` and becomes glass on scroll — on other pages give the page a `bg-canvas` background and start content below `pt-28` (announcement 32px + nav 72px).
- Utilities (`@/lib/utils`): `cn`, `formatPrice(cents)`, `formatDate`, `discountPercent`, `initials`, `slugify`, `uid`, `clamp`, `toQuery`, `mediaUrl`. Constants from `@shared/constants`: `STYLES, ROOMS, MATERIALS, ZONE_LABELS, ORDER_STATUS_LABELS, FREE_SHIPPING_THRESHOLD, SHIPPING_FEE, TAX_RATE, PLANNER_TEMPLATES`.

## 3. Data & state

- API client: `@/services` exports typed functions grouped by domain (`authApi, productsApi, catalogApi, wishlistApi, configApi, checkoutApi, roomsApi, designsApi, assistantApi, miscApi, adminApi`) plus `ApiError` (`status, code, details`) and `get/post/put/del/upload`. All requests send cookies (`credentials: 'include'`). Error body shape: `{ error: { message, code?, details?: Record<field, message> } }`.
- Server state: TanStack Query (`useQuery`, `useMutation`, `useQueryClient`, `invalidateQueries`). Query keys convention: `['products', filters]`, `['product', slug]`, `['wishlist']`, `['orders']`, `['designs']`, `['admin', 'products', query]`, `['admin', 'overview', days]`…
- Client state (Zustand): `useAuthStore` (`user, status: 'loading'|'authed'|'anon', login, signup, logout, refresh, updateProfile via authApi`), `useCartStore` (`lines: CartLine[], add, remove, setQuantity, clear, coupon, setCoupon`, `selectCartCount`, `selectCartSubtotal`; CartLine = `{ key, productId, slug, name, image, price, quantity, options: { optionId, valueId, name, value }[], stock }`), `useWishlistStore` (`ids, toggle, has, hydrate`), `useThemeStore` (`theme, toggle`), `useUiStore` (`cartOpen, setCartOpen, searchOpen, setSearchOpen, assistantOpen, setAssistantOpen, quickView, setQuickView`).
- Hooks (`@/hooks`): `useDebounce, useMediaQuery, useIsDesktop, usePrefersReducedMotion, useScrollDirection, useLockBodyScroll, useOutsideClick, useEventListener, useAsync`.
- Forms: `useForm({ resolver: zodResolver(schema) })`; on API `details` errors use `setError(field, { message })`; show a form-level error with the server message otherwise. Passwords ≥ 8 chars. Email regex validation.

## 4. Routes (already declared in `App.tsx` — only implement the page files you own)

`/` Home · `/shop` (+ query `category, collection, style, room, material, minPrice, maxPrice, sort, q, page, inStock`) · `/collections/:slug` · `/product/:slug` · `/rooms`, `/rooms/:slug` · `/planner` · `/design-intelligence` · `/wishlist` · `/bag` · `/login` · `/signup` · `/forgot-password` · `/reset-password?token=` · `/checkout` · `/order/:id/confirmation` · `/account?tab=profile|orders|designs|following|recent` · `/account/orders/:id` · `/admin/*` (own layout, no site navbar/footer).
Pages must be **default exports** (`export default function XPage()`). Read query params with `useSearchParams`; keep filters in the URL so links from the navbar/mega-menu work (`/shop?category=living-room`, `/shop?collection=bedroom`, `/shop?style=japandi`).

## 5. Checkout contract (important)

`POST /orders` body: `{ items: [{ productId, quantity, options: Record<optionId, valueId> }], shippingAddress: Address, couponCode?, paymentMethod: 'stripe' | 'test', saveAddress?, notes? }` → `{ order, payment: { provider, clientSecret, publishableKey } }`. Payment provider comes from `configApi.get()` → `payment.provider` (`'stripe'` when `STRIPE_SECRET_KEY` is set, else `'test'`).
- `test`: after creating the order call `checkoutApi.pay(order.id)` to mark it paid, then navigate to `/order/:id/confirmation`.
- `stripe`: load Stripe.js with `loadStripe(publishableKey)` from `@stripe/stripe-js`, mount `PaymentElement` via `Elements` using `clientSecret`, confirm with `stripe.confirmPayment({ elements, redirect: 'if_required' })`; on success refetch the order (the webhook marks it paid; also poll `checkoutApi.order(id)` every 2s up to 10 times) and navigate to the confirmation page. Show the card form only when Stripe is configured — otherwise render the branded **"Test payment environment"** panel (a non-functional-looking but honest note: "Sandbox — no card is charged") and the Pay button.
- Pricing display must use `checkoutApi.validateCoupon(code, subtotal)` for the discount/shipping/tax figures, and never trust the client cart total: the server returns the authoritative `order.total`.
- Coupons seeded: `WELCOME10` (10%), `AURA15` (15%, min $1,000), `FREESHIP` (free shipping). `STUDIO25` is expired (good for the invalid state).

## 6. Admin conventions

- `/admin` renders `AdminApp` (your own layout: left sidebar `w-60` on desktop with nav groups, top bar with search/user, collapsible on mobile). Nested routes: `/admin` (overview), `/admin/products`, `/admin/products/new`, `/admin/products/:id/edit`, `/admin/categories`, `/admin/inventory`, `/admin/orders`, `/admin/orders/:id`, `/admin/customers`, `/admin/discounts`, `/admin/reviews`, `/admin/rooms`, `/admin/analytics`.
- Guard: wrap the layout content with `RequireAdmin` exported from `@/App` (`import { RequireAdmin } from '@/App'`).
- Tables: hairline rows (`divide-y divide-line`), `text-[13px]`, uppercase eyebrow headers, sticky header on long lists, row hover `hover:bg-surface-2/60`, status via `StatusBadge`, money via `formatPrice`. Filtering via URL query params. Every table: loading skeleton, empty state, error state, pagination (`Pagination`). Destructive actions use `ConfirmDialog`. Mutations invalidate admin queries and toast on success/failure.
- Charts: Recharts, colours from tokens (`#A58B68` bronze, `#302820` espresso, `#C9BBA8` sand, `#E8DFD2` beige, `#5f7f5a` success), thin axes, no grid clutter, custom tooltip styled as a small `bg-surface border-line shadow-paper` card. Wrap charts in `ResponsiveContainer height={260}`.
- Product form: name, tagline, description, category select, style select, room select, materials multi-select chips, modelKey select (from `MODEL_FOOTPRINT` in `@shared/constants`), price/compareAt in dollars (convert to cents), stock, lowStockThreshold, isActive/isFeatured/trendingRank, images (URL list + upload via `adminApi.upload(file)`), options editor (groups with kind/zone/name and values label/hex/material/priceDelta/stock). submitting the exact `ProductDetail`-like shape (`images: [{url, alt}]`, `options: [{name, kind, zone, values: [{label, hex, material, priceDelta, stock, isDefault}]}]`).

## 7. Quality checklist before you report
`npm run typecheck -w client` passes (zero errors, and you must not have broken files you don't own). Every button/link/form works and calls the real API. Loading/empty/error states exist. Responsive at 390px, 768px, 1440px (use Tailwind `sm:`/`lg:`). No raw hex colours, no `bg-white`, no `rounded-xl` cards, no emoji, no lorem ipsum. No `any` where a type exists in `@shared/types`.
