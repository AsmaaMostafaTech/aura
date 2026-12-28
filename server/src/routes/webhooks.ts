import { Router } from 'express';
import express from 'express';
import type { OrderStatus } from '../../../shared/src/types';
import type { AppContext } from '../context';
import { sqlNow } from '../utils/dates';
import { asyncHandler } from '../utils/http';
import { canTransition, markOrderPaid, setOrderStatus } from '../services/orders';
import { verifyStripeWebhook } from '../services/stripe';

/**
 * Stripe webhook. Needs the raw body, so it is mounted before `express.json()`
 * and parses `application/json` itself with `express.raw()`.
 */
export function webhooksRoutes(ctx: AppContext): Router {
  const router = Router();

  router.post(
    '/stripe',
    express.raw({ type: 'application/json', limit: '1mb' }),
    asyncHandler(async (req, res) => {
      const event = verifyStripeWebhook(ctx.env, req.body as Buffer, req.headers['stripe-signature']);
      const object = (event.data?.object ?? {}) as { id?: string; metadata?: { orderId?: string; orderNumber?: string } };
      const intentId = typeof object.id === 'string' ? object.id : null;

      if (event.type === 'payment_intent.succeeded') {
        const orderId = object.metadata?.orderId;
        if (orderId) {
          const order = await markOrderPaid({ db: ctx.db, env: ctx.env, io: ctx.io }, orderId, {
            paymentIntentId: intentId,
            note: `Stripe payment ${intentId ?? ''}`.trim(),
          });
          return res.json({ received: true, orderId: order.id });
        }
        // Fallback: look the order up by payment intent id.
        const row = await ctx.db.get<{ id: string }>('SELECT id FROM orders WHERE payment_intent_id = ? LIMIT 1', [intentId]);
        if (row) {
          await markOrderPaid({ db: ctx.db, env: ctx.env, io: ctx.io }, row.id, { paymentIntentId: intentId, note: 'Stripe payment succeeded' });
          return res.json({ received: true, orderId: row.id });
        }
        return res.json({ received: true, unhandled: 'no matching order' });
      }

      if (event.type === 'payment_intent.payment_failed') {
        if (intentId) {
          await ctx.db.run("UPDATE orders SET payment_status = 'failed', updated_at = ? WHERE payment_intent_id = ? AND payment_status <> 'paid'", [sqlNow(), intentId]);
        }
        return res.json({ received: true });
      }

      if (event.type === 'charge.refunded') {
        const charge = object as { payment_intent?: string };
        const intent = charge.payment_intent ?? intentId;
        const row = intent ? await ctx.db.get<{ id: string; status: string }>('SELECT id, status FROM orders WHERE payment_intent_id = ? LIMIT 1', [intent]) : undefined;
        if (row) {
          await ctx.db.run("UPDATE orders SET payment_status = 'refunded', updated_at = ? WHERE id = ?", [sqlNow(), row.id]);
          // Still-shipping orders are cancelled (restocks, releases coupon); delivered orders only record the refund.
          if (canTransition(row.status as OrderStatus, 'cancelled')) {
            await setOrderStatus({ db: ctx.db, env: ctx.env, io: ctx.io }, row.id, 'cancelled', 'Refunded via Stripe');
          }
        }
        return res.json({ received: true });
      }

      return res.json({ received: true, unhandled: event.type });
    }),
  );

  return router;
}
