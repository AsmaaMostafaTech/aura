/**
 * Programmatic seeder. `resetAndSeed` wipes every table and inserts the full
 * demo dataset (catalog, rooms, users, reviews, coupons, orders, wishlists,
 * designs). `seedIfEmpty` runs it on boot when the users table is empty.
 * Works on both drivers (sqlite + mysql) through the Db interface.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { PLANNER_TEMPLATES } from '../../../shared/src/constants';
import type { OrderStatus, PlannerItem } from '../../../shared/src/types';
import type { Db } from '../db';
import type { CouponRow } from '../db/rows';
import type { Env } from '../config/env';
import { addDaysSql, daysAgoSql, sqlNow, toSql } from '../utils/dates';
import { newId } from '../utils/ids';
import { SEED_DATA_DIR, SEED_IMAGES_DIR } from '../utils/paths';
import { hashPassword } from '../services/auth';
import { buildStatusHistory } from '../services/orders';
import { computePricing } from '../services/pricing';
import { recomputeProductRating } from '../services/ratings';

export interface SeedOptions {
  log?: (message: string) => void;
  uploadDir: string;
}

export interface SeedSummary {
  categories: number;
  collections: number;
  products: number;
  rooms: number;
  users: number;
  reviews: number;
  coupons: number;
  orders: number;
  wishlists: number;
  designs: number;
  subscribers: number;
  imagesCopied: number;
}

interface SeedCategory { slug: string; name: string; description: string; image: string }
interface SeedCollection { slug: string; name: string; tagline: string; description: string; image: string; displayOrder: number; isFeatured: boolean; productSlugs: string[] }
interface SeedValue { label: string; hex: string | null; material: string | null; scale: number[] | null; priceDelta: number; skuSuffix: string; stock: number | null; isDefault: boolean }
interface SeedOption { name: string; kind: 'material' | 'color' | 'finish' | 'size'; zone: string; values: SeedValue[]; displayOrder: number }
interface SeedProduct {
  name: string; slug: string; tagline: string; description: string; categoryId: string; style: string; room: string; materials: string[];
  modelKey: string; price: number; compareAtPrice: number | null; stock: number; lowStockThreshold: number; sku: string;
  images: { key: string; alt: string }[]; options: SeedOption[]; dimensions: { label: string; value: string }[]; details: { label: string; value: string }[];
  trendingRank: number | null; isFeatured: boolean; daysAgo: number;
}
interface SeedRoomItem { productSlug?: string; modelKey: string; label: string; position: number[]; rotation: number; scale: number[]; zones: Record<string, unknown>; featured?: boolean }
interface SeedRoom { name: string; slug: string; tagline: string; description: string; displayOrder: number; palette: Record<string, unknown>; camera: Record<string, unknown>; items: SeedRoomItem[] }

interface CatalogFile { categories: SeedCategory[]; collections: SeedCollection[]; products: SeedProduct[] }

function readJson<T>(name: string): T {
  return JSON.parse(fs.readFileSync(path.join(SEED_DATA_DIR, name), 'utf8')) as T;
}

/** Small deterministic PRNG so the demo dataset is reproducible. */
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const TABLES = [
  'assistant_messages', 'room_designs', 'room_items', 'rooms', 'order_items', 'orders', 'newsletter_subscribers', 'product_views',
  'collection_follows', 'wishlist_items', 'reviews', 'collection_products', 'product_option_values', 'product_options', 'product_images',
  'coupons', 'addresses', 'password_resets', 'products', 'collections', 'categories', 'users',
];

/* ------------------------------ people ------------------------------ */

const CUSTOMERS: { name: string; email: string }[] = [
  { name: 'Maya Thornton', email: 'maya.thornton@gmail.com' },
  { name: 'Daniel Okafor', email: 'daniel.okafor@outlook.com' },
  { name: 'Sofia Marchetti', email: 'sofia.marchetti@icloud.com' },
  { name: 'James Whitfield', email: 'james.whitfield@gmail.com' },
  { name: 'Priya Raman', email: 'priya.raman@yahoo.com' },
  { name: 'Lucas Bennett', email: 'lucas.bennett@gmail.com' },
  { name: 'Amelia Hart', email: 'amelia.hart@proton.me' },
  { name: 'Noah Lindqvist', email: 'noah.lindqvist@gmail.com' },
  { name: 'Isabelle Moreau', email: 'isabelle.moreau@orange.fr' },
  { name: 'Ethan Brooks', email: 'ethan.brooks@gmail.com' },
  { name: 'Chloé Dubois', email: 'chloe.dubois@gmail.com' },
  { name: 'Oliver Nakamura', email: 'oliver.nakamura@gmail.com' },
  { name: 'Grace Adeyemi', email: 'grace.adeyemi@yahoo.com' },
  { name: 'Henry Calloway', email: 'henry.calloway@icloud.com' },
];

