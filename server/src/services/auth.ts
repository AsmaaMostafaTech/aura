import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import type { Response } from 'express';
import type { AuthResponse, User } from '../../../shared/src/types';
import type { Env } from '../config/env';
import type { Db } from '../db';
import { type UserRow, mapUser } from '../db/rows';
import { newId, randomToken } from '../utils/ids';
import { sqlNow, toSql } from '../utils/dates';
import { ApiError } from '../utils/http';
import { sendMail } from './mail';

export const BCRYPT_ROUNDS = 12;
export const RESET_TOKEN_TTL_MINUTES = 30;

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: User['role'];
  status: User['status'];
  provider: User['provider'];
}

export function toAuthUser(row: UserRow): AuthUser {
  return { id: row.id, name: row.name, email: row.email, role: row.role, status: row.status, provider: row.provider };
}

export function toPublicUser(row: UserRow): User {
  return mapUser(row);
}

export async function hashPassword(password: string, rounds = BCRYPT_ROUNDS): Promise<string> {
  return bcrypt.hash(password, rounds);
}

export async function verifyPassword(password: string, hash: string | null): Promise<boolean> {
  if (!hash) return false;
  return bcrypt.compare(password, hash);
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/* ------------------------------ tokens & cookies ------------------------------ */

export function signToken(user: Pick<UserRow, 'id' | 'role'>, env: Pick<Env, 'jwtSecret' | 'jwtExpiresIn'>): string {
  return jwt.sign({ sub: user.id, role: user.role }, env.jwtSecret, { expiresIn: env.jwtExpiresIn as jwt.SignOptions['expiresIn'] });
}

export function verifyToken(token: string, env: Pick<Env, 'jwtSecret'>): { sub: string; role: User['role'] } | null {
  try {
    const payload = jwt.verify(token, env.jwtSecret);
    const sub = typeof payload === 'string' ? '' : (payload as jwt.JwtPayload).sub;
    const role = typeof payload === 'string' ? 'customer' : ((payload as jwt.JwtPayload).role as User['role'] | undefined);
    if (typeof sub !== 'string' || !sub) return null;
    return { sub, role: role ?? 'customer' };
  } catch {
    return null;
  }
}

export function cookieOptions(env: Pick<Env, 'cookieSecure' | 'jwtExpiresIn'>) {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: env.cookieSecure,
    path: '/',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  };
}

export function setAuthCookie(res: Response, token: string, env: Pick<Env, 'cookieName' | 'cookieSecure' | 'jwtExpiresIn'>): void {
  res.cookie(env.cookieName, token, cookieOptions(env));
}

export function clearAuthCookie(res: Response, env: Pick<Env, 'cookieName'>): void {
  res.clearCookie(env.cookieName, { path: '/' });
}

export function authResponse(row: UserRow): AuthResponse {
  return { user: mapUser(row) };
}

export async function issueSession(res: Response, row: UserRow, env: Env): Promise<AuthResponse> {
  const token = signToken(row, env);
  setAuthCookie(res, token, env);
  return authResponse(row);
}

/* ------------------------------ registration & login ------------------------------ */

export async function findUserByEmail(db: Db, email: string): Promise<UserRow | null> {
  const row = await db.get<UserRow>('SELECT * FROM users WHERE email = ? LIMIT 1', [normalizeEmail(email)]);
  return row ?? null;
}

export async function findUserById(db: Db, id: string): Promise<UserRow | null> {
  const row = await db.get<UserRow>('SELECT * FROM users WHERE id = ? LIMIT 1', [id]);
  return row ?? null;
}

export async function createUser(
  db: Db,
  input: { name: string; email: string; password: string; provider?: 'local' | 'google'; providerId?: string | null; avatarUrl?: string | null; role?: User['role'] },
): Promise<UserRow> {
  const now = sqlNow();
  const id = newId();
  const passwordHash = input.password ? await hashPassword(input.password) : null;
  await db.run(
    `INSERT INTO users (id, name, email, password_hash, role, phone, avatar_url, provider, provider_id, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, NULL, ?, ?, ?, 'active', ?, ?)`,
    [id, input.name, normalizeEmail(input.email), passwordHash, input.role ?? 'customer', input.avatarUrl ?? null, input.provider ?? 'local', input.providerId ?? null, now, now],
  );
  return (await findUserById(db, id))!;
}

export async function registerLocalUser(db: Db, input: { name: string; email: string; password: string }): Promise<UserRow> {
  const existing = await findUserByEmail(db, input.email);
  if (existing) throw ApiError.conflict('An account with this email already exists', 'EMAIL_IN_USE');
  return createUser(db, input);
}

