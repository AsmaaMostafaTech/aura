import { Router } from 'express';
import { z } from 'zod';
import type { AppContext } from '../context';
import { ApiError, asyncHandler } from '../utils/http';
import { requireAuth } from '../middleware/auth';
import { validateBody, validateQuery } from '../middleware/validate';
import { assistantConfig, chat, clearAssistantHistory, listAssistantHistory } from '../services/ai';
import { STYLE_KEYS, ROOM_KEYS } from './products';

const chatSchema = z.object({
  message: z.string().trim().min(1, 'Message is required').max(8000),
  history: z.array(z.object({ role: z.enum(['user', 'assistant']), content: z.string().max(8000) })).max(40).default([]),
  context: z
    .object({
      style: z.enum(STYLE_KEYS).nullable().optional(),
      room: z.enum(ROOM_KEYS).nullable().optional(),
      budget: z.object({ min: z.number().optional(), max: z.number().optional() }).nullable().optional(),
      productId: z.string().nullable().optional(),
    })
    .nullable()
    .optional(),
  socketId: z.string().trim().min(1).max(80).nullable().optional(),
});
const historyQuery = z.object({ limit: z.coerce.number().int().min(1).max(200).optional() });

export function assistantRoutes(ctx: AppContext): Router {
  const router = Router();
  const authDb = { db: ctx.db, env: ctx.env };

  router.get('/config', (_req, res) => res.json(assistantConfig(ctx.env)));

  router.post(
    '/chat',
    requireAuth(authDb),
    ctx.limiters.assistant,
    validateBody(chatSchema),
    asyncHandler(async (req, res) => {
      const input = req.body as z.infer<typeof chatSchema>;
      const { socketId, ...chatInput } = input;
      // Only stream to a socket that belongs to the requesting user.
      let target: string | null = null;
      if (socketId && ctx.io) {
        const socket = ctx.io.sockets.sockets.get(socketId);
        if (socket && socket.data.userId === req.user!.id) target = socketId;
      }
      const { message } = await chat({ db: ctx.db, env: ctx.env, io: ctx.io }, req.user!, { ...chatInput, context: chatInput.context ?? undefined }, target);
      res.json(message);
    }),
  );

  router.get(
    '/history',
    requireAuth(authDb),
    validateQuery(historyQuery),
    asyncHandler(async (req, res) => {
      const { limit } = res.locals.query as z.infer<typeof historyQuery>;
      res.json(await listAssistantHistory(ctx.db, req.user!.id, limit ?? 50));
    }),
  );

  router.delete(
    '/history',
    requireAuth(authDb),
    asyncHandler(async (req, res) => {
      await clearAssistantHistory(ctx.db, req.user!.id);
      res.json({ ok: true });
    }),
  );

  return router;
}

export { ApiError };