/** Password for seeded accounts: from the environment, otherwise random. Never hard-coded. */
function seedPassword(key: string, who: string, log: (message: string) => void): string {
  const configured = (process.env[key] ?? '').trim();
  if (configured) return configured;
  const generated = crypto.randomBytes(12).toString('base64url');
  if (!process.env.VERCEL && process.env.NODE_ENV !== 'production') {
    log(`${who} password: ${generated} (set ${key} to choose your own)`);
  }
  return generated;
}

const ADDRESSES = [
  { line1: '148 Willow Lane', city: 'Portland', state: 'OR', postalCode: '97209' },
  { line1: '72 Beacon Street, Apt 4B', city: 'Boston', state: 'MA', postalCode: '02116' },
  { line1: '3010 Cedar Hollow Road', city: 'Austin', state: 'TX', postalCode: '78704' },
  { line1: '18 Marlow Court', city: 'Brooklyn', state: 'NY', postalCode: '11201' },
  { line1: '940 Larkspur Drive', city: 'San Diego', state: 'CA', postalCode: '92103' },
  { line1: '55 Juniper Way', city: 'Denver', state: 'CO', postalCode: '80211' },
];

/* ------------------------------ reviews ------------------------------ */

type ReviewGroup = 'seating' | 'tables' | 'lighting' | 'decor' | 'textiles' | 'bedroom';
interface ReviewText { group: ReviewGroup; rating: number; title: string; body: string }

