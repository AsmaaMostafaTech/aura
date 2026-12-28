import { FREE_SHIPPING_THRESHOLD, SHIPPING_FEE, TAX_RATE } from '../../../shared/src/constants';
import type { CouponValidation, CouponType } from '../../../shared/src/types';
import type { Db } from '../db';
import { type CouponRow, flag, num } from '../db/rows';
import { sqlNow } from '../utils/dates';
import { ApiError } from '../utils/http';

export interface PublicCoupon {
  code: string;
  type: CouponType;
  value: number;
}

export interface PriceBreakdown {
  subtotal: number;
  discount: number;
  shipping: number;
  tax: number;
  total: number;
}

export function toPublicCoupon(coupon: CouponRow): PublicCoupon {
  return { code: coupon.code, type: coupon.type, value: num(coupon.value) };
}

/** Case-insensitive lookup. */
export async function findCoupon(db: Db, code: string): Promise<CouponRow | null> {
  const row = await db.get<CouponRow>('SELECT * FROM coupons WHERE UPPER(code) = UPPER(?) LIMIT 1', [code.trim()]);
  return row ?? null;
}

export function formatUsd(cents: number): string {
  return `$${(cents / 100).toLocaleString('en-US', { maximumFractionDigits: cents % 100 === 0 ? 0 : 2 })}`;
}

/**
 * Returns the reason a coupon cannot be applied to `subtotal`, or null when it is valid.
 * Checks: active flag, validity window, usage limit and minimum subtotal.
 */
export function couponRejection(coupon: CouponRow, subtotal: number, now = sqlNow()): string | null {
  if (!flag(coupon.is_active)) return 'This coupon is no longer active';
  if (coupon.starts_at && coupon.starts_at > now) return 'This coupon is not yet valid';
  if (coupon.ends_at && coupon.ends_at < now) return 'This coupon has expired';
  if (coupon.usage_limit !== null && coupon.usage_limit !== undefined && num(coupon.used_count) >= num(coupon.usage_limit)) {
    return 'This coupon has reached its usage limit';
  }
  if (subtotal < num(coupon.min_subtotal)) {
    return `This coupon requires a minimum order of ${formatUsd(num(coupon.min_subtotal))}`;
  }
  return null;
}

/** Shared pricing rules (used by /coupons/validate and checkout). */
export function computePricing(subtotal: number, coupon: CouponRow | null): PriceBreakdown {
  let discount = 0;
  let shipping = subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FEE;
  if (coupon) {
    if (coupon.type === 'percent') {
      discount = Math.round((subtotal * num(coupon.value)) / 100);
      if (coupon.max_discount !== null && coupon.max_discount !== undefined) {
        discount = Math.min(discount, num(coupon.max_discount));
      }
    } else if (coupon.type === 'fixed') {
      discount = Math.min(num(coupon.value), subtotal);
    } else if (coupon.type === 'freeship') {
      discount = 0;
      shipping = 0;
    }
    discount = Math.max(0, Math.min(discount, subtotal));
  }
  const taxable = Math.max(0, subtotal - discount);
  const tax = Math.round(taxable * TAX_RATE);
  return { subtotal, discount, shipping, tax, total: subtotal - discount + shipping + tax };
}

export function buildCouponValidation(subtotal: number, coupon: CouponRow | null, reason: string | null): CouponValidation {
  const pricing = computePricing(subtotal, coupon && !reason ? coupon : null);
  const result: CouponValidation = {
    valid: Boolean(coupon) && reason === null,
    coupon: coupon && reason === null ? toPublicCoupon(coupon) : null,
    discount: pricing.discount,
    shipping: pricing.shipping,
    subtotal,
    total: pricing.total,
  };
  if (reason) result.reason = reason;
  return result;
}

/** Resolves and validates a coupon for checkout; throws 422 when the code cannot be applied. */
export async function resolveCouponForCheckout(db: Db, code: string, subtotal: number): Promise<CouponRow | null> {
  const coupon = await findCoupon(db, code);
  if (!coupon) throw ApiError.unprocessable('Invalid coupon code', 'INVALID_COUPON', { couponCode: 'Invalid coupon code' });
  const reason = couponRejection(coupon, subtotal);
  if (reason) throw ApiError.unprocessable(reason, 'COUPON_NOT_APPLICABLE', { couponCode: reason });
  return coupon;
}
