import { createHmac, timingSafeEqual } from 'node:crypto';

export const LINK_COOKIE = 'add-account-for';
export const LINK_TTL_SECONDS = 600;

type TokenOptions = { now?: number; secret?: string };

function getSecret(secret?: string): string {
  const s = secret ?? process.env.AUTH_SECRET;
  if (!s) throw new Error('AUTH_SECRET is not set');
  return s;
}

function sign(payload: string, secret: string): string {
  return createHmac('sha256', secret)
    .update(`link-account:${payload}`)
    .digest('base64url');
}

export function createLinkToken(
  userId: string,
  { now = Date.now(), secret }: TokenOptions = {},
): string {
  const s = getSecret(secret);
  const exp = Math.floor(now / 1000) + LINK_TTL_SECONDS;
  const payload = Buffer.from(JSON.stringify({ uid: userId, exp })).toString(
    'base64url',
  );
  return `${payload}.${sign(payload, s)}`;
}

export function verifyLinkToken(
  token: string,
  currentUserId: string | undefined | null,
  { now = Date.now(), secret }: TokenOptions = {},
): string | null {
  const s = getSecret(secret);
  if (!currentUserId || typeof token !== 'string') return null;

  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  if (!payload || !sig) return null;

  const expected = Buffer.from(sign(payload, s));
  const actual = Buffer.from(sig);
  if (expected.length !== actual.length) return null;
  if (!timingSafeEqual(expected, actual)) return null;

  let data: unknown;
  try {
    data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
  if (!data || typeof data !== 'object') return null;
  const { uid, exp } = data as { uid?: unknown; exp?: unknown };
  if (typeof uid !== 'string' || typeof exp !== 'number') return null;
  if (exp * 1000 <= now) return null;
  if (uid !== currentUserId) return null;
  return uid;
}