export async function loginWithEmail(db: Db, email: string, password: string): Promise<UserRow> {
  const user = await findUserByEmail(db, email);
  const ok = user ? await verifyPassword(password, user.password_hash) : false;
  if (!user || !ok) throw ApiError.unauthorized('Invalid email or password', 'INVALID_CREDENTIALS');
  if (user.status === 'blocked') throw ApiError.forbidden('This account has been blocked', 'ACCOUNT_BLOCKED');
  return user;
}

/* ------------------------------ password reset ------------------------------ */

function sha256(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

export async function requestPasswordReset(db: Db, env: Env, email: string): Promise<{ devResetUrl?: string; emailUnavailable?: boolean }> {
  // The link itself is only handed back on a developer's machine. On a public site that
  // would let anyone take over an account just by typing its email.
  const mayShowLink = !env.isProduction && !process.env.VERCEL;
  if (!env.mailEnabled && !mayShowLink) return { emailUnavailable: true };
  const user = await findUserByEmail(db, email);
  if (!user) return {}; // never reveal whether the account exists
  const token = randomToken(32);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + RESET_TOKEN_TTL_MINUTES * 60_000);
  await db.run(
    'INSERT INTO password_resets (id, user_id, token_hash, expires_at, used_at, created_at) VALUES (?, ?, ?, ?, NULL, ?)',
    [newId(), user.id, sha256(token), toSql(expiresAt), toSql(now)],
  );
  const resetUrl = `${env.clientOrigins[0]}/reset-password?token=${token}`;
  const sent = await sendMail(env, {
    to: user.email,
    subject: 'Reset your AURA password',
    text: `Hello ${user.name},\n\nWe received a request to reset your AURA password. The link below is valid for ${RESET_TOKEN_TTL_MINUTES} minutes:\n\n${resetUrl}\n\nIf you did not request this, you can safely ignore this email.`,
    html: `<p>Hello ${user.name},</p><p>We received a request to reset your AURA password. The link below is valid for ${RESET_TOKEN_TTL_MINUTES} minutes:</p><p><a href="${resetUrl}">Reset my password</a></p><p>If you did not request this, you can safely ignore this email.</p>`,
  });
  if (!sent.delivered && mayShowLink) return { devResetUrl: resetUrl };
  return {};
}

export async function resetPassword(db: Db, token: string, newPassword: string): Promise<void> {
  const row = await db.get<{ id: string; user_id: string; used_at: string | null; expires_at: string }>(
    'SELECT id, user_id, used_at, expires_at FROM password_resets WHERE token_hash = ? LIMIT 1',
    [sha256(token)],
  );
  if (!row || row.used_at || row.expires_at < sqlNow()) {
    throw ApiError.badRequest('This reset link is invalid or has expired', 'INVALID_RESET_TOKEN');
  }
  const passwordHash = await hashPassword(newPassword);
  await db.transaction(async (tx) => {
    await tx.run('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?', [passwordHash, sqlNow(), row.user_id]);
    await tx.run('UPDATE password_resets SET used_at = ? WHERE id = ?', [sqlNow(), row.id]);
  });
}

export async function updateProfile(
  db: Db,
  user: AuthUser,
  input: { name?: string; phone?: string | null; currentPassword?: string; newPassword?: string },
): Promise<UserRow> {
  const row = await findUserById(db, user.id);
  if (!row) throw ApiError.unauthorized();
  const fields: string[] = [];
  const params: unknown[] = [];
  if (input.name !== undefined) {
    fields.push('name = ?');
    params.push(input.name.trim());
  }
  if (input.phone !== undefined) {
    fields.push('phone = ?');
    params.push(input.phone === null || input.phone === '' ? null : input.phone.trim());
  }
  if (input.newPassword !== undefined) {
    if (row.password_hash) {
      const ok = input.currentPassword ? await verifyPassword(input.currentPassword, row.password_hash) : false;
      if (!ok) throw ApiError.unprocessable('Current password is incorrect', 'INVALID_CURRENT_PASSWORD', { currentPassword: 'Incorrect password' });
    }
    fields.push('password_hash = ?');
    params.push(await hashPassword(input.newPassword));
  }
  if (fields.length === 0) return row;
  fields.push('updated_at = ?');
  params.push(sqlNow(), user.id);
  await db.run(`UPDATE users SET ${fields.join(', ')} WHERE id = ?`, params);
  return (await findUserById(db, user.id))!;
}
