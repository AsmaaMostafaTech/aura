import { Router } from 'express';
import { z } from 'zod';
import type { AppContext } from '../context';
import { ApiError, asyncHandler } from '../utils/http';
import { requireAuth } from '../middleware/auth';
import { validateBody, validateParams } from '../middleware/validate';
import { createDesign, deleteDesign, designInputSchema, designSummary, getDesign, listDesigns, updateDesign } from '../services/designs';

const idParams = z.object({ id: z.string().min(1).max(26) });

export function designsRoutes(ctx: AppContext): Router {
  const router = Router();
  const authDb = { db: ctx.db, env: ctx.env };
  router.use(requireAuth(authDb));

  router.get(
    '/',
    asyncHandler(async (req, res) => {
      const designs = await listDesigns(ctx.db, req.user!.id);
      res.json(designs.map(designSummary));
    }),
  );

  router.post(
    '/',
    validateBody(designInputSchema),
    asyncHandler(async (req, res) => {
      const design = await createDesign(ctx.db, req.user!.id, req.body);
      res.status(201).json(design);
    }),
  );

  router.get(
    '/:id',
    validateParams(idParams),
    asyncHandler(async (req, res) => {
      res.json(await getDesign(ctx.db, req.user!.id, String(req.params.id)));
    }),
  );

  router.put(
    '/:id',
    validateParams(idParams),
    validateBody(designInputSchema),
    asyncHandler(async (req, res) => {
      res.json(await updateDesign(ctx.db, req.user!.id, String(req.params.id), req.body));
    }),
  );

  router.delete(
    '/:id',
    validateParams(idParams),
    asyncHandler(async (req, res) => {
      const deleted = await deleteDesign(ctx.db, req.user!.id, String(req.params.id));
      if (!deleted) throw ApiError.notFound('Design not found', 'DESIGN_NOT_FOUND');
      res.json({ ok: true });
    }),
  );

  return router;
}