const REVIEW_TEXTS: ReviewText[] = [
  { group: 'seating', rating: 5, title: 'The proportions are exactly right', body: 'I measured twice before ordering and it still surprised me — in a good way. The low back keeps the sightline across the room open, and the seat depth is generous without swallowing you. It reads as furniture, not as a statement.' },
  { group: 'seating', rating: 5, title: 'Three months in and still perfect', body: 'We use this every single day. The cushions have kept their shape, the frame has no creaks, and the fabric has worn in rather than worn out. Worth every cent for a piece you actually live on.' },
  { group: 'seating', rating: 4, title: 'Beautiful, slightly firm at first', body: 'Gorgeous from every angle and clearly well made. Out of the box the seat was firmer than I expected; after a couple of weeks it softened to exactly the right give. Budget for a short break-in period.' },
  { group: 'seating', rating: 5, title: 'Finally a chair that fits under the table', body: 'Arm height was my whole problem and this solved it. The silhouette is slim but the seat is wide enough to linger over dinner. The wood grain on the legs is lovely and matched the table almost perfectly.' },
  { group: 'seating', rating: 3, title: 'Lovely design, slow delivery', body: 'The piece itself is handsome and the upholstery feels durable. It took almost five weeks to arrive and the tracking updates were sparse, which is the only reason for three stars. The product deserves four.' },
  { group: 'seating', rating: 5, title: 'The anchor of our living room', body: 'Everything else got arranged around it. The colour is warmer in person than on screen — more oatmeal than ivory — which actually works better with our oak floor. Guests always comment on it first.' },
  { group: 'tables', rating: 5, title: 'Solid, heavy, beautifully finished', body: 'You feel the quality the moment you touch it. The edges are softened just enough, the finish is matte and natural, and there is zero wobble. It looks far more expensive than it is.' },
  { group: 'tables', rating: 4, title: 'Great storage, fiddly assembly', body: 'Doors align perfectly and the soft-close hardware is a genuine luxury. Assembly took me 40 minutes with the instructions upside down for half of it. Once together it is a lovely, calm piece that hides a lot of clutter.' },
  { group: 'tables', rating: 5, title: 'Marble that does not shout', body: 'The honed finish is the reason to buy this. No glare, no fingerprints, and the veining is subtle enough to sit under a lamp without competing. It has already survived a red wine incident with no trace.' },
  { group: 'tables', rating: 2, title: 'Finish chipped at the corner', body: 'I wanted to love this. The design is elegant but a corner arrived with a small chip in the finish and the packaging had clearly shifted. Customer service was responsive, which I appreciate, but for this price the QC should be tighter.' },
  { group: 'tables', rating: 5, title: 'The desk I have been looking for', body: 'Cable management is actually thought through, the drawer glides, and the depth leaves room for a monitor and a notebook. It makes the home office feel intentional instead of improvised.' },
  { group: 'bedroom', rating: 5, title: 'Slow mornings, solved', body: 'The linen has that already-lived-in softness from day one. It is cool in summer and warm enough in winter, and the muted colourway makes the whole room feel quieter. I have already ordered a second set.' },
  { group: 'bedroom', rating: 4, title: 'Excellent bed, headboard is lower than expected', body: 'Sturdy, silent and the upholstery is a beautiful texture. The headboard sits a little lower than the photos suggested against our tall ceiling. Still a very good bed that I would recommend.' },
  { group: 'bedroom', rating: 5, title: 'Quiet luxury in the best sense', body: 'Nothing about it is loud, and that is exactly the point. The pale wood, the soft linen, the clean joinery — it makes the bedroom feel like a small hotel. Assembly was straightforward with two people.' },
  { group: 'textiles', rating: 5, title: 'The rug tied the room together', body: 'Thick, dense pile with a beautiful undyed variation. It shed almost nothing after the first vacuum and the edges lie flat immediately. It made our rented flat feel considered.' },
  { group: 'textiles', rating: 4, title: 'Lovely weight, colour runs warmer', body: 'The weave is substantial and the texture is exactly what I wanted for the foot of the bed. The colour reads a touch more caramel than the swatch online. Still very happy with it.' },
  { group: 'textiles', rating: 5, title: 'Cushions that look custom', body: 'The fabric has real body, so they hold their shape instead of slumping. Zips are hidden, the stitching is neat, and the palette pairs with everything else we own.' },
  { group: 'textiles', rating: 3, title: 'Nice, but thinner than hoped', body: 'The pattern and palette are lovely and it arrived quickly. It is lighter weight than I imagined for a wool piece and slides on our floor without a pad. Fine as a layer, not as a statement.' },
  { group: 'lighting', rating: 5, title: 'Light like a candle, without the flame', body: 'The glow is soft and even with no harsh hotspot. We keep it on every evening; it has completely changed how the room feels after dark. Build quality is excellent for the price.' },
  { group: 'lighting', rating: 5, title: 'A sculpture that happens to glow', body: 'Even switched off it earns its place. The brass has aged slightly in the best way and the shade diffuses light evenly across the dining table. Our electrician commented on how well it was made.' },
  { group: 'lighting', rating: 4, title: 'Beautiful shade, bulb not included', body: 'The silhouette is gorgeous and the paper diffuses light beautifully. Do note it needs a specific bulb that is not in the box — a small annoyance on an otherwise excellent lamp.' },
  { group: 'lighting', rating: 5, title: 'Perfect bedside companion', body: 'Small footprint, warm dimmable light, and a base heavy enough that it never feels tippy. Exactly the right scale for a narrow nightstand.' },
  { group: 'lighting', rating: 3, title: 'Pretty, but the switch is awkward', body: 'The light quality is lovely and the form is elegant. The inline switch sits in an odd spot on the cord and is stiff to use. I would still buy it again, but it is not flawless.' },
  { group: 'decor', rating: 5, title: 'Handmade and it shows', body: 'Subtle variations in the glaze make it feel one of a kind. It is heavier than it looks and sits perfectly flat. I have it on the console with dried grasses and it gets compliments constantly.' },
  { group: 'decor', rating: 5, title: 'The plant that finally survived me', body: 'Arrived healthy, full and pest-free with no dropped leaves after two weeks. The pot is a genuine ceramic piece in its own right. It brought the corner of the living room to life.' },
  { group: 'decor', rating: 4, title: 'Lovely weight and finish', body: 'The metal has a soft matte finish that does not show fingerprints. Slightly larger than I pictured, which worked in our space. Feels like something I will keep for a decade.' },
  { group: 'decor', rating: 5, title: 'Art that calms the room', body: 'The colours are muted and warm, the paper is thick, and the frame is solid wood rather than veneer. It looks far more expensive than the price suggests.' },
  { group: 'decor', rating: 4, title: 'Great mirror, mount needs a steady hand', body: 'The glass is clear with no distortion and the frame is elegant. The mounting hardware is minimal, so plan to use a level and a second pair of hands. Once up it brightens the hallway beautifully.' },
  { group: 'decor', rating: 2, title: 'Smaller than it looks online', body: 'Quality is fine and the glaze is nice, but the scale is much smaller than the photography implies. Check the dimensions carefully — it got lost on our large sideboard.' },
  { group: 'decor', rating: 5, title: 'Little objects, big difference', body: 'These are the details that make a shelf look styled rather than filled. Weighty, tactile and beautifully packaged. I bought one set and came back for two more as gifts.' },
  { group: 'seating', rating: 4, title: 'Comfortable for hours', body: 'I work from the dining table several days a week and this stays comfortable through long days. The upholstery is tightly woven and has resisted coffee spills so far.' },
  { group: 'tables', rating: 4, title: 'Slim footprint, generous surface', body: 'Fits neatly beside a sofa arm and still holds a lamp, a book and a cup. The finish matches our other pieces. Very pleased for the price.' },
  { group: 'lighting', rating: 5, title: 'Transformed the reading corner', body: 'Warm, focused light exactly where I wanted it, with no glare across the room. The cord is fabric-wrapped and the base feels substantial. I use it every night.' },
  { group: 'textiles', rating: 5, title: 'Soft from day one', body: 'No scratchiness, no chemical smell, and it washed beautifully on gentle. The natural tone works with both our linen sofa and the walnut sideboard.' },
  { group: 'bedroom', rating: 5, title: 'Clever storage, calm look', body: 'The drawers run silently and hold far more than I expected. The pale finish is really soothing in the morning light. It is the piece I did not know the bedroom needed.' },
  { group: 'decor', rating: 4, title: 'Scent without being overpowering', body: 'Subtle, green and fresh rather than sweet. The vessel is pretty enough to leave out. Lasted about two months before needing a refill.' },
];

