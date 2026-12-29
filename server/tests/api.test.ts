import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { Express } from 'express';
import { createApp } from '../src/index';
import { createDb, type Db } from '../src/db';
import { resetAndSeed } from '../src/seed/seed';

interface Res {
  status: number;
  body: any;
  headers: Headers;
  cookie?: string;
}

let app: Express;
let server: ReturnType<Express['listen']>;
let base: string;
let db: Db;
let uploadDir: string;

const cookieJar = new Map<string, string>();

async function call(method: string, url: string, opts: { body?: unknown; cookie?: string; headers?: Record<string, string> } = {}): Promise<Res> {
  const headers: Record<string, string> = { ...(opts.headers ?? {}) };
  if (opts.body !== undefined) headers['content-type'] = 'application/json';
  if (opts.cookie) headers.cookie = opts.cookie;
  const res = await fetch(`${base}${url}`, { method, headers, body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined });
  const text = await res.text();
  let body: any;
  try {
    body = JSON.parse(text);
  } catch {
    body = text;
  }
  const setCookie = res.headers.get('set-cookie');
  const cookie = setCookie ? setCookie.split(';')[0] : undefined;
  return { status: res.status, body, headers: res.headers, cookie };
}

async function login(email: string, password: string): Promise<string> {
  const res = await call('POST', '/api/auth/login', { body: { email, password } });
  expect(res.status).toBe(200);
  return res.cookie!;
}

async function product(slug: string) {
  const res = await call('GET', `/api/products/${slug}`);
  expect(res.status).toBe(200);
  return res.body;
}

const address = {
  fullName: 'Maya Thornton',
  line1: '148 Willow Lane',
  city: 'Portland',
  state: 'OR',
  postalCode: '97209',
  country: 'United States',
  phone: '+1 503 555 0100',
};

/** Only used by the in-memory test database. */
const TEST_PASSWORD = 'test-only-password-1';

