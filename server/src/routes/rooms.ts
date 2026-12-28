import { Router } from 'express';
import { z } from 'zod';
import type { AppContext } from '../context';
import { ApiError, asyncHandler } from '../utils/http';
import { validateParams } from '../middleware/validate';
import { getRoomScene, loadRoomScenes } from '../services/rooms';

const slugParams = z.object({ slug: z.string().min(1).max(80) });

export function roomsRoutes(ctx: AppContext): Router {
  const router = Router();

  router.get('/', asyncHandler(async (_req, res) => res.json(await loadRoomScenes(ctx.db))));

  router.get(
    '/:slug',
    validateParams(slugParams),
    asyncHandler(async (req, res) => {
      try {
        res.json(await getRoomScene(ctx.db, String(req.params.slug)));
      } catch (err) {
        if (err instanceof ApiError) throw err;
        throw ApiError.notFound('Room not found', 'ROOM_NOT_FOUND');
      }
    }),
  );

  return router;
}
