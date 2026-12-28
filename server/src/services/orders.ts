import type { Server } from 'socket.io';
import type {
  Address,
  AdminOrderRow,
  CartLineInput,
  CheckoutInput,
  CreateOrderResult,
  Order,
  OrderStatus,
  OrderStatusEvent,
  PaymentConfig,
} from '../../../shared/src/types';
import type { Env } from '../config/env';
import type { Db } from '../db';
import { type OrderItemRow, type OrderRow, mapOrder, num, parseJson } from '../db/rows';
import { addDaysSql, sqlNow } from '../utils/dates';
import { ApiError } from '../utils/http';
import { newId } from '../utils/ids';
import { computePricing, resolveCouponForCheckout } from './pricing';
import { createPaymentIntentForOrder, paymentConfig, stripeEnabled } from './stripe';

export const MAX_ORDER_LINES = 50;
export const MAX_LINE_QUANTITY = 10;

/** Valid status transitions (admin + customer flows). */
export const ALLOWED_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  pending: ['paid', 'cancelled'],
  paid: ['shipped', 'cancelled'],
  shipped: ['delivered', 'cancelled'],
  delivered: [],
  cancelled: [],
};

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return ALLOWED_TRANSITIONS[from]?.includes(to) ?? false;
}

export interface OrderContext {
  db: Db;
  env: Pick<Env, 'stripe'>;
  io?: Server | null;
}

/* ------------------------------ loading ------------------------------ */

export async function getOrderRow(db: Db, id: string): Promise<OrderRow | null> {
  const row = await db.get<OrderRow>('SELECT * FROM orders WHERE id = ? LIMIT 1', [id]);
  return row ?? null;
}

export async function loadOrderItems(db: Db, orderIds: string[]): Promise<Map<string, OrderItemRow[]>> {
  const map = new Map<string, OrderItemRow[]>();
  if (orderIds.length === 0) return map;
  const rows = await db.query<OrderItemRow>(
    `SELECT * FROM order_items WHERE order_id IN (${orderIds.map(() => '?').join(', ')}) ORDER BY id ASC`,
    orderIds,
  );
  for (const row of rows) {
    const list = map.get(row.order_id) ?? [];
    list.push(row);
    map.set(row.order_id, list);
  }
  return map;
}

export async function loadOrder(db: Db, id: string): Promise<Order | null> {
  const row = await getOrderRow(db, id);
  if (!row) return null;
  const items = (await loadOrderItems(db, [row.id])).get(row.id) ?? [];
  return mapOrder(row, items);
}

export async function loadOrders(db: Db, where: string, params: unknown[], limit?: number): Promise<Order[]> {
  const rows = await db.query<OrderRow>(
    `SELECT * FROM orders ${where} ORDER BY placed_at DESC, id DESC${limit ? ' LIMIT ?' : ''}`,
    limit ? [...params, limit] : params,
  );
  const items = await loadOrderItems(db, rows.map((r) => r.id));
  return rows.map((r) => mapOrder(r, items.get(r.id) ?? []));
}

/* ------------------------------ socket events ------------------------------ */

export function emitOrderEvent(io: Server | null | undefined, event: 'order:created' | 'order:updated', order: Order): void {
  if (!io) return;
  io.to('role:admin').emit(event, order);
  if (order.userId) io.to(`user:${order.userId}`).emit(event, order);
}

/* ------------------------------ creation ------------------------------ */

export interface ValidatedLine {
  product: { id: string; name: string; slug: string; sku: string; price: number; stock: number; image: string | null };
  quantity: number;
  options: { name: string; value: string }[];
  skuSuffixes: string[];
  unitPrice: number;
  lineTotal: number;
}

interface OptionPick {
  optionId: string;
  valueId: string;
}

