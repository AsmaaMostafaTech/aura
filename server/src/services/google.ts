import { OAuth2Client } from 'google-auth-library';
import type { Env } from '../config/env';
import type { Db } from '../db';
import type { UserRow } from '../db/rows';
import { ApiError } from '../utils/http';
import { sqlNow } from '../utils/dates';
import { createUser, findUserByEmail, normalizeEmail } from './auth';

export interface GoogleProfile {
  sub: string;
  email: string;
  emailVerified: boolean;
  name: string;
  picture: string | null;
}

export function googleEnabled(env: Pick<Env, 'google'>): boolean {
  return Boolean(env.google.clientId);
}

export function googleRedirectUri(env: Pick<Env, 'appUrl'>): string {
  return `${env.appUrl}/api/auth/google/callback`;
}

export function getOAuthClient(env: Pick<Env, 'google' | 'appUrl'>): OAuth2Client | null {
  if (!env.google.clientId) return null;
  return new OAuth2Client(env.google.clientId, env.google.clientSecret ?? undefined, googleRedirectUri(env));
}

/** Google consent-screen URL requesting the openid/email/profile scopes. */
export function buildAuthUrl(env: Pick<Env, 'google' | 'appUrl'>, state?: string): string {
  const client = getOAuthClient(env);
  if (!client) throw new ApiError(501, 'Google sign-in is not configured', 'GOOGLE_NOT_CONFIGURED');
  return client.generateAuthUrl({
    access_type: 'offline',
    scope: ['openid', 'email', 'profile'],
    include_granted_scopes: true,
    ...(state ? { state } : {}),
  });
}

/** Exchanges the authorization code for tokens and verifies the ID token. */
export async function exchangeGoogleCode(env: Pick<Env, 'google' | 'appUrl'>, code: string): Promise<GoogleProfile> {
  const client = getOAuthClient(env);
  if (!client) throw new ApiError(501, 'Google sign-in is not configured', 'GOOGLE_NOT_CONFIGURED');
  const { tokens } = await client.getToken(code);
  if (!tokens.id_token) throw ApiError.unauthorized('Google did not return an ID token', 'GOOGLE_TOKEN_MISSING');
  const ticket = await client.verifyIdToken({ idToken: tokens.id_token, audience: env.google.clientId ?? undefined });
  const payload = ticket.getPayload();
  if (!payload?.sub || !payload.email) throw ApiError.unauthorized('Google account has no email', 'GOOGLE_EMAIL_MISSING');
  return {
    sub: payload.sub,
    email: normalizeEmail(payload.email),
    emailVerified: Boolean(payload.email_verified),
    name: payload.name ?? payload.email.split('@')[0],
    picture: payload.picture ?? null,
  };
}

/** Finds the user linked to the Google account; links by verified email or creates a new customer. */
export async function findOrCreateGoogleUser(db: Db, profile: GoogleProfile): Promise<UserRow> {
  const linked = await db.get<UserRow>('SELECT * FROM users WHERE provider = ? AND provider_id = ? LIMIT 1', ['google', profile.sub]);
  if (linked) return linked;
  const byEmail = profile.emailVerified ? await findUserByEmail(db, profile.email) : null;
  if (byEmail) {
    await db.run('UPDATE users SET provider = ?, provider_id = ?, avatar_url = COALESCE(?, avatar_url), updated_at = ? WHERE id = ?', [
      'google',
      profile.sub,
      profile.picture,
      sqlNow(),
      byEmail.id,
    ]);
    const updated = await db.get<UserRow>('SELECT * FROM users WHERE id = ?', [byEmail.id]);
    if (updated) return updated;
  }
  return createUser(db, {
    name: profile.name,
    email: profile.email,
    password: '',
    provider: 'google',
    providerId: profile.sub,
    avatarUrl: profile.picture,
  });
}
