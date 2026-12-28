import { Router } from 'express';
import { z } from 'zod';
import type { AppContext } from '../context';
import { asyncHandler } from '../utils/http';
import { validateBody } from '../middleware/validate';
import { buildCouponValidation, couponRejection, findCoupon } from '../services/pricing';
import { sqlNow } from '../utils/dates';

const validateSchema = z.object({
  code: z.string().trim().min(1, 'Code is required').max(40),
  subtotal: z.coerce.number().int('Subtotal must be an integer amount in cents').min(0).max(1_000_000_000),
});

export function couponsRoutes(ctx: AppContext): Router {
  const router = Router();

  router.post(
    '/validate',
    validateBody(validateSchema),
    asyncHandler(async (req, res) => {
      const { code, subtotal } = req.body as z.infer<typeof validateSchema>;
      const coupon = await findCoupon(ctx.db, code);
      if (!coupon) return res.json(buildCouponValidation(subtotal, null, 'Invalid coupon code'));
      const reason = couponRejection(coupon, subtotal, sqlNow());
      res.json(buildCouponValidation(subtotal, coupon, reason));
    }),
  );

  return router;
}