async function validateLine(tx: Db, line: CartLineInput, index: number): Promise<ValidatedLine> {
  const product = await tx.get<{ id: string; name: string; slug: string; sku: string; price: number; stock: number; is_active: number | boolean }>(
    'SELECT id, name, slug, sku, price, stock, is_active FROM products WHERE id = ? LIMIT 1',
    [line.productId],
  );
  if (!product || !product.is_active) {
    throw ApiError.unprocessable('This product is no longer available', 'PRODUCT_UNAVAILABLE', {
      [`items.${index}.productId`]: 'Product not found or unavailable',
    });
  }
  const quantity = Number(line.quantity);
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_LINE_QUANTITY) {
    throw ApiError.unprocessable(`Quantity must be between 1 and ${MAX_LINE_QUANTITY}`, 'INVALID_QUANTITY', {
      [`items.${index}.quantity`]: 'Invalid quantity',
    });
  }
  if (product.stock <= 0 || product.stock < quantity) {
    throw ApiError.conflict(`"${product.name}" does not have enough stock`, 'OUT_OF_STOCK', {
      [`items.${index}.productId`]: 'Insufficient stock',
    });
  }

  const picks: OptionPick[] = [];
  for (const [optionId, valueId] of Object.entries(line.options ?? {})) {
    if (typeof valueId !== 'string' || !valueId) {
      throw ApiError.unprocessable('Option values must be ids', 'INVALID_OPTIONS', { [`items.${index}.options`]: 'Invalid option value' });
    }
    picks.push({ optionId, valueId });
  }

  const options: { name: string; value: string }[] = [];
  const skuSuffixes: string[] = [];
  let unitPrice = num(product.price);
  let image: string | null = null;
  for (const pick of picks) {
    const option = await tx.get<{ id: string; product_id: string; name: string; display_order: number }>(
      'SELECT id, product_id, name, display_order FROM product_options WHERE id = ? LIMIT 1',
      [pick.optionId],
    );
    if (!option || option.product_id !== product.id) {
      throw ApiError.unprocessable('One of the selected options does not belong to this product', 'INVALID_OPTIONS', {
        [`items.${index}.options`]: 'Unknown option',
      });
    }
    const value = await tx.get<{ id: string; option_id: string; label: string; price_delta: number; stock: number | null; sku_suffix: string; swatch_url: string | null }>(
      'SELECT id, option_id, label, price_delta, stock, sku_suffix, swatch_url FROM product_option_values WHERE id = ? LIMIT 1',
      [pick.valueId],
    );
    if (!value || value.option_id !== option.id) {
      throw ApiError.unprocessable('One of the selected option values is invalid', 'INVALID_OPTIONS', {
        [`items.${index}.options`]: 'Unknown option value',
      });
    }
    if (value.stock !== null && value.stock !== undefined && Number(value.stock) <= 0) {
      throw ApiError.conflict(`"${value.label}" is out of stock`, 'OUT_OF_STOCK', { [`items.${index}.options`]: 'Option value out of stock' });
    }
    unitPrice += num(value.price_delta);
    options.push({ name: option.name, value: value.label });
    skuSuffixes.push(value.sku_suffix ?? value.label);
  }
  const img = await tx.get<{ url: string }>('SELECT url FROM product_images WHERE product_id = ? ORDER BY display_order ASC, id ASC LIMIT 1', [product.id]);
  image = img?.url ?? null;
  return { product: { ...product, image }, quantity, options, skuSuffixes, unitPrice, lineTotal: unitPrice * quantity };
}

async function nextOrderNumber(tx: Db): Promise<string> {
  const last = await tx.get<{ number: string }>('SELECT number FROM orders ORDER BY LENGTH(number) DESC, number DESC LIMIT 1');
  let n = last ? parseInt(last.number.replace(/\D/g, ''), 10) : NaN;
  if (!Number.isFinite(n)) {
    const count = await tx.get<{ n: number }>('SELECT COUNT(*) AS n FROM orders');
    n = 10000 + num(count?.n);
  }
  return `AU-${n + 1}`;
}

