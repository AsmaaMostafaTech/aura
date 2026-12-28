import Stripe from 'stripe';
import type { Env } from '../config/env';
import type { Order, PaymentConfig } from '../../../shared/src/types';
import { ApiError } from '../utils/http';

let client: Stripe | null | undefined;

export function stripeEnabled(env: Pick<Env, 'stripe'>): boolean {
  return Boolean(env.stripe.secretKey);
}

export function paymentConfig(env: Pick<Env, 'stripe'>): PaymentConfig {
  if (env.stripe.secretKey) return { provider: 'stripe', publishableKey: env.stripe.publishableKey };
  return { provider: 'test', publishableKey: null };
}

export function getStripe(env: Pick<Env, 'stripe'>): Stripe | null {
  if (!env.stripe.secretKey) return null;
  if (client === undefined) {
    client = new Stripe(env.stripe.secretKey, {
      apiVersion: '2026-12-16.endive',
      timeout: 15_000,
      maxNetworkRetries: 1,
      typescript: true,
    });
  }
  return client;
}

/** Creates a PaymentIntent for the order total; the order id/number travel in metadata. */
export async function createPaymentIntentForOrder(env: Pick<Env, 'stripe'>, order: Pick<Order, 'id' | 'number' | 'total' | 'email'>): Promise<{ id: string; clientSecret: string | null }> {
  const stripe = getStripe(env);
  if (!stripe) throw new Error('Stripe is not configured');
  const intent = await stripe.paymentIntents.create({
    amount: Math.max(1, Math.round(order.total)),
    currency: 'usd',
    description: `AURA order ${order.number}`,
    receipt_email: order.email || undefined,
    metadata: { orderId: order.id, orderNumber: order.number },
  });
  return { id: intent.id, clientSecret: intent.client_secret ?? null };
}

/** Verifies a webhook signature; throws 400 on an invalid/missing signature. */
export function verifyStripeWebhook(env: Pick<Env, 'stripe'>, rawBody: Buffer, signature: string | string[] | undefined): Stripe.Event {
  const stripe = getStripe(env);
  const secret = env.stripe.webhookSecret;
  if (!stripe || !secret) throw ApiError.badRequest('Stripe webhooks are not configured', 'STRIPE_NOT_CONFIGURED');
  if (!signature) throw ApiError.badRequest('Missing stripe-signature header', 'MISSING_SIGNATURE');
  try {
    return stripe.webhooks.constructEvent(rawBody, Array.isArray(signature) ? signature.join(',') : signature, secret);
  } catch (err) {
    throw ApiError.badRequest(`Webhook signature verification failed: ${(err as Error).message}`, 'INVALID_SIGNATURE');
  }
}

/** Maps an API error from Stripe to a 502 with the Stripe code, falling back to the raw error. */
export function stripeError(err: unknown): ApiError {
  if (err instanceof ApiError) return err;
  const e = err as { type?: string; code?: string; message?: string };
  if (e && typeof e === 'object' && typeof e.message === 'string') {
    return new ApiError(502, `Payment provider error: ${e.message}`, e.code ? `STRIPE_${String(e.code).toUpperCase()}` : 'STRIPE_ERROR');
  }
  return new ApiError(502, 'Payment provider error', 'STRIPE_ERROR');
}