function groupFor(p: SeedProduct): ReviewGroup {
  if (['sofa', 'armchair', 'diningChair', 'bench'].includes(p.modelKey)) return 'seating';
  if (['tableLamp', 'floorLamp', 'pendant'].includes(p.modelKey)) return 'lighting';
  if (['rug', 'cushion'].includes(p.modelKey) || p.slug === 'drift-linen-bedding') return 'textiles';
  if (p.modelKey === 'bed') return 'bedroom';
  if (['vase', 'bowl', 'plant', 'book', 'mirror', 'art'].includes(p.modelKey)) return 'decor';
  return 'tables';
}

/* ------------------------------ main ------------------------------ */

export async function resetAndSeed(db: Db, opts: SeedOptions): Promise<SeedSummary> {
  const log = opts.log ?? (() => undefined);
  const rand = mulberry32(20261229);
  const pick = <T>(arr: T[]): T => arr[Math.floor(rand() * arr.length)];
  const now = new Date();

  log('Clearing tables…');
  for (const table of TABLES) await db.run(`DELETE FROM ${table}`);

  const catalog = readJson<CatalogFile>('catalog.json');
  const roomsFile = readJson<{ rooms: SeedRoom[] }>('rooms.json');
  const imageUrl = (key: string) => `/uploads/seed/${key}.jpg`;

  // Images: copy every seed image into UPLOAD_DIR/seed; missing files fall back to a sibling image so URLs never 404.
  let imagesCopied = 0;
  if (fs.existsSync(SEED_IMAGES_DIR)) {
    const seedDir = path.join(opts.uploadDir, 'seed');
    fs.mkdirSync(seedDir, { recursive: true });
    const available = fs.readdirSync(SEED_IMAGES_DIR).filter((f) => f.endsWith('.jpg'));
    const fallback = available.includes('sideboard-01.jpg') ? 'sideboard-01.jpg' : available[0];
    const usedKeys = new Set<string>();
    for (const p of catalog.products) for (const img of p.images) usedKeys.add(img.key);
    for (const c of [...catalog.categories, ...catalog.collections]) usedKeys.add(c.image);
    for (const file of available) {
      fs.copyFileSync(path.join(SEED_IMAGES_DIR, file), path.join(seedDir, file));
      imagesCopied++;
    }
    if (fallback) {
      for (const key of usedKeys) {
        const target = path.join(seedDir, `${key}.jpg`);
        if (!fs.existsSync(target)) {
          fs.copyFileSync(path.join(SEED_IMAGES_DIR, fallback), target);
          log(`  ! image "${key}.jpg" missing in seed/images — copied ${fallback} as a placeholder`);
        }
      }
    }
  }

  // Categories
  for (let i = 0; i < catalog.categories.length; i++) {
    const c = catalog.categories[i];
    await db.run('INSERT INTO categories (id, name, slug, description, image_url, display_order) VALUES (?, ?, ?, ?, ?, ?)', [newId(), c.name, c.slug, c.description, imageUrl(c.image), i]);
  }
  const categoryBySlug = new Map((await db.query<{ id: string; slug: string }>('SELECT id, slug FROM categories')).map((c) => [c.slug, c.id]));

  // Collections
  for (const c of catalog.collections) {
    const id = newId();
    await db.run('INSERT INTO collections (id, name, slug, tagline, description, image_url, display_order, is_featured) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', [id, c.name, c.slug, c.tagline, c.description, imageUrl(c.image), c.displayOrder, c.isFeatured ? 1 : 0]);
    await db.run('UPDATE collections SET id = ? WHERE id = ?', [id, id]);
  }
  const collectionBySlug = new Map((await db.query<{ id: string; slug: string }>('SELECT id, slug FROM collections')).map((c) => [c.slug, c.id]));

  // Products
  const productIdBySlug = new Map<string, string>();
  const productsById = new Map<string, SeedProduct>();
  for (const p of catalog.products) {
    const id = newId();
    productIdBySlug.set(p.slug, id);
    productsById.set(id, p);
    const createdAt = daysAgoSql(p.daysAgo, now);
    await db.run(
      `INSERT INTO products (id, name, slug, tagline, description, details, dimensions, style, room, materials, model_key, category_id, price, compare_at_price, sku, stock, low_stock_threshold, is_active, is_featured, trending_rank, rating_average, rating_count, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, 0, 0, ?, ?)`,
      [id, p.name, p.slug, p.tagline, p.description, JSON.stringify(p.details), JSON.stringify(p.dimensions), p.style, p.room, JSON.stringify(p.materials), p.modelKey, categoryBySlug.get(p.categoryId), p.price, p.compareAtPrice, p.sku, p.stock, p.lowStockThreshold, p.isFeatured ? 1 : 0, p.trendingRank, createdAt, createdAt],
    );
    for (let i = 0; i < p.images.length; i++) {
      const img = p.images[i];
      await db.run('INSERT INTO product_images (id, product_id, url, alt, display_order) VALUES (?, ?, ?, ?, ?)', [newId(), id, imageUrl(img.key), img.alt, i]);
    }
    for (const o of p.options) {
      const optionId = newId();
      await db.run('INSERT INTO product_options (id, product_id, name, kind, zone, display_order) VALUES (?, ?, ?, ?, ?, ?)', [optionId, id, o.name, o.kind, o.zone, o.displayOrder]);
      for (let j = 0; j < o.values.length; j++) {
        const v = o.values[j];
        await db.run(
          'INSERT INTO product_option_values (id, option_id, label, hex, swatch_url, material, scale, price_delta, sku_suffix, stock, is_default, display_order) VALUES (?, ?, ?, ?, NULL, ?, ?, ?, ?, ?, ?, ?)',
          [newId(), optionId, v.label, v.hex, v.material, v.scale ? JSON.stringify(v.scale) : null, v.priceDelta, v.skuSuffix, v.stock, v.isDefault ? 1 : 0, j],
        );
      }
    }
  }
  for (const c of catalog.collections) {
    for (const slug of c.productSlugs) {
      const pid = productIdBySlug.get(slug);
      if (pid) await db.run('INSERT INTO collection_products (collection_id, product_id) VALUES (?, ?)', [collectionBySlug.get(c.slug), pid]);
    }
  }

  // Rooms
  for (const r of roomsFile.rooms) {
    const id = newId();
    await db.run('INSERT INTO rooms (id, name, slug, tagline, description, palette, camera, is_active, display_order) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)', [id, r.name, r.slug, r.tagline, r.description, JSON.stringify(r.palette), JSON.stringify(r.camera), r.displayOrder]);
    for (let i = 0; i < r.items.length; i++) {
      const it = r.items[i];
      await db.run(
        'INSERT INTO room_items (id, room_id, product_id, model_key, label, position, rotation, scale, zones, featured, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [newId(), id, it.productSlug ? (productIdBySlug.get(it.productSlug) ?? null) : null, it.modelKey, it.label, JSON.stringify(it.position), it.rotation, JSON.stringify(it.scale), JSON.stringify(it.zones ?? {}), it.featured ? 1 : 0, i],
      );
    }
  }

  // Users (hash each distinct password once)
  const hashes = new Map<string, string>();
  const hashFor = async (pw: string) => {
    let h = hashes.get(pw);
    if (!h) { h = await hashPassword(pw); hashes.set(pw, h); }
    return h;
  };
  const insertUser = async (name: string, email: string, password: string, role: string, daysAgo: number) => {
    const id = newId();
    const at = daysAgoSql(daysAgo, now);
    await db.run("INSERT INTO users (id, name, email, password_hash, role, phone, avatar_url, provider, provider_id, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, NULL, NULL, 'local', NULL, 'active', ?, ?)", [id, name, email.toLowerCase(), await hashFor(password), role, at, at]);
    return id;
  };
  const adminEmail = (process.env.SEED_ADMIN_EMAIL ?? '').trim() || 'admin@aura.studio';
  await insertUser('Ava Laurent', adminEmail, seedPassword('SEED_ADMIN_PASSWORD', adminEmail, log), 'superadmin', 400);
  await insertUser('Jules Ferrand', 'designer@aura.studio', seedPassword('SEED_DESIGNER_PASSWORD', 'designer@aura.studio', log), 'admin', 380);
  const customerPassword = seedPassword('SEED_CUSTOMER_PASSWORD', 'Sample customers', log);
  const customerIds: string[] = [];
  for (let i = 0; i < CUSTOMERS.length; i++) {
    customerIds.push(await insertUser(CUSTOMERS[i].name, CUSTOMERS[i].email, customerPassword, 'customer', 150 - i * 6));
  }

  // Coupons
  const coupons: Array<{ code: string; type: 'percent' | 'fixed' | 'freeship'; value: number; min: number; max: number | null; limit: number | null; starts: string | null; ends: string | null }> = [
    { code: 'WELCOME10', type: 'percent', value: 10, min: 0, max: null, limit: null, starts: daysAgoSql(200), ends: null },
    { code: 'AURA15', type: 'percent', value: 15, min: 100000, max: 30000, limit: null, starts: daysAgoSql(200), ends: null },
    { code: 'FREESHIP', type: 'freeship', value: 0, min: 0, max: null, limit: null, starts: daysAgoSql(200), ends: null },
    { code: 'STUDIO25', type: 'fixed', value: 25000, min: 200000, max: null, limit: null, starts: daysAgoSql(300), ends: daysAgoSql(30) },
  ];
  const couponIdByCode = new Map<string, string>();
  for (const c of coupons) {
    const id = newId();
    couponIdByCode.set(c.code, id);
    await db.run('INSERT INTO coupons (id, code, type, value, min_subtotal, max_discount, usage_limit, used_count, starts_at, ends_at, is_active) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?, 1)', [id, c.code, c.type, c.value, c.min, c.max, c.limit, c.starts, c.ends]);
  }
  const couponRows = new Map((await db.query<CouponRow>('SELECT * FROM coupons')).map((c) => [c.code, c]));

  // Orders (chronological, so ULIDs and numbers increase together)
  const productList = catalog.products;
  const statuses: OrderStatus[] = [];
  for (let i = 0; i < 70; i++) statuses.push(i < 38 ? 'delivered' : i < 52 ? 'shipped' : i < 63 ? 'paid' : i < 68 ? 'pending' : 'cancelled');
  for (let i = statuses.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [statuses[i], statuses[j]] = [statuses[j], statuses[i]]; }
  const ordersToInsert: { placed: string; customer: number; lines: { product: SeedProduct; qty: number; options: { name: string; value: string }[]; skuSuffix: string[] }[]; status: OrderStatus; coupon: string | null; address: (typeof ADDRESSES)[number] }[] = [];
  for (let i = 0; i < 70; i++) {
    const placed = daysAgoSql(rand() * 118 + 1, now);
    const lineCount = 1 + Math.floor(rand() * 3);
    const chosen = new Set<SeedProduct>();
    while (chosen.size < Math.min(lineCount, productList.length)) chosen.add(pick(productList));
    const lines = [...chosen].map((product) => {
      const options: { name: string; value: string }[] = [];
      const skuSuffix: string[] = [];
      for (const o of product.options) {
        const v = o.values.find((x) => x.isDefault) ?? o.values[0];
        if (v) { options.push({ name: o.name, value: v.label }); skuSuffix.push(v.skuSuffix); }
      }
      return { product, qty: 1 + Math.floor(rand() * 2), options, skuSuffix };
    });
    const subtotal = lines.reduce((s, l) => s + l.product.price * l.qty, 0);
    const roll = rand();
    const coupon = roll < 0.12 ? 'WELCOME10' : roll < 0.22 && subtotal >= 100000 ? 'AURA15' : null;
    ordersToInsert.push({ placed, customer: Math.floor(rand() * customerIds.length), lines, status: statuses[i], coupon, address: ADDRESSES[i % ADDRESSES.length] });
  }
  ordersToInsert.sort((a, b) => a.placed.localeCompare(b.placed));
  let orderNumber = 10000;
  let usedWelcome = 0;
  let usedAura = 0;
  for (const o of ordersToInsert) {
    orderNumber++;
    const id = newId();
    const customer = CUSTOMERS[o.customer];
    const subtotal = o.lines.reduce((s, l) => s + l.product.price * l.qty, 0);
    const couponRow = o.coupon && o.status !== 'cancelled' ? couponRows.get(o.coupon) : null;
    const pricing = computePricing(subtotal, couponRow ?? null);
    if (couponRow?.code === 'WELCOME10') usedWelcome++;
    if (couponRow?.code === 'AURA15') usedAura++;
    const address = { fullName: customer.name, line1: o.address.line1, city: o.address.city, state: o.address.state, postalCode: o.address.postalCode, country: 'United States', phone: '+1 503 555 01' + String(o.customer).padStart(2, '0') };
    const paid = o.status !== 'pending' && o.status !== 'cancelled';
    await db.run(
      `INSERT INTO orders (id, user_id, number, status, payment_status, payment_method, payment_intent_id, email, subtotal, discount, shipping, tax, total, coupon_code, coupon_type, coupon_value, shipping_address, status_history, notes, placed_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 'test', NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)`,
      [id, customerIds[o.customer], `AU-${orderNumber}`, o.status, paid ? 'paid' : 'unpaid', customer.email.toLowerCase(), pricing.subtotal, pricing.discount, pricing.shipping, pricing.tax, pricing.total, couponRow?.code ?? null, couponRow?.type ?? null, couponRow ? couponRow.value : null, JSON.stringify(address), JSON.stringify(buildStatusHistory(o.status, o.placed)), o.placed, addDaysSql(o.placed, 0)],
    );
    for (const l of o.lines) {
      const pid = productIdBySlug.get(l.product.slug)!;
      await db.run(
        'INSERT INTO order_items (id, order_id, product_id, name, slug, sku, image_url, unit_price, quantity, options) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [newId(), id, pid, l.product.name, l.product.slug, l.skuSuffix.length ? `${l.product.sku}-${l.skuSuffix.join('-')}`.slice(0, 80) : l.product.sku, imageUrl(l.product.images[0].key), l.product.price, l.qty, JSON.stringify(l.options)],
      );
    }
  }
  await db.run('UPDATE coupons SET used_count = ? WHERE code = ?', [usedWelcome, 'WELCOME10']);
  await db.run('UPDATE coupons SET used_count = ? WHERE code = ?', [usedAura, 'AURA15']);

  // Which customer bought which product (for verified-purchase flags)
  const purchases = new Set<string>();
  const orderRows = await db.query<{ id: string; user_id: string; status: string }>('SELECT id, user_id, status FROM orders');
  const orderUser = new Map(orderRows.map((r) => [r.id, r.user_id]));
  const itemRows = await db.query<{ order_id: string; product_id: string }>('SELECT order_id, product_id FROM order_items WHERE product_id IS NOT NULL');
  for (const it of itemRows) {
    const o = orderRows.find((r) => r.id === it.order_id);
    if (o && o.status !== 'cancelled') purchases.add(`${orderUser.get(it.order_id)}:${it.product_id}`);
  }

  // Reviews (~170 across products, 4 pending + 1 rejected for moderation)
  let reviewCount = 0;
  let pendingLeft = 4;
  let rejectedLeft = 1;
  const productEntries = [...productIdBySlug.entries()];
  for (let pi = 0; pi < productEntries.length; pi++) {
    const [slug, pid] = productEntries[pi];
    const product = productsById.get(pid)!;
    const group = groupFor(product);
    const pool = REVIEW_TEXTS.filter((t) => t.group === group);
    const count = 3 + (pi % 5 === 0 ? 2 : pi % 2 === 0 ? 1 : 0);
    const usedCustomers = new Set<number>();
    for (let k = 0; k < count; k++) {
      const text = pool[(pi + k * 3) % pool.length];
      let customer = Math.floor(rand() * customerIds.length);
      let guard = 0;
      while (usedCustomers.has(customer) && guard++ < 20) customer = Math.floor(rand() * customerIds.length);
      usedCustomers.add(customer);
      const globalIndex = reviewCount++;
      const status = pendingLeft > 0 && globalIndex % 37 === 5 ? (pendingLeft--, 'pending') : rejectedLeft > 0 && globalIndex === 90 ? (rejectedLeft--, 'rejected') : 'approved';
      const verified = purchases.has(`${customerIds[customer]}:${pid}`) ? 1 : 0;
      await db.run(
        'INSERT INTO reviews (id, product_id, user_id, rating, title, body, status, verified_purchase, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [newId(), pid, customerIds[customer], text.rating, text.title, text.body, status, verified, daysAgoSql(5 + rand() * 110, now)],
      );
    }
  }
  for (const [, pid] of productEntries) await recomputeProductRating(db, pid);

  // Wishlists, views, subscribers, designs
  let wishlists = 0;
  for (let c = 0; c < 6; c++) {
    const n = 2 + Math.floor(rand() * 3);
    for (let k = 0; k < n; k++) {
      const slug = pick(productList).slug;
      const r = await db.run('INSERT INTO wishlist_items (user_id, product_id, created_at) VALUES (?, ?, ?)', [customerIds[c], productIdBySlug.get(slug), daysAgoSql(rand() * 60, now)]).catch(() => null);
      if (r) wishlists++;
    }
  }
  for (let i = 0; i < 9; i++) {
    const slug = pick(productList).slug;
    const pid = productIdBySlug.get(slug)!;
    const existing = await db.get('SELECT id FROM product_views WHERE user_id = ? AND product_id = ?', [customerIds[i % 5], pid]);
    if (!existing) await db.run('INSERT INTO product_views (id, user_id, product_id, viewed_at) VALUES (?, ?, ?, ?)', [newId(), customerIds[i % 5], pid, daysAgoSql(rand() * 20, now)]);
  }
  for (const email of ['nora.quinn@fastmail.com', 'theo.alvarez@gmail.com', 'interiors@studioharlow.com', 'lena.petrova@proton.me', 'marcus.reed@yahoo.com', 'hana.sato@icloud.com']) {
    await db.run('INSERT INTO newsletter_subscribers (id, email, created_at) VALUES (?, ?, ?)', [newId(), email, daysAgoSql(rand() * 90, now)]);
  }
  const modelToSlug: Record<string, string> = { rug: 'nordis-rug', sofa: 'seren-sofa', coffeeTable: 'halcyon-coffee-table', armchair: 'cloud-armchair', sideboard: 'lugo-sideboard', floorLamp: 'terra-floor-lamp', plant: 'vert-olive-tree', bed: 'somnus-bed', nightstand: 'ludo-nightstand', tableLamp: 'aura-bedside-lamp', bench: 'nyx-bench', diningTable: 'ellipse-dining-table', diningChair: 'vega-dining-chair', pendant: 'halo-pendant', vase: 'terra-ceramic-vase', desk: 'studio-desk', officeChair: 'kinetic-office-chair', shelf: 'volumen-shelving' };
  const designNames = ['Our living room — v2', 'Bedroom — first draft', 'Dining nook'];
  let designs = 0;
  for (let t = 0; t < 3; t++) {
    const template = PLANNER_TEMPLATES[t];
    const items: PlannerItem[] = template.items.map((it, i) => ({ ...it, id: `item-${i + 1}`, productId: modelToSlug[it.modelKey] ? (productIdBySlug.get(modelToSlug[it.modelKey]) ?? null) : null }));
    await db.run(
      'INSERT INTO room_designs (id, user_id, name, room_type, template_key, room, items, thumbnail, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)',
      [newId(), customerIds[0], designNames[t], template.roomType, template.key, JSON.stringify(template.room), JSON.stringify(items), daysAgoSql(20 - t * 5, now), daysAgoSql(18 - t * 5, now)],
    );
    designs++;
  }

  const summary: SeedSummary = {
    categories: catalog.categories.length,
    collections: catalog.collections.length,
    products: catalog.products.length,
    rooms: roomsFile.rooms.length,
    users: customerIds.length + 2,
    reviews: reviewCount,
    coupons: coupons.length,
    orders: ordersToInsert.length,
    wishlists,
    designs,
    subscribers: 6,
    imagesCopied,
  };
  return summary;
}

export async function seedIfEmpty(db: Db, env: Pick<Env, 'uploadDir'>, opts: Partial<SeedOptions> = {}): Promise<{ seeded: boolean; summary?: SeedSummary }> {
  const row = await db.get<{ n: number }>('SELECT COUNT(*) AS n FROM users');
  if (row && Number(row.n) > 0) return { seeded: false };
  const summary = await resetAndSeed(db, { uploadDir: env.uploadDir, log: opts.log ?? ((m) => console.log(`  [seed] ${m}`)) });
  return { seeded: true, summary };
}