export async function createOrder(ctx: OrderContext, user: { id: string; email: string }, input: CheckoutInput): Promise<CreateOrderResult> {
  const { db, env } = ctx;
  const provider: PaymentConfig['provider'] = stripeEnabled(env) ? 'stripe' : 'test';
  const paymentMethod: 'stripe' | 'test' = provider === 'stripe' && input.paymentMethod === 'stripe' ? 'stripe' : 'test';

  const result = await db.transaction(async (tx) => {
    const now = sqlNow();
    const lines: ValidatedLine[] = [];
    for (let i = 0; i < input.items.length; i++) {
      lines.push(await validateLine(tx, input.items[i], i));
    }
    const subtotal = lines.reduce((sum, l) => sum + l.lineTotal, 0);
    const coupon = input.couponCode ? await resolveCouponForCheckout(tx, input.couponCode, subtotal) : null;
    const pricing = computePricing(subtotal, coupon);

    const orderId = newId();
    const number = await nextOrderNumber(tx);
    const history: OrderStatusEvent[] = [{ status: 'pending', at: new Date().toISOString(), note: 'Order placed' }];
    const shippingAddress: Address = { ...input.shippingAddress };
    delete shippingAddress.id;
    const addressJson = JSON.stringify(shippingAddress);

    await tx.run(
      `INSERT INTO orders (id, user_id, number, status, payment_status, payment_method, payment_intent_id, email, subtotal, discount, shipping, tax, total,
         coupon_code, coupon_type, coupon_value, shipping_address, status_history, notes, placed_at, updated_at)
       VALUES (?, ?, ?, 'pending', 'unpaid', ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        orderId,
        user.id,
        number,
        paymentMethod,
        user.email,
        pricing.subtotal,
        pricing.discount,
        pricing.shipping,
        pricing.tax,
        pricing.total,
        coupon?.code ?? null,
        coupon?.type ?? null,
        coupon ? num(coupon.value) : null,
        addressJson,
        JSON.stringify(history),
        input.notes ?? null,
        now,
        now,
      ],
    );

    for (const line of lines) {
      const sku = line.skuSuffixes.length ? `${line.product.sku}-${line.skuSuffixes.join('-')}` : line.product.sku;
      await tx.run(
        `INSERT INTO order_items (id, order_id, product_id, name, slug, sku, image_url, unit_price, quantity, options)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [newId(), orderId, line.product.id, line.product.name, line.product.slug, sku.slice(0, 80), line.product.image, line.unitPrice, line.quantity, JSON.stringify(line.options)],
      );
      await tx.run('UPDATE products SET stock = stock - ?, updated_at = ? WHERE id = ?', [line.quantity, now, line.product.id]);
    }
    if (coupon) {
      await tx.run('UPDATE coupons SET used_count = used_count + 1 WHERE id = ?', [coupon.id]);
    }

    let clientSecret: string | null = null;
    let paymentIntentId: string | null = null;
    if (paymentMethod === 'stripe') {
      const intent = await createPaymentIntentForOrder(env, {
        id: orderId,
        number,
        total: pricing.total,
        email: user.email,
      });
      paymentIntentId = intent.id;
      clientSecret = intent.clientSecret;
      await tx.run('UPDATE orders SET payment_intent_id = ? WHERE id = ?', [paymentIntentId, orderId]);
    }

    const row = (await tx.get<OrderRow>('SELECT * FROM orders WHERE id = ?', [orderId]))!;
    const items = await tx.query<OrderItemRow>('SELECT * FROM order_items WHERE order_id = ? ORDER BY id ASC', [orderId]);
    return { order: mapOrder(row, items), clientSecret };
  });

  emitOrderEvent(ctx.io, 'order:created', result.order);
  return {
    order: result.order,
    payment: { provider, clientSecret: result.clientSecret, publishableKey: paymentConfig(env).publishableKey },
  };
}

/* ------------------------------ status changes ------------------------------ */

async function appendHistory(tx: Db, row: OrderRow, event: OrderStatusEvent): Promise<OrderStatusEvent[]> {
  const history = parseJson<OrderStatusEvent[]>(row.status_history, []);
  history.push(event);
  await tx.run('UPDATE orders SET status_history = ?, updated_at = ? WHERE id = ?', [JSON.stringify(history), sqlNow(), row.id]);
  return history;
}

