import path from 'node:path';
import dotenv from 'dotenv';
import { ENV_FILE, resolveFromServerRoot } from '../utils/paths';
import { randomToken } from '../utils/ids';

// Loads `server/.env` (path is resolved from the server root, so the cwd does not matter).
dotenv.config({ path: ENV_FILE, quiet: true });

export type DbClient = 'sqlite' | 'mysql';
export type AppEnv = 'development' | 'production' | 'test';

export interface Env {
  nodeEnv: AppEnv;
  isProduction: boolean;
  port: number;
  clientOrigins: string[];
  appUrl: string;

  dbClient: DbClient;
  sqlitePath: string;
  mysql: { host: string; port: number; user: string; password: string; database: string };

  jwtSecret: string;
  jwtSecretIsGenerated: boolean;
  jwtExpiresIn: string;
  cookieName: string;
  cookieSecure: boolean;

  uploadDir: string;
  cloudinaryUrl: string | null;

  smtp: { host: string | null; port: number; user: string | null; pass: string | null; from: string };
  mailEnabled: boolean;

  google: { clientId: string | null; clientSecret: string | null };

  stripe: { secretKey: string | null; publishableKey: string | null; webhookSecret: string | null };

  openai: { apiKey: string | null; baseUrl: string; model: string };

  rateLimit: { enabled: boolean; authLimit: number; authWindowMs: number; assistantLimit: number; assistantWindowMs: number };
}

/** A generated secret is memoised so every `loadEnv()` call in a process signs/verifies with the same key. */
let generatedSecret: string | null = null;
let generatedSecretWarned = false;

function str(key: string, fallback = ''): string {
  const v = process.env[key];
  return v === undefined || v === '' ? fallback : v;
}

function optStr(key: string): string | null {
  const v = process.env[key];
  return v === undefined || v === '' ? null : v;
}

function int(key: string, fallback: number): number {
  const v = Number(process.env[key]);
  return Number.isFinite(v) && v > 0 ? Math.trunc(v) : fallback;
}

function list(key: string, fallback: string[]): string[] {
  const raw = str(key);
  const values = raw
    .split(',')
    .map((v) => v.trim())
    .filter(Boolean);
  return values.length ? values : fallback;
}

export function resolveJwtSecret(): { secret: string; generated: boolean } {
  const configured = optStr('JWT_SECRET');
  if (configured) return { secret: configured, generated: false };
  if (!generatedSecret) generatedSecret = randomToken(32);
  if (!generatedSecretWarned) {
    generatedSecretWarned = true;
    console.warn(
      '[env] WARNING: JWT_SECRET is not set — generated a temporary dev secret. ' +
        'Sessions will be invalidated on restart. Set JWT_SECRET in server/.env for production.',
    );
  }
  return { secret: generatedSecret, generated: true };
}