beforeAll(async () => {
  process.env.RATE_LIMIT_ENABLED = 'false';
  process.env.SEED_ADMIN_EMAIL = 'admin@aura.studio';
  process.env.SEED_ADMIN_PASSWORD = TEST_PASSWORD;
  process.env.SEED_DESIGNER_PASSWORD = TEST_PASSWORD;
  process.env.SEED_CUSTOMER_PASSWORD = TEST_PASSWORD;
  uploadDir = fs.mkdtempSync(path.join(os.tmpdir(), 'aura-uploads-'));
  db = await createDb({ dbClient: 'sqlite', sqlitePath: ':memory:', mysql: { host: '', port: 0, user: '', password: '', database: '' } });
  app = await createApp({ db, env: { sqlitePath: ':memory:', uploadDir, rateLimit: { enabled: false, authLimit: 20, authWindowMs: 900000, assistantLimit: 30, assistantWindowMs: 900000 } } });
  await resetAndSeed(db, { uploadDir });
  server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${(server.address() as any).port}`;
});

afterAll(async () => {
  await new Promise((resolve) => server.close(resolve));
  await db.close();
  fs.rmSync(uploadDir, { recursive: true, force: true });
});

describe('auth', () => {
  it('rejects an invalid signup with 422 details', async () => {
    const res = await call('POST', '/api/auth/signup', { body: { name: 'A', email: 'not-an-email', password: 'short' } });
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details.password).toBeTruthy();
    expect(res.body.error.details.email).toBeTruthy();
  });

  it('signup → duplicate 409 → login → me; bad login 401; me without cookie 401', async () => {
    const ok = await call('POST', '/api/auth/signup', { body: { name: 'Test Person', email: 'Test.Person@Example.com', password: 'Password123!' } });
    expect(ok.status).toBe(201);
    expect(ok.body.user.email).toBe('test.person@example.com');
    expect(ok.cookie).toContain('aura_token=');
    const dup = await call('POST', '/api/auth/signup', { body: { name: 'Test Person', email: 'test.person@example.com', password: 'Password123!' } });
    expect(dup.status).toBe(409);
    expect(dup.body.error.code).toBe('EMAIL_IN_USE');
    const bad = await call('POST', '/api/auth/login', { body: { email: 'test.person@example.com', password: 'wrong-password' } });
    expect(bad.status).toBe(401);
    const me401 = await call('GET', '/api/auth/me');
    expect(me401.status).toBe(401);
    const cookie = await login('test.person@example.com', 'Password123!');
    cookieJar.set('test', cookie);
    const me = await call('GET', '/api/auth/me', { cookie });
    expect(me.status).toBe(200);
    expect(me.body.role).toBe('customer');
  });

  it('admin + customer logins from the seed', async () => {
    cookieJar.set('admin', await login('designer@aura.studio', TEST_PASSWORD));
    cookieJar.set('superadmin', await login('admin@aura.studio', TEST_PASSWORD));
    cookieJar.set('maya', await login('maya.thornton@gmail.com', TEST_PASSWORD));
    cookieJar.set('daniel', await login('daniel.okafor@outlook.com', TEST_PASSWORD));
  });
});

describe('catalog', () => {
  it('filters by category, style, price and sort', async () => {
    const living = await call('GET', '/api/products?category=living-room');
    expect(living.status).toBe(200);
    expect(living.body.items.length).toBeGreaterThan(0);
    expect(living.body.items.every((p: any) => p.category.slug === 'living-room')).toBe(true);
    const modern = await call('GET', '/api/products?style=modern');
    expect(modern.body.items.every((p: any) => p.style === 'modern')).toBe(true);
    const cheap = await call('GET', '/api/products?maxPrice=50000&sort=priceAsc');
    const prices = cheap.body.items.map((p: any) => p.price);
    expect(Math.max(...prices)).toBeLessThanOrEqual(50000);
    expect([...prices].sort((a, b) => a - b)).toEqual(prices);
    const search = await call('GET', '/api/products?q=seren');
    expect(search.body.items.some((p: any) => p.slug === 'seren-sofa')).toBe(true);
    expect(search.body.items[0].image).toMatch(/^\/uploads\/seed\//);
    expect(search.body.items[0].swatches.length).toBeGreaterThan(0);
  });

  it('paginates (default 12, max 48) and supports ids ordering', async () => {
    const all = await call('GET', '/api/products');
    expect(all.body.pageSize).toBe(12);
    expect(all.body.items.length).toBe(12);
    expect(all.body.total).toBe(47);
    const big = await call('GET', '/api/products?pageSize=100');
    expect(big.body.pageSize).toBe(48);
    const a = await product('seren-sofa');
    const b = await product('lumen-table-lamp');
    const ids = await call('GET', `/api/products?ids=${b.id},${a.id}`);
    expect(ids.body.items.map((p: any) => p.id)).toEqual([b.id, a.id]);
    expect(ids.body.total).toBe(2);
  });

  it('exposes facets and product detail with options', async () => {
    const facets = await call('GET', '/api/products/facets');
    expect(facets.status).toBe(200);
    expect(facets.body.styles.find((s: any) => s.key === 'modern').count).toBeGreaterThan(0);
    expect(facets.body.priceRange.max).toBeGreaterThanOrEqual(facets.body.priceRange.min);
    expect(facets.body.categories.length).toBe(6);
    const sofa = await product('seren-sofa');
    expect(sofa.options.length).toBe(4);
    expect(sofa.options[0].values[0].isDefault).toBe(true);
    expect(sofa.category.slug).toBe('living-room');
    expect(sofa.collections.map((c: any) => c.slug)).toContain('living-room');
    const related = await call('GET', `/api/products/seren-sofa/related?limit=2`);
    expect(related.body.length).toBeLessThanOrEqual(2);
  });

  it('serves rooms with totalValue', async () => {
    const room = await call('GET', '/api/rooms/seren-living');
    expect(room.status).toBe(200);
    expect(room.body.items.length).toBeGreaterThan(5);
    expect(room.body.totalValue).toBeGreaterThan(0);
    expect((await call('GET', '/api/rooms/nope')).status).toBe(404);
  });
});

describe('coupons', () => {
  it('validates edge cases', async () => {
    const invalid = await call('POST', '/api/coupons/validate', { body: { code: 'NOPE', subtotal: 300000 } });
    expect(invalid.status).toBe(200);
    expect(invalid.body.valid).toBe(false);
    expect(invalid.body.reason).toBeTruthy();
    const expired = await call('POST', '/api/coupons/validate', { body: { code: 'STUDIO25', subtotal: 300000 } });
    expect(expired.body.valid).toBe(false);
    expect(expired.body.reason).toMatch(/expired/i);
    const minNotMet = await call('POST', '/api/coupons/validate', { body: { code: 'AURA15', subtotal: 50000 } });
    expect(minNotMet.body.valid).toBe(false);
    const capped = await call('POST', '/api/coupons/validate', { body: { code: 'aura15', subtotal: 300000 } });
    expect(capped.body.valid).toBe(true);
    expect(capped.body.discount).toBe(30000); // 15% of 3000 = 450 capped at 300
    const percent = await call('POST', '/api/coupons/validate', { body: { code: 'WELCOME10', subtotal: 300000 } });
    expect(percent.body.discount).toBe(30000);
    expect(percent.body.total).toBe(300000 - 30000 + 0 + Math.round(270000 * 0.08));
    const freeship = await call('POST', '/api/coupons/validate', { body: { code: 'FREESHIP', subtotal: 20000 } });
    expect(freeship.body.shipping).toBe(0);
    expect(freeship.body.discount).toBe(0);
    const plain = await call('POST', '/api/coupons/validate', { body: { code: 'NOPE', subtotal: 10000 } });
    expect(plain.body.shipping).toBe(1200); // $100 is below the $150 free-shipping threshold
    expect(plain.body.total).toBe(10000 + 1200 + Math.round(10000 * 0.08));
  });
});

describe('checkout', () => {
  const cookie = () => cookieJar.get('maya')!;

  it('requires auth (401)', async () => {
    const res = await call('POST', '/api/orders', { body: { items: [], shippingAddress: address, paymentMethod: 'test' } });
    expect(res.status).toBe(401);
  });

  it('prices, decrements stock, increments coupon usage; cancel restores both', async () => {
    const sofa = await product('seren-sofa');
    const vase = await product('terra-ceramic-vase');
    const velvet = sofa.options[0].values.find((v: any) => v.label === 'Velvet');
    const usedBefore = (await db.get<any>('SELECT used_count FROM coupons WHERE code = ?', ['WELCOME10'])).used_count;
    const res = await call('POST', '/api/orders', {
      cookie: cookie(),
      body: {
        items: [
          { productId: sofa.id, quantity: 2, options: { [sofa.options[0].id]: velvet.id } },
          { productId: vase.id, quantity: 1, options: {} },
        ],
        shippingAddress: address,
        couponCode: 'welcome10',
        paymentMethod: 'test',
      },
    });
    expect(res.status).toBe(201);
    const order = res.body.order;
    const subtotal = (289000 + 12000) * 2 + 9500;
    expect(order.subtotal).toBe(subtotal);
    expect(order.items[0].unitPrice).toBe(301000);
    expect(order.items[0].options).toEqual([{ name: 'Upholstery', value: 'Velvet' }]);
    expect(order.discount).toBe(Math.round(subtotal * 0.1));
    expect(order.shipping).toBe(0);
    expect(order.tax).toBe(Math.round((subtotal - order.discount) * 0.08));
    expect(order.total).toBe(subtotal - order.discount + order.tax);
    expect(order.status).toBe('pending');
    expect(order.paymentMethod).toBe('test');
    expect(res.body.payment).toEqual({ provider: 'test', clientSecret: null, publishableKey: null });
    expect(order.number).toMatch(/^AU-\d{5,6}$/);
    expect(order.statusHistory[0].status).toBe('pending');
    expect(Number((await db.get<any>('SELECT stock FROM products WHERE id = ?', [sofa.id])).stock)).toBe(34 - 2);
    expect(Number((await db.get<any>('SELECT used_count FROM coupons WHERE code = ?', ['WELCOME10'])).used_count)).toBe(Number(usedBefore) + 1);

    const cancel = await call('POST', `/api/orders/${order.id}/cancel`, { cookie: cookie() });
    expect(cancel.status).toBe(200);
    expect(cancel.body.status).toBe('cancelled');
    expect(Number((await db.get<any>('SELECT stock FROM products WHERE id = ?', [sofa.id])).stock)).toBe(34);
    expect(Number((await db.get<any>('SELECT used_count FROM coupons WHERE code = ?', ['WELCOME10'])).used_count)).toBe(Number(usedBefore));
    expect((await call('POST', `/api/orders/${order.id}/cancel`, { cookie: cookie() })).status).toBe(409);
  });

  it('pays via the test gateway, lists orders, isolates ownership', async () => {
    const vase = await product('etna-stoneware-bowl');
    const created = await call('POST', '/api/orders', { cookie: cookie(), body: { items: [{ productId: vase.id, quantity: 1, options: {} }], shippingAddress: address, paymentMethod: 'test' } });
    const paid = await call('POST', `/api/orders/${created.body.order.id}/pay`, { cookie: cookie() });
    expect(paid.status).toBe(200);
    expect(paid.body.status).toBe('paid');
    expect(paid.body.paymentStatus).toBe('paid');
    expect(paid.body.statusHistory.at(-1).status).toBe('paid');
    const list = await call('GET', '/api/orders', { cookie: cookie() });
    expect(list.body[0].id).toBe(created.body.order.id);
    expect(list.body[0].items.length).toBe(1);
    const other = await call('GET', `/api/orders/${created.body.order.id}`, { cookie: cookieJar.get('daniel') });
    expect(other.status).toBe(404);
    const admin = await call('GET', `/api/orders/${created.body.order.id}`, { cookie: cookieJar.get('admin') });
    expect(admin.status).toBe(200);
  });

  it('rejects out-of-stock products and bad option ids', async () => {
    const bowl = await product('form-serving-bowl');
    await db.run('UPDATE products SET stock = 0 WHERE id = ?', [bowl.id]);
    const oos = await call('POST', '/api/orders', { cookie: cookie(), body: { items: [{ productId: bowl.id, quantity: 1, options: {} }], shippingAddress: address, paymentMethod: 'test' } });
    expect(oos.status).toBe(409);
    expect(oos.body.error.code).toBe('OUT_OF_STOCK');
    await db.run('UPDATE products SET stock = 80 WHERE id = ?', [bowl.id]);
    const sofa = await product('seren-sofa');
    const bogus = await call('POST', '/api/orders', { cookie: cookie(), body: { items: [{ productId: sofa.id, quantity: 1, options: { [bowl.id]: 'x' } }], shippingAddress: address, paymentMethod: 'test' } });
    expect(bogus.status).toBe(422);
    expect(bogus.body.error.code).toBe('INVALID_OPTIONS');
  });

  it('toggles the wishlist', async () => {
    const lamp = await product('lumen-table-lamp');
    const on = await call('POST', `/api/wishlist/${lamp.id}`, { cookie: cookie() });
    expect(on.body.wishlisted).toBe(true);
    const list = await call('GET', '/api/wishlist', { cookie: cookie() });
    expect(list.body.some((p: any) => p.id === lamp.id)).toBe(true);
    const off = await call('POST', `/api/wishlist/${lamp.id}`, { cookie: cookie() });
    expect(off.body.wishlisted).toBe(false);
  });
});

describe('RBAC', () => {
  it('blocks customers from admin routes', async () => {
    expect((await call('GET', '/api/admin/products', { cookie: cookieJar.get('maya') })).status).toBe(403);
    expect((await call('GET', '/api/admin/overview', { cookie: cookieJar.get('test') })).status).toBe(403);
  });

  it('admin cannot change roles or block themselves; superadmin can', async () => {
    const me = await call('GET', '/api/auth/me', { cookie: cookieJar.get('admin') });
    const roleAsAdmin = await call('PUT', `/api/admin/customers/${me.body.id}/role`, { cookie: cookieJar.get('admin'), body: { role: 'superadmin' } });
    expect(roleAsAdmin.status).toBe(403);
    const blockSelf = await call('PUT', `/api/admin/customers/${me.body.id}`, { cookie: cookieJar.get('admin'), body: { status: 'blocked' } });
    expect(blockSelf.status).toBe(403);
    const promote = await call('PUT', `/api/admin/customers/${me.body.id}/role`, { cookie: cookieJar.get('superadmin'), body: { role: 'superadmin' } });
    expect(promote.status).toBe(200);
    expect(promote.body.role).toBe('superadmin');
    const demote = await call('PUT', `/api/admin/customers/${me.body.id}/role`, { cookie: cookieJar.get('superadmin'), body: { role: 'admin' } });
    expect(demote.body.role).toBe('admin');
  });

  it('admin overview, orders, reviews moderation recomputes ratings', async () => {
    const overview = await call('GET', '/api/admin/overview?days=30', { cookie: cookieJar.get('admin') });
    expect(overview.status).toBe(200);
    expect(overview.body.kpis.orders).toBeGreaterThan(0);
    expect(overview.body.revenueByDay.length).toBe(31);
    expect(overview.body.recentOrders.length).toBeGreaterThan(0);
    const pending = await call('GET', '/api/admin/reviews?status=pending', { cookie: cookieJar.get('admin') });
    expect(pending.body.total).toBe(4);
    const target = pending.body.items[0];
    const before = await product(target.product.slug);
    const moderated = await call('PUT', `/api/admin/reviews/${target.id}/moderate`, { cookie: cookieJar.get('admin'), body: { status: 'approved' } });
    expect(moderated.status).toBe(200);
    expect(moderated.body.status).toBe('approved');
    const after = await product(target.product.slug);
    expect(after.ratingCount).toBe(before.ratingCount + 1);
    const reject = await call('PUT', `/api/admin/reviews/${target.id}/moderate`, { cookie: cookieJar.get('admin'), body: { status: 'rejected' } });
    expect(reject.body.status).toBe('rejected');
    expect((await product(target.product.slug)).ratingCount).toBe(before.ratingCount);
    const status = await call('GET', '/api/admin/orders?status=pending', { cookie: cookieJar.get('admin') });
    expect(status.body.items.every((o: any) => o.status === 'pending')).toBe(true);
  });

  it('admin product create / update / delete', async () => {
    const categories = await call('GET', '/api/categories');
    const created = await call('POST', '/api/admin/products', {
      cookie: cookieJar.get('admin'),
      body: {
        name: 'Test Lounge Chair', style: 'modern', room: 'living', materials: ['oak', 'boucle'], modelKey: 'armchair', categoryId: categories.body[0].id,
        price: 123456, compareAtPrice: null, stock: 3, images: [{ url: '/uploads/seed/armchair-01.jpg', alt: 'x' }],
        options: [{ name: 'Finish', kind: 'finish', zone: 'legs', values: [{ label: 'Oak', material: 'oak', priceDelta: 0 }] }],
      },
    });
    expect(created.status).toBe(201);
    expect(created.body.slug).toBe('test-lounge-chair');
    expect(created.body.options[0].values[0].label).toBe('Oak');
    const updated = await call('PUT', `/api/admin/products/${created.body.id}`, {
      cookie: cookieJar.get('admin'),
      body: { ...(await call('GET', `/api/admin/products/${created.body.id}`, { cookie: cookieJar.get('admin') })).body, price: 99999, images: [{ url: '/uploads/x.jpg' }] },
    });
    expect(updated.status).toBe(200);
    expect(updated.body.price).toBe(99999);
    const invalid = await call('POST', '/api/admin/products', { cookie: cookieJar.get('admin'), body: { name: 'Bad', style: 'nope', room: 'living', modelKey: 'ufo', categoryId: categories.body[0].id, price: 1, images: [] } });
    expect(invalid.status).toBe(422);
    expect((await call('DELETE', `/api/admin/products/${created.body.id}`, { cookie: cookieJar.get('admin') })).body).toEqual({ ok: true });
    expect((await call('GET', `/api/products/${created.body.id}`)).status).toBe(404);
  });
});

describe('designs', () => {
  const body = (name: string) => ({
    name,
    roomType: 'living',
    templateKey: 'modern-living',
    room: { width: 5.2, depth: 4.2, floorColor: '#C9B394', floorMaterial: 'oak', wallColor: '#F1EBE1' },
    items: [{ productId: null, modelKey: 'sofa', name: 'Sofa', x: 2.6, y: 3.5, rotation: 0, width: 2.2, depth: 0.95, zones: { upholstery: { hex: '#E9E2D4' } } }],
  });

  it('validates room bounds and model keys', async () => {
    const bad = await call('POST', '/api/designs', { cookie: cookieJar.get('maya'), body: { ...body('x'), room: { width: 40, depth: 4, floorColor: '#FFF', floorMaterial: 'oak', wallColor: '#FFF' } } });
    expect(bad.status).toBe(422);
    expect(bad.body.error.details['room.width']).toBeTruthy();
    const ufo = await call('POST', '/api/designs', { cookie: cookieJar.get('maya'), body: { ...body('x'), items: [{ ...body('x').items[0], modelKey: 'ufo' }] } });
    expect(ufo.status).toBe(422);
  });

  it('isolates designs per owner', async () => {
    const sofa = await product('seren-sofa');
    const created = await call('POST', '/api/designs', { cookie: cookieJar.get('maya'), body: { ...body('Mine'), items: [{ ...body('x').items[0], productId: sofa.id }] } });
    expect(created.status).toBe(201);
    expect(created.body.estimatedTotal).toBe(289000);
    const list = await call('GET', '/api/designs', { cookie: cookieJar.get('maya') });
    expect(list.body.find((d: any) => d.id === created.body.id).itemCount).toBe(1);
    expect((await call('GET', `/api/designs/${created.body.id}`, { cookie: cookieJar.get('daniel') })).status).toBe(404);
    expect((await call('PUT', `/api/designs/${created.body.id}`, { cookie: cookieJar.get('daniel'), body: body('Hijack') })).status).toBe(404);
    expect((await call('DELETE', `/api/designs/${created.body.id}`, { cookie: cookieJar.get('daniel') })).status).toBe(404);
    const owned = await call('PUT', `/api/designs/${created.body.id}`, { cookie: cookieJar.get('maya'), body: body('Renamed') });
    expect(owned.body.name).toBe('Renamed');
    expect((await call('DELETE', `/api/designs/${created.body.id}`, { cookie: cookieJar.get('maya') })).body).toEqual({ ok: true });
    expect((await call('GET', '/api/designs', { cookie: cookieJar.get('maya') })).body.length).toBe(3);
  });
});

describe('reviews', () => {
  it('flags verified purchases, blocks duplicates, keeps pending off the public list', async () => {
    const bowl = await product('etna-stoneware-bowl');
    const cookie = cookieJar.get('maya')!;
    const order = await call('POST', '/api/orders', { cookie, body: { items: [{ productId: bowl.id, quantity: 1, options: {} }], shippingAddress: address, paymentMethod: 'test' } });
    expect(order.status).toBe(201);
    const review = await call('POST', `/api/products/${bowl.id}/reviews`, { cookie, body: { rating: 5, title: 'Lovely', body: 'Great bowl, beautiful glaze.' } });
    expect(review.status).toBe(201);
    expect(review.body.status).toBe('pending');
    expect(review.body.verifiedPurchase).toBe(true);
    expect((await call('POST', `/api/products/${bowl.id}/reviews`, { cookie, body: { rating: 4, title: 'Again', body: 'Second try' } })).status).toBe(409);
    const fresh = await call('POST', '/api/auth/signup', { body: { name: 'Fresh Buyer', email: 'fresh.buyer@example.com', password: 'Password123!' } });
    const unverified = await call('POST', `/api/products/${bowl.id}/reviews`, { cookie: fresh.cookie, body: { rating: 4, title: 'Nice', body: 'Looks great on our table.' } });
    expect(unverified.body.verifiedPurchase).toBe(false);
    const publicList = await call('GET', `/api/products/${bowl.id}/reviews`);
    expect(publicList.body.items.every((r: any) => r.status === 'approved')).toBe(true);
    expect(publicList.body.summary.count).toBe(publicList.body.total);
    expect(publicList.body.summary.distribution.map((d: any) => d.star)).toEqual([5, 4, 3, 2, 1]);
  });
});

describe('misc', () => {
  it('health, config, assistant config (AI disabled), newsletter', async () => {
    const health = await call('GET', '/api/health');
    expect(health.body.status).toBe('ok');
    expect(health.body.db).toBe('sqlite');
    const config = await call('GET', '/api/config');
    expect(config.body.payment.provider).toBe('test');
    expect(config.body.googleAuth).toBe(false);
    expect(config.body.assistant.enabled).toBe(false);
    const assistant = await call('POST', '/api/assistant/chat', { cookie: cookieJar.get('maya'), body: { message: 'hi', history: [] } });
    expect(assistant.status).toBe(503);
    expect(assistant.body.error.code).toBe('AI_NOT_CONFIGURED');
    expect((await call('POST', '/api/newsletter', { body: { email: 'me@example.com' } })).body).toEqual({ ok: true });
    expect((await call('POST', '/api/newsletter', { body: { email: 'me@example.com' } })).status).toBe(200);
    expect((await call('GET', '/api/nothing')).status).toBe(404);
  });

  it('forgot-password returns a devResetUrl and the token resets the password', async () => {
    const forgot = await call('POST', '/api/auth/forgot-password', { body: { email: 'maya.thornton@gmail.com' } });
    expect(forgot.body.ok).toBe(true);
    const token = new URL(forgot.body.devResetUrl).searchParams.get('token');
    expect(token).toBeTruthy();
    const reset = await call('POST', '/api/auth/reset-password', { body: { token, password: 'NewPassword2026!' } });
    expect(reset.body).toEqual({ ok: true });
    expect((await call('POST', '/api/auth/login', { body: { email: 'maya.thornton@gmail.com', password: 'NewPassword2026!' } })).status).toBe(200);
    expect((await call('POST', '/api/auth/reset-password', { body: { token, password: 'AnotherPass2026!' } })).status).toBe(400);
  });

  it('never returns a reset link in production, whether or not the account exists', async () => {
    const { requestPasswordReset } = await import('../src/services/auth');
    const { loadEnv } = await import('../src/config/env');
    const prod = { ...loadEnv(), isProduction: true, mailEnabled: false };
    expect(await requestPasswordReset(db, prod, 'admin@aura.studio')).toEqual({ emailUnavailable: true });
    expect(await requestPasswordReset(db, prod, 'nobody@example.com')).toEqual({ emailUnavailable: true });
  });
});