/** Restores stock and releases the coupon usage of an order that was never delivered. */
async function restock(tx: Db, orderId: string): Promise<void> {
  const items = await tx.query<OrderItemRow>('SELECT product_id, quantity FROM order_items WHERE order_id = ? AND product_id IS NOT NULL', [orderId]);
  const now = sqlNow();
  for (const item of items) {
    await tx.run('UPDATE products SET stock = stock + ?, updated_at = ? WHERE id = ?', [num(item.quantity), now, item.product_id]);
  }
}

async function releaseCoupon(tx: Db, row: OrderRow): Promise<void> {
  if (!row.coupon_code) return;
  await tx.run('UPDATE coupons SET used_count = MAX(used_count - 1, 0) WHERE code = ?', [row.coupon_code]);
}

/** Marks an order as paid (test gateway, Stripe webhook or admin). */
export async function markOrderPaid(ctx: OrderContext, orderId: string, opts: { paymentIntentId?: string | null; note?: string; status?: OrderStatus } = {}): Promise<Order> {
  const order = await ctx.db.transaction(async (tx) => {
    const row = await tx.get<OrderRow>('SELECT * FROM orders WHERE id = ?', [orderId]);
    if (!row) throw ApiError.notFound('Order not found', 'ORDER_NOT_FOUND');
    if (row.status === 'cancelled') throw ApiError.conflict('This order has been cancelled', 'ORDER_CANCELLED');
    if (row.payment_status === 'paid') throw ApiError.conflict('This order is already paid', 'ALREADY_PAID');
    const status: OrderStatus = opts.status ?? (row.status === 'pending' ? 'paid' : row.status);
    const note = opts.note ?? 'Payment received';
    await tx.run('UPDATE orders SET status = ?, payment_status = ?, payment_intent_id = COALESCE(?, payment_intent_id), updated_at = ? WHERE id = ?', [
      status,
      'paid',
      opts.paymentIntentId ?? null,
      sqlNow(),
      row.id,
    ]);
    const fresh = (await tx.get<OrderRow>('SELECT * FROM orders WHERE id = ?', [row.id]))!;
    const history = await appendHistory(tx, fresh, { status, at: new Date().toISOString(), note });
    const items = await tx.query<OrderItemRow>('SELECT * FROM order_items WHERE order_id = ? ORDER BY id ASC', [row.id]);
    return mapOrder({ ...fresh, status_history: JSON.stringify(history) }, items);
  });
  emitOrderEvent(ctx.io, 'order:updated', order);
  return order;
}

/** Cancels a pending order (customer) — restores stock and releases the coupon. */
export async function cancelOrder(ctx: OrderContext, orderId: string, note = 'Cancelled by customer'): Promise<Order> {
  const order = await ctx.db.transaction(async (tx) => {
    const row = await tx.get<OrderRow>('SELECT * FROM orders WHERE id = ?', [orderId]);
    if (!row) throw ApiError.notFound('Order not found', 'ORDER_NOT_FOUND');
    if (row.status === 'cancelled') throw ApiError.conflict('This order is already cancelled', 'ORDER_CANCELLED');
    if (row.status !== 'pending') {
      throw ApiError.conflict('Only pending orders can be cancelled', 'ORDER_NOT_CANCELLABLE');
    }
    await tx.run("UPDATE orders SET status = 'cancelled', updated_at = ? WHERE id = ?", [sqlNow(), row.id]);
    const history = await appendHistory(tx, row, { status: 'cancelled', at: new Date().toISOString(), note });
    await restock(tx, row.id);
    await releaseCoupon(tx, row);
    const fresh = (await tx.get<OrderRow>('SELECT * FROM orders WHERE id = ?', [row.id]))!;
    const items = await tx.query<OrderItemRow>('SELECT * FROM order_items WHERE order_id = ? ORDER BY id ASC', [row.id]);
    return mapOrder({ ...fresh, status_history: JSON.stringify(history) }, items);
  });
  emitOrderEvent(ctx.io, 'order:updated', order);
  return order;
}

