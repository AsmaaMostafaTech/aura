import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { Server } from 'socket.io';
import { loadEnv, envSummary, type Env } from './config/env';
import { createDb, type Db } from './db';
import { migrate } from './db/migrate';
import type { AppContext } from './context';
import { createRateLimiters } from './middleware/rateLimit';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { CLIENT_DIST_DIR } from './utils/paths';
import { parseCookies } from './utils/http';
import { verifyToken } from './services/auth';
import { findUserById, toAuthUser } from './services/auth';
import { authRoutes } from './routes/auth';
import { categoriesRoutes } from './routes/categories';
import { collectionsRoutes } from './routes/collections';
import { couponsRoutes } from './routes/coupons';
import { designsRoutes } from './routes/designs';
import { discoveryRoutes, productsRoutes } from './routes/products';
import { miscRoutes } from './routes/misc';
import { ordersRoutes } from './routes/orders';
import { roomsRoutes } from './routes/rooms';
import { assistantRoutes } from './routes/assistant';
import { wishlistRoutes } from './routes/wishlist';
import { webhooksRoutes } from './routes/webhooks';
import { adminRoutes } from './routes/admin';
import { seedIfEmpty } from './seed/seed';

export interface CreateAppOptions {
  db?: Db;
  env?: Partial<Env>;
}

/** Builds the Express app (no listener). Used by the bootstrap and by tests. */
export async function createApp(opts: CreateAppOptions = {}): Promise<Express> {
  const env = loadEnv(opts.env);
  const db = opts.db ?? (await createDb(env));
  await migrate(db);
  const ctx: AppContext = { db, env, io: null, limiters: createRateLimiters(env) };

  const app = express();
  app.disable('x-powered-by');
  if (env.isProduction) app.set('trust proxy', 1);
  app.use(
    helmet({
      contentSecurityPolicy: {
        useDefaults: true,
        directives: {
          'default-src': ["'self'"],
          'script-src': ["'self'", "'unsafe-inline'", "'unsafe-eval'", 'blob:', 'https://js.stripe.com'],
          'style-src': ["'self'", "'unsafe-inline'"],
          'font-src': ["'self'", 'data:'],
          'img-src': ["'self'", 'data:', 'blob:', 'https:'],
          'connect-src': ["'self'", 'ws:', 'wss:', 'https:'],
          'frame-src': ["'self'", 'https://js.stripe.com', 'https://hooks.stripe.com'],
          'worker-src': ["'self'", 'blob:'],
          'media-src': ["'self'", 'blob:'],
        },
      },
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      crossOriginEmbedderPolicy: false,
    }),
  );
  app.use(cors({ origin: env.clientOrigins, credentials: true }));
  app.use(cookieParser());

  // Stripe needs the raw body: mount before the JSON parser.
  app.use('/api/webhooks', webhooksRoutes(ctx));
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', async (_req, res) => {
    try {
      await db.get('SELECT 1 AS ok');
      res.json({ status: 'ok', db: db.client, time: new Date().toISOString() });
    } catch {
      res.status(503).json({ status: 'error', db: db.client, time: new Date().toISOString() });
    }
  });
  app.use('/api/auth', authRoutes(ctx));
  app.use('/api/products', productsRoutes(ctx));
  app.use('/api', discoveryRoutes(ctx));
  app.use('/api/categories', categoriesRoutes(ctx));
  app.use('/api/collections', collectionsRoutes(ctx));
  app.use('/api/wishlist', wishlistRoutes(ctx));
  app.use('/api/coupons', couponsRoutes(ctx));
  app.use('/api/orders', ordersRoutes(ctx));
  app.use('/api/designs', designsRoutes(ctx));
  app.use('/api/rooms', roomsRoutes(ctx));
  app.use('/api/assistant', assistantRoutes(ctx));
  app.use('/api', miscRoutes(ctx));
  app.use('/api/admin', adminRoutes(ctx));
  app.use('/api', notFoundHandler());

  app.use('/uploads', express.static(env.uploadDir, { maxAge: '1d', fallthrough: true }));

  if (fs.existsSync(CLIENT_DIST_DIR)) {
    app.use(express.static(CLIENT_DIST_DIR, { index: false }));
    app.get(/^(?!\/(api|uploads|socket\.io)\/).*/, (_req, res) => res.sendFile(path.join(CLIENT_DIST_DIR, 'index.html')));
  }

  app.use(errorHandler({ log: env.nodeEnv !== 'test' }));
  app.locals.db = db;
  app.locals.env = env;
  app.locals.ctx = ctx;
  return app;
}

/** Socket.IO: admins join `role:admin`, everyone joins `user:<id>`; assistant streams go to a socket id. */
export function attachSocket(server: http.Server, ctx: AppContext): Server {
  const io = new Server(server, { cors: { origin: ctx.env.clientOrigins, credentials: true } });
  io.on('connection', (socket) => {
    const token = parseCookies(socket.handshake.headers.cookie)[ctx.env.cookieName];
    const payload = token ? verifyToken(token, ctx.env) : null;
    if (payload) {
      findUserById(ctx.db, payload.sub).then((row) => {
        if (!row) return;
        const user = toAuthUser(row);
        socket.data.userId = user.id;
        socket.data.role = user.role;
        socket.join(`user:${user.id}`);
        if (user.role === 'admin' || user.role === 'superadmin') socket.join('role:admin');
      }).catch(() => undefined);
    }
    socket.on('assistant:subscribe', (payload: { requestId?: string }) => {
      if (payload && typeof payload.requestId === 'string') socket.join(`assistant:${payload.requestId}`);
    });
    socket.on('disconnect', () => undefined);
  });
  return io;
}

async function main(): Promise<void> {
  const env = loadEnv();
  const db = await createDb(env);
  await migrate(db);
  const seeded = await seedIfEmpty(db, env);
  const app = await createApp({ db, env });
  const ctx = app.locals.ctx as AppContext;
  const server = http.createServer(app);
  const io = attachSocket(server, ctx);
  ctx.io = io;
  app.set('io', io);
  server.listen(env.port, () => {
    const summary = envSummary(env);
    console.log(`\n  AURA API ready on http://localhost:${summary.port}`);
    console.log(`  db: ${summary.db} (${summary.dbTarget}) · payment: ${summary.payment} · ai: ${summary.ai ? 'enabled' : 'disabled'} · google auth: ${summary.googleAuth ? 'on' : 'off'} · mail: ${summary.mail}`);
    console.log(`  uploads: ${summary.uploads}${seeded.seeded ? ' · database seeded' : ''}\n`);
  });
  const shutdown = async () => {
    server.close();
    io.close();
    await db.close();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

let serverlessAppPromise: Promise<Express> | null = null;

/** Memoized Express bootstrap for serverless runtimes (Vercel Functions). */
export function getServerlessApp(): Promise<Express> {
  if (!serverlessAppPromise) {
    serverlessAppPromise = (async () => {
      const env = loadEnv();
      const db = await createDb(env);
      await migrate(db);
      await seedIfEmpty(db, env);
      return createApp({ db, env });
    })().catch((err) => {
      serverlessAppPromise = null;
      throw err;
    });
  }
  return serverlessAppPromise;
}

if (process.argv[1] && typeof import.meta?.url === 'string' && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch((err) => {
    console.error('[boot] failed to start:', err);
    process.exit(1);
  });
}