export function loadEnv(overrides: Partial<Env> = {}): Env {
  const nodeEnvRaw = str('NODE_ENV', 'development').toLowerCase();
  const nodeEnv: AppEnv = nodeEnvRaw === 'production' ? 'production' : nodeEnvRaw === 'test' ? 'test' : 'development';
  const isProduction = nodeEnv === 'production';

  const jwt = resolveJwtSecret();
  if (isProduction && jwt.generated) {
    throw new Error('JWT_SECRET must be set when NODE_ENV=production');
  }

  const dbClientRaw = str('DB_CLIENT', 'sqlite').toLowerCase();
  const dbClient: DbClient = dbClientRaw === 'mysql' ? 'mysql' : 'sqlite';

  const smtpHost = optStr('SMTP_HOST');

  const isVercel = Boolean(process.env.VERCEL);
  const vercelOrigins = [
    process.env.VERCEL_URL,
    process.env.VERCEL_BRANCH_URL,
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
  ]
    .filter((v): v is string => Boolean(v && v.trim()))
    .map((host) => `https://${host.replace(/^https?:\/\//, '').replace(/\/+$/, '')}`);
  const clientOrigins = Array.from(new Set([...list('CLIENT_ORIGIN', ['http://localhost:5173']), ...vercelOrigins]));
  const defaultAppUrl = isVercel
    ? `https://${(process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL || '').replace(/^https?:\/\//, '').replace(/\/+$/, '')}`
    : 'http://localhost:4000';

  const env: Env = {
    nodeEnv,
    isProduction,
    port: int('PORT', 4000),
    clientOrigins,
    appUrl: str('APP_URL', defaultAppUrl).replace(/\/+$/, ''),

    dbClient,
    sqlitePath: str('SQLITE_PATH', isVercel ? '/tmp/aura.db' : './data/aura.db'),
    mysql: {
      host: str('MYSQL_HOST', 'localhost'),
      port: int('MYSQL_PORT', 3306),
      user: str('MYSQL_USER', 'aura'),
      password: str('MYSQL_PASSWORD', 'aura'),
      database: str('MYSQL_DATABASE', 'aura'),
    },

    jwtSecret: jwt.secret,
    jwtSecretIsGenerated: jwt.generated,
    jwtExpiresIn: str('JWT_EXPIRES_IN', '7d'),
    cookieName: 'aura_token',
    cookieSecure: isProduction,

    uploadDir: str('UPLOAD_DIR', isVercel ? '/tmp/uploads' : './uploads'),
    cloudinaryUrl: optStr('CLOUDINARY_URL'),

    smtp: {
      host: smtpHost,
      port: int('SMTP_PORT', 587),
      user: optStr('SMTP_USER'),
      pass: optStr('SMTP_PASS'),
      from: str('SMTP_FROM', 'AURA <concierge@aura.studio>'),
    },
    mailEnabled: Boolean(smtpHost),

    google: { clientId: optStr('GOOGLE_CLIENT_ID'), clientSecret: optStr('GOOGLE_CLIENT_SECRET') },

    stripe: {
      secretKey: optStr('STRIPE_SECRET_KEY'),
      publishableKey: optStr('STRIPE_PUBLISHABLE_KEY'),
      webhookSecret: optStr('STRIPE_WEBHOOK_SECRET'),
    },

    openai: {
      apiKey: optStr('OPENAI_API_KEY'),
      baseUrl: str('OPENAI_BASE_URL', 'https://api.openai.com/v1').replace(/\/+$/, ''),
      model: str('AI_MODEL', 'gpt-4o-mini'),
    },

    rateLimit: {
      enabled: str('RATE_LIMIT_ENABLED', 'true').toLowerCase() !== 'false',
      authLimit: int('RATE_LIMIT_AUTH', 20),
      authWindowMs: 15 * 60_000,
      assistantLimit: int('RATE_LIMIT_ASSISTANT', 30),
      assistantWindowMs: 15 * 60_000,
    },
  };

  // Resolve relative filesystem paths against the server root.
  const merged: Env = { ...env, ...overrides } as Env;
  merged.sqlitePath =
    merged.sqlitePath === ':memory:' ? merged.sqlitePath : path.resolve(resolveFromServerRoot('.'), merged.sqlitePath);
  merged.uploadDir = path.resolve(resolveFromServerRoot('.'), merged.uploadDir);
  return merged;
}

/** Human-readable summary used by the startup log. */
export function envSummary(env: Env): Record<string, string | number | boolean> {
  return {
    port: env.port,
    db: env.dbClient,
    dbTarget: env.dbClient === 'sqlite' ? env.sqlitePath : `${env.mysql.host}:${env.mysql.port}/${env.mysql.database}`,
    payment: env.stripe.secretKey ? 'stripe' : 'test',
    ai: Boolean(env.openai.apiKey),
    googleAuth: Boolean(env.google.clientId),
    mail: env.mailEnabled ? 'smtp' : 'console (dev fallback)',
    uploads: env.cloudinaryUrl ? 'cloudinary' : env.uploadDir,
  };
}