/** Admin status update with transition validation, history and side effects. */
export async function setOrderStatus(ctx: OrderContext, orderId: string, status: OrderStatus, note?: string): Promise<Order> {
  const order = await ctx.db.transaction(async (tx) => {
    const row = await tx.get<OrderRow>('SELECT * FROM orders WHERE id = ?', [orderId]);
    if (!row) throw ApiError.notFound('Order not found', 'ORDER_NOT_FOUND');
    if (row.status === status) throw ApiError.unprocessable(`Order is already ${status}`, 'INVALID_STATUS_TRANSITION');
    if (!canTransition(row.status, status)) {
      throw ApiError.unprocessable(`Cannot change an order from ${row.status} to ${status}`, 'INVALID_STATUS_TRANSITION');
    }
    const paymentStatus = status === 'paid' || status === 'shipped' || status === 'delivered' ? 'paid' : row.payment_status;
    await tx.run('UPDATE orders SET status = ?, payment_status = ?, updated_at = ? WHERE id = ?', [status, paymentStatus, sqlNow(), row.id]);
    const history = await appendHistory(tx, row, { status, at: new Date().toISOString(), ...(note ? { note } : {}) });
    if (status === 'cancelled') {
      await restock(tx, row.id);
      await releaseCoupon(tx, row);
    }
    const fresh = (await tx.get<OrderRow>('SELECT * FROM orders WHERE id = ?', [row.id]))!;
    const items = await tx.query<OrderItemRow>('SELECT * FROM order_items WHERE order_id = ? ORDER BY id ASC', [row.id]);
    return mapOrder({ ...fresh, status_history: JSON.stringify(history) }, items);
  });
  emitOrderEvent(ctx.io, 'order:updated', order);
  return order;
}

/** Test gateway: `/orders/:id/pay`. */
export async function payOrderByTestGateway(ctx: OrderContext, orderId: string): Promise<Order> {
  if (stripeEnabled(ctx.env)) {
    throw ApiError.forbidden('Card payments are processed by Stripe; use the client secret from checkout', 'STRIPE_ENABLED');
  }
  return markOrderPaid(ctx, orderId, { note: 'Payment received (test gateway)' });
}

/* ------------------------------ admin rows ------------------------------ */

export async function adminOrderRows(db: Db, orders: Order[]): Promise<AdminOrderRow[]> {
  return orders.map((o) => ({
    id: o.id,
    number: o.number,
    customer: o.shippingAddress.fullName || o.email.split('@')[0],
    email: o.email,
    total: o.total,
    status: o.status,
    paymentStatus: o.paymentStatus,
    itemsCount: o.items.reduce((sum, it) => sum + it.quantity, 0),
    placedAt: o.placedAt,
  }));
}

/** Simulated status timeline for seeded/historical orders. */
export function buildStatusHistory(status: OrderStatus, placedAtSql: string): OrderStatusEvent[] {
  const toIso = (sql: string) => `${sql.replace(' ', 'T')}Z`;
  const history: OrderStatusEvent[] = [{ status: 'pending', at: toIso(placedAtSql), note: 'Order placed' }];
  if (status === 'cancelled') {
    history.push({ status: 'cancelled', at: toIso(addDaysSql(placedAtSql, 0.3)), note: 'Cancelled by customer' });
    return history;
  }
  history.push({ status: 'paid', at: toIso(addDaysSql(placedAtSql, 0.05)), note: 'Payment received (test gateway)' });
  if (status === 'shipped' || status === 'delivered') {
    history.push({ status: 'shipped', at: toIso(addDaysSql(placedAtSql, 1.5)), note: 'Handed to carrier' });
  }
  if (status === 'delivered') {
    history.push({ status: 'delivered', at: toIso(addDaysSql(placedAtSql, 4.5)), note: 'Delivered' });
  }
  return history;
}
