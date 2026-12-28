import { Router } from 'express';
import { z } from 'zod';
import type { CheckoutInput } from '../../../shared/src/types';
import type { AppContext } from '../context';
import { ApiError, asyncHandler } from '../utils/http';
import { requireAuth } from '../middleware/auth';
import { parsedQuery, validateBody, validateParams, validateQuery } from '../middleware/validate';
import { cancelOrder, createOrder, loadOrder, loadOrders, payOrderByTestGateway } from '../services/orders';

const addressSchema = z.object({
  id: z.string().max(26).optional(),
  label: z.string().trim().max(60).optional(),
  fullName: z.string().trim().min(2, 'Full name is required').max(120),
  line1: z.string().trim().min(3, 'Address is required').max(255),
  line2: z.string().trim().max(255).optional().nullable(),
  city: z.string().trim().min(2, 'City is required').max(120),
  state: z.string().trim().max(120).optional().nullable(),
  postalCode: z.string().trim().min(3, 'Postal code is required').max(20),
  country: z.string().trim().min(2, 'Country is required').max(80),
  phone: z.string().trim().max(40).optional().nullable(),
});

export const checkoutSchema = z.object({
  items: z
    .array(
      z.object({
        productId: z.string().min(1).max(26),
        quantity: z.coerce.number().int().min(1).max(10),
        options: z.record(z.string(), z.string()).default({}),
      }),
    )
    .min(1, 'Your cart is empty')
    .max(50),
  shippingAddress: addressSchema,
  couponCode: z.string().trim().max(40).nullable().optional(),
  paymentMethod: z.enum(['stripe', 'test']).default('test'),
  saveAddress: z.boolean().optional(),
  notes: z.string().trim().max(2000).optional(),
});
export type CheckoutBody = z.infer<typeof checkoutSchema>;

const idParams = z.object({ id: z.string().min(1).max(26) });
const listQuery = z.object({ limit: z.coerce.number().int().min(1).max(100).optional() });

export function ordersRoutes(ctx: AppContext): Router {
  const router = Router();
  const authDb = { db: ctx.db, env: ctx.env };
  const orderCtx = { db: ctx.db, env: ctx.env, io: ctx.io };

  router.post(
    '/',
    requireAuth(authDb),
    validateBody(checkoutSchema),
    asyncHandler(async (req, res) => {
      const result = await createOrder(orderCtx, req.user!, req.body as CheckoutBody as CheckoutInput);
      res.status(201).json(result);
    }),
  );

  router.get(
    '/',
    requireAuth(authDb),
    validateQuery(listQuery),
    asyncHandler(async (req, res) => {
      const { limit } = parsedQuery<z.infer<typeof listQuery>>(res);
      res.json(await loadOrders(ctx.db, 'WHERE user_id = ?', [req.user!.id], limit));
    }),
  );

  router.get(
    '/:id',
    requireAuth(authDb),
    validateParams(idParams),
    asyncHandler(async (req, res) => {
      const order = await loadOrder(ctx.db, String(req.params.id));
      if (!order) throw ApiError.notFound('Order not found', 'ORDER_NOT_FOUND');
      if (order.userId !== req.user!.id && req.user!.role === 'customer') throw ApiError.notFound('Order not found', 'ORDER_NOT_FOUND');
      res.json(order);
    }),
  );

  router.post(
    '/:id/pay',
    requireAuth(authDb),
    validateParams(idParams),
    asyncHandler(async (req, res) => {
      const order = await loadOrder(ctx.db, String(req.params.id));
      if (!order || order.userId !== req.user!.id) throw ApiError.notFound('Order not found', 'ORDER_NOT_FOUND');
      res.json(await payOrderByTestGateway(orderCtx, order.id));
    }),
  );

  router.post(
    '/:id/cancel',
    requireAuth(authDb),
    validateParams(idParams),
    asyncHandler(async (req, res) => {
      const order = await loadOrder(ctx.db, String(req.params.id));
      if (!order || order.userId !== req.user!.id) throw ApiError.notFound('Order not found', 'ORDER_NOT_FOUND');
      res.json(await cancelOrder(orderCtx, order.id));
    }),
  );

  return router;
}
