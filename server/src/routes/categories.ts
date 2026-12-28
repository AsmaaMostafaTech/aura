import { Router } from 'express';
import type { AppContext } from '../context';
import { asyncHandler } from '../utils/http';
import { listCategories } from '../services/catalog';

export function categoriesRoutes(ctx: AppContext): Router {
  const router = Router();
  router.get('/', asyncHandler(async (_req, res) => res.json(await listCategories(ctx.db))));
  return router;
}
