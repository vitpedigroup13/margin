import crypto from 'node:crypto';

export interface TokenClaims {
  sub: string;
  email: string;
  iat: number;
  exp: number;
}

export const SESSION_COOKIE_NAME = 'margin_session';
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

const MIN_SESSION_SECRET_LENGTH = 32;
const DISALLOWED_PLACEHOLDER_SECRETS = new Set([
  'replace_with_a_long_random_secret',
  'your_session_secret',
  'changeme',
  'secret',
]);

function loadSessionSecret(): string {
  const raw = process.env.SESSION_SECRET?.trim() ?? '';
  if (!raw) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error(
        'SESSION_SECRET environment variable is required in production. Set a strong random secret (at least 32 characters) before starting the server.'
      );
    }
    console.warn(
      '[auth] SESSION_SECRET is not set; using an ephemeral in-memory secret for development. Configure SESSION_SECRET (32+ random characters) in your Secrets for persistence across server restarts.'
    );
    return crypto.randomBytes(32).toString('hex');
  }
  if (
    DISALLOWED_PLACEHOLDER_SECRETS.has(raw.toLowerCase()) ||
    raw.length < MIN_SESSION_SECRET_LENGTH
  ) {
    throw new Error(
      `SESSION_SECRET must be a non-placeholder secret of at least ${MIN_SESSION_SECRET_LENGTH} characters.`
    );
  }
  return raw;
}

const SESSION_SECRET = loadSessionSecret();

export const DEMO_NO_PASSWORD_SENTINEL = '!DEMO_ACCOUNT_NO_PASSWORD!';

// Track explicitly logged-out tokens in memory until their natural expiry
const revokedTokenExpiries = new Map<string, number>();

function tokenFingerprint(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function pruneRevokedTokens(nowSec: number): void {
  if (revokedTokenExpiries.size === 0) return;
  for (const [key, exp] of revokedTokenExpiries.entries()) {
    if (exp <= nowSec) {
      revokedTokenExpiries.delete(key);
    }
  }
}

const MAX_REVOKED_TOKENS = 10_000;

export function revokeAuthToken(token: string): void {
  const claims = verifyAuthToken(token);
  if (!claims) return;
  const nowSec = Math.floor(Date.now() / 1000);
  pruneRevokedTokens(nowSec);
  if (revokedTokenExpiries.size >= MAX_REVOKED_TOKENS) {
    const oldestKey = revokedTokenExpiries.keys().next().value;
    if (oldestKey) revokedTokenExpiries.delete(oldestKey);
  }
  revokedTokenExpiries.set(tokenFingerprint(token), claims.exp);
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  if (!storedHash || storedHash === DEMO_NO_PASSWORD_SENTINEL) {
    return false;
  }
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;

  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expectedBuf = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expectedBuf.length) return false;
    return crypto.timingSafeEqual(derived, expectedBuf);
  } catch {
    return false;
  }
}

function toBase64Url(input: Buffer | string): string {
  return Buffer.from(input).toString('base64url');
}

function fromBase64Url(input: string): string {
  return Buffer.from(input, 'base64url').toString('utf8');
}

export function signAuthToken(userId: string, email: string): string {
  const nowSec = Math.floor(Date.now() / 1000);
  const header = toBase64Url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = toBase64Url(
    JSON.stringify({
      sub: userId,
      email,
      iat: nowSec,
      exp: nowSec + SESSION_TTL_SECONDS,
    } satisfies TokenClaims)
  );
  const signingInput = `${header}.${payload}`;
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(signingInput)
    .digest('base64url');
  return `${signingInput}.${sig}`;
}

export function verifyAuthToken(token: string): TokenClaims | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  const [header, payload, signature] = parts;
  if (!header || !payload || !signature) return null;

  const signingInput = `${header}.${payload}`;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(signingInput)
    .digest('base64url');

  const sigBuf = Buffer.from(signature);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const parsedHeader = JSON.parse(fromBase64Url(header)) as { alg?: unknown; typ?: unknown };
    if (parsedHeader.alg !== 'HS256' || parsedHeader.typ !== 'JWT') {
      return null;
    }

    const parsed = JSON.parse(fromBase64Url(payload)) as Partial<TokenClaims>;
    if (
      typeof parsed.sub !== 'string' ||
      !parsed.sub ||
      typeof parsed.email !== 'string' ||
      typeof parsed.exp !== 'number' ||
      typeof parsed.iat !== 'number' ||
      !Number.isFinite(parsed.exp) ||
      !Number.isFinite(parsed.iat)
    ) {
      return null;
    }
    const nowSec = Math.floor(Date.now() / 1000);
    if (parsed.exp <= nowSec || parsed.iat > nowSec + 60) return null;
    pruneRevokedTokens(nowSec);
    if (revokedTokenExpiries.has(tokenFingerprint(token))) return null;
    return parsed as TokenClaims;
  } catch {
    return null;
  }
}
