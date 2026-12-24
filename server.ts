import 'dotenv/config';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import type { WorkspaceState } from './src/types/margin.ts';
import {
  hashPassword,
  revokeAuthToken,
  SESSION_COOKIE_NAME,
  SESSION_TTL_SECONDS,
  signAuthToken,
  verifyAuthToken,
  verifyPassword,
} from './server/auth.ts';
import {
  assertProductionDatabaseConfig,
  checkDatabaseHealth,
  createSharedStudyGroup,
  createUserAccount,
  DuplicateEmailError,
  findUserByEmail,
  findUserById,
  getUserStudyGroups,
  hydrateWorkspaceForUser,
  joinSharedStudyGroupByCode,
  leaveSharedStudyGroup,
  postSharedGroupActivity,
  removeSharedGroupMember,
  resetUserWorkspaceInDb,
  rowToUserProfile,
  saveUserWorkspace,
  updateSharedGroupPrivacy,
} from './server/db.ts';
import type { DbUserRow } from './server/db.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

interface SearchRequestPayload {
  query?: string;
  category?: string;
  level?: string;
  language?: string;
  sortBy?: 'popularity' | 'reviews' | 'relevance';
}

interface ResourceItem {
  id: string;
  title: string;
  category: string;
  provider: string;
  url: string;
  description: string;
  subject: string;
  topic: string;
  language: string;
  difficulty: 'Introductory' | 'Intermediate' | 'Advanced';
  level?: string;
  sourceKind?: 'youtube' | 'web' | 'pdf' | 'test';
  popularitySignal?: string;
  popularityScore?: number;
  durationLabel?: string;
}

interface GroundingSource {
  title: string;
  url: string;
}

const BROWSER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/536.36';

function isPrivateOrLocalHostname(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host === '::1' ||
    host === '0.0.0.0' ||
    host.startsWith('127.') ||
    host.startsWith('10.') ||
    host.startsWith('192.168.') ||
    host.startsWith('169.254.')
  ) {
    return true;
  }
  const match172 = host.match(/^172\.(\d{1,3})\./);
  if (match172) {
    const secondOctet = Number(match172[1]);
    if (secondOctet >= 16 && secondOctet <= 31) return true;
  }
  return false;
}

function isValidHttpUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  try {
    const parsed = new URL(value.trim());
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
    if (parsed.hostname.includes('example.com')) return false;
    if (isPrivateOrLocalHostname(parsed.hostname)) return false;
    return true;
  } catch {
    return false;
  }
}

function getHostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

function stripHtml(text: string): string {
  return text
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    })
    .replace(/&#(\d+);/g, (_m, dec) => {
      const code = Number.parseInt(dec, 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    })
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;|&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function buildResourceId(url: string, title: string, idx: number): string {
  const base = `${url}-${title}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);
  return `web-${base || 'res'}-${idx}`;
}

function inferDifficultyForLevel(level: string): 'Introductory' | 'Intermediate' | 'Advanced' {
  const l = level.toLowerCase();
  if (/grade [1-8]\b/.test(l)) return 'Introductory';
  if (/postgraduate|pg|doctoral|phd/.test(l)) return 'Advanced';
  return 'Intermediate';
}

function inferSourceKind(url: string, hint?: string): 'youtube' | 'web' | 'pdf' | 'test' {
  const lowerUrl = url.toLowerCase();
  const lowerHint = (hint ?? '').toLowerCase();
  if (lowerUrl.includes('youtube.com') || lowerUrl.includes('youtu.be') || lowerHint === 'youtube') {
    return 'youtube';
  }
  if (lowerUrl.endsWith('.pdf') || lowerUrl.includes('.pdf?') || lowerHint === 'pdf') {
    return 'pdf';
  }
  if (lowerHint === 'test' || /quiz|practice|exam|test/.test(lowerHint)) {
    return 'test';
  }
  return 'web';
}

function inferCategoryFromUrl(url: string, hint?: string): string {
  const kind = inferSourceKind(url, hint);
  if (kind === 'youtube') {
    return url.includes('playlist') ? 'YouTube playlists' : 'YouTube video lectures';
  }
  if (kind === 'pdf') return 'PDF notes and study material';
  if (/coursera|udemy|edx|khanacademy|ocw\.mit|nptel|codecademy|freecodecamp/i.test(url)) {
    return 'Educational platforms and courses';
  }
  if (/quiz|practice|leetcode|hackerrank|brilliant|exam/i.test(url)) {
    return 'Practice questions';
  }
  return 'Web Result';
}

function buildEffectiveQuery(
  query: string,
  category: string,
  level: string,
  language: string
): string {
  const parts = [query.trim()];
  if (category && category !== 'all') {
    switch (category) {
      case 'YouTube video lectures':
        parts.push('youtube video');
        break;
      case 'YouTube playlists':
        parts.push('youtube playlist');
        break;
      case 'PDF notes and study material':
        parts.push('pdf notes');
        break;
      case 'Practice questions':
      case 'Question banks':
        parts.push('practice questions');
        break;
      case 'Previous examination papers':
        parts.push('previous exam papers');
        break;
      case 'Reference books and documentation':
        parts.push('documentation textbook');
        break;
      case 'Quick revision material':
        parts.push('cheat sheet summary');
        break;
      case 'Interactive simulations':
        parts.push('interactive simulation');
        break;
      case 'Educational platforms and courses':
        parts.push('online course');
        break;
      default:
        parts.push(category);
    }
  }
  if (level && level !== 'all') parts.push(level);
  if (language && language !== 'all' && language.toLowerCase() !== 'english') {
    parts.push(language);
  }
  return parts.join(' ').trim();
}

function getDdgRegionCode(language: string): string {
  switch (language.toLowerCase()) {
    case 'hindi':
      return 'in-en';
    case 'spanish':
      return 'es-es';
    case 'french':
      return 'fr-fr';
    case 'german':
      return 'de-de';
    case 'english':
    case 'all':
    default:
      return 'us-en';
  }
}

function getBingLocaleParams(language: string): { setlang: string; cc: string } {
  switch (language.toLowerCase()) {
    case 'hindi':
      return { setlang: 'en-IN', cc: 'IN' };
    case 'spanish':
      return { setlang: 'es-ES', cc: 'ES' };
    case 'french':
      return { setlang: 'fr-FR', cc: 'FR' };
    case 'german':
      return { setlang: 'de-DE', cc: 'DE' };
    case 'english':
    case 'all':
    default:
      return { setlang: 'en-US', cc: 'US' };
  }
}

function unwrapXmlTag(raw: string): string {
  return stripHtml(raw.replace(/^<!\[CDATA\[([\s\S]*?)\]\]>$/i, '$1'));
}

async function searchBingRssWeb(
  rawQuery: string,
  effectiveQuery: string,
  category: string,
  level: string,
  language: string
): Promise<ResourceItem[]> {
  const { setlang, cc } = getBingLocaleParams(language);
  const res = await fetch(
    `https://www.bing.com/search?q=${encodeURIComponent(effectiveQuery)}&format=rss&setlang=${encodeURIComponent(setlang)}&cc=${encodeURIComponent(cc)}`,
    {
      headers: {
        'User-Agent': BROWSER_UA,
        Accept: 'application/rss+xml, application/xml, text/xml',
        'Accept-Language': 'en-US,en;q=0.9',
      },
      signal: AbortSignal.timeout(6500),
    }
  );
  if (!res.ok) return [];
  const xml = await res.text();
  const blocks = xml.split('<item>').slice(1);
  const items: ResourceItem[] = [];
  const seenUrls = new Set<string>();

  for (const block of blocks) {
    const titleRaw = block.match(/<title>([\s\S]*?)<\/title>/i)?.[1] ?? '';
    const linkRaw = block.match(/<link>([\s\S]*?)<\/link>/i)?.[1] ?? '';
    const descRaw = block.match(/<description>([\s\S]*?)<\/description>/i)?.[1] ?? '';

    const title = unwrapXmlTag(titleRaw);
    const url = unwrapXmlTag(linkRaw);
    if (!title || !isValidHttpUrl(url) || seenUrls.has(url)) continue;

    const host = getHostname(url);
    if (host === 'bing.com' || host.endsWith('.bing.com')) continue;

    const description = unwrapXmlTag(descRaw) || `Web search result for "${rawQuery}".`;

    seenUrls.add(url);
    items.push({
      id: buildResourceId(url, title, items.length),
      title,
      url,
      provider: host || 'Web',
      category: category !== 'all' ? category : inferCategoryFromUrl(url),
      level: level !== 'all' ? level : undefined,
      sourceKind: inferSourceKind(url),
      subject: rawQuery,
      topic: rawQuery,
      language: language !== 'all' ? language : 'English',
      difficulty: inferDifficultyForLevel(level),
      popularitySignal: 'Web Search',
      popularityScore: Math.max(60, 98 - items.length * 3),
      description,
    });
    if (items.length >= 10) break;
  }

  return items;
}

async function searchDuckDuckGoLiteWeb(
  rawQuery: string,
  effectiveQuery: string,
  category: string,
  level: string,
  language: string
): Promise<ResourceItem[]> {
  const kl = getDdgRegionCode(language);
  const res = await fetch(
    `https://lite.duckduckgo.com/lite/?q=${encodeURIComponent(effectiveQuery)}&kl=${encodeURIComponent(kl)}`,
    {
      headers: {
        'User-Agent': BROWSER_UA,
        Accept: 'text/html',
        'Accept-Language': 'en-US,en;q=0.9',
      },
      signal: AbortSignal.timeout(6500),
    }
  );
  if (!res.ok) return [];
  const html = await res.text();
  if (html.includes('anomaly-modal') || !html.includes('result-link')) return [];

  const rows = html.split(/<tr[^>]*>/i);
  const items: ResourceItem[] = [];
  const seenUrls = new Set<string>();

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    if (!row.includes('result-link')) continue;
    const linkMatch =
      row.match(/<a[^>]*href="([^"]+)"[^>]*class=['"]result-link['"][^>]*>([\s\S]*?)<\/a>/i) ??
      row.match(/<a[^>]*class=['"]result-link['"][^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i);
    if (!linkMatch) continue;

    let url = stripHtml(linkMatch[1]);
    if (url.startsWith('//')) url = `https:${url}`;
    try {
      const parsed = new URL(url);
      if (parsed.hostname.includes('duckduckgo.com') && parsed.pathname.startsWith('/y.js')) {
        continue;
      }
      const uddg = parsed.searchParams.get('uddg');
      if (uddg && isValidHttpUrl(uddg)) {
        url = uddg;
      }
    } catch {
      // Keep url as-is
    }
    if (!isValidHttpUrl(url) || seenUrls.has(url)) continue;

    const title = stripHtml(linkMatch[2]);
    if (!title) continue;

    let description = `Web search result for "${rawQuery}".`;
    const nextRow = rows[i + 1] ?? '';
    const snipMatch = nextRow.match(/class=['"]result-snippet['"][^>]*>([\s\S]*?)<\/td>/i);
    if (snipMatch) {
      description = stripHtml(snipMatch[1]) || description;
    }

    const hostname = getHostname(url) || 'Web';
    seenUrls.add(url);
    items.push({
      id: buildResourceId(url, title, items.length),
      title,
      url,
      provider: hostname,
      category: category !== 'all' ? category : inferCategoryFromUrl(url),
      level: level !== 'all' ? level : undefined,
      sourceKind: inferSourceKind(url),
      subject: rawQuery,
      topic: rawQuery,
      language: language !== 'all' ? language : 'English',
      difficulty: inferDifficultyForLevel(level),
      popularitySignal: 'Web Search',
      popularityScore: Math.max(60, 98 - items.length * 3),
      description,
    });
    if (items.length >= 10) break;
  }

  return items;
}

/* ------------------ UNIFIED BROWSER WEB SEARCH ------------------ */
async function searchInternetResources(payload: SearchRequestPayload) {
  const rawQuery = (payload.query ?? '').trim().slice(0, 200);
  if (!rawQuery) {
    return {
      items: [] as ResourceItem[],
      total: 0,
      normalizedQuery: '',
      groundingSources: [] as GroundingSource[],
    };
  }

  const category = payload.category ?? 'all';
  const level = payload.level ?? 'all';
  const language = payload.language ?? 'all';
  const effectiveQuery = buildEffectiveQuery(rawQuery, category, level, language);

  let items = await searchBingRssWeb(
    rawQuery,
    effectiveQuery,
    category,
    level,
    language
  ).catch(() => [] as ResourceItem[]);

  if (items.length === 0) {
    items = await searchDuckDuckGoLiteWeb(
      rawQuery,
      effectiveQuery,
      category,
      level,
      language
    ).catch(() => [] as ResourceItem[]);
  }

  return {
    items,
    total: items.length,
    normalizedQuery: rawQuery.toLowerCase(),
    groundingSources: [] as GroundingSource[],
  };
}

interface AuthenticatedRequest extends Request {
  authUser?: DbUserRow;
  authSource?: 'cookie' | 'bearer';
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  if (!cookieHeader || typeof cookieHeader !== 'string') return {};
  const result: Record<string, string> = {};
  for (const part of cookieHeader.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = part.slice(0, eqIdx).trim();
    const rawVal = part.slice(eqIdx + 1).trim();
    if (!key) continue;
    try {
      result[key] = decodeURIComponent(rawVal);
    } catch {
      result[key] = rawVal;
    }
  }
  return result;
}

function extractSessionToken(req: Request): {
  token: string | null;
  source: 'cookie' | 'bearer' | null;
} {
  const cookies = parseCookies(req.headers.cookie);
  const cookieToken = cookies[SESSION_COOKIE_NAME]?.trim();
  if (cookieToken) {
    return { token: cookieToken, source: 'cookie' };
  }

  const header = req.headers.authorization;
  if (header && typeof header === 'string' && header.startsWith('Bearer ')) {
    const bearer = header.slice(7).trim();
    if (bearer) {
      return { token: bearer, source: 'bearer' };
    }
  }

  return { token: null, source: null };
}

function isSecureHttpContext(req: Request): boolean {
  const forwardedProto = (req.headers['x-forwarded-proto'] as string | undefined)
    ?.split(',')[0]
    ?.trim()
    .toLowerCase();
  return Boolean(req.secure || forwardedProto === 'https');
}

function setSessionCookie(req: Request, res: Response, token: string): void {
  const base = `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; Max-Age=${SESSION_TTL_SECONDS}`;
  if (isSecureHttpContext(req)) {
    res.setHeader('Set-Cookie', `${base}; Secure; SameSite=None; Partitioned`);
  } else {
    res.setHeader('Set-Cookie', `${base}; SameSite=Lax`);
  }
}

function clearSessionCookie(req: Request, res: Response): void {
  const base = `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT`;
  if (isSecureHttpContext(req)) {
    res.setHeader('Set-Cookie', `${base}; Secure; SameSite=None; Partitioned`);
  } else {
    res.setHeader('Set-Cookie', `${base}; SameSite=Lax`);
  }
}

function getConfiguredAllowedOrigins(): Set<string> {
  const origins = new Set<string>();
  const candidates = [process.env.APP_URL, process.env.FRONTEND_ORIGIN];
  for (const candidate of candidates) {
    if (!candidate) continue;
    const trimmed = candidate.trim();
    if (!trimmed || trimmed === 'MY_APP_URL') continue;
    try {
      origins.add(new URL(trimmed).origin);
    } catch {
      // Ignore malformed env origin
    }
  }
  return origins;
}

function isAllowedOrigin(req: Request, originHeader: string): boolean {
  let parsedOrigin: URL;
  try {
    parsedOrigin = new URL(originHeader);
  } catch {
    return false;
  }

  const configured = getConfiguredAllowedOrigins();
  if (configured.has(parsedOrigin.origin)) {
    return true;
  }

  const forwardedHost = (req.headers['x-forwarded-host'] as string | undefined)
    ?.split(',')[0]
    ?.trim()
    .toLowerCase();
  const hostHeader = req.headers.host?.trim().toLowerCase();
  const originHost = parsedOrigin.host.toLowerCase();

  if ((forwardedHost && originHost === forwardedHost) || (hostHeader && originHost === hostHeader)) {
    return true;
  }

  if (
    process.env.NODE_ENV !== 'production' &&
    (parsedOrigin.hostname === 'localhost' || parsedOrigin.hostname === '127.0.0.1')
  ) {
    return true;
  }

  return false;
}

async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { token, source } = extractSessionToken(req);
    if (!token) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const claims = verifyAuthToken(token);
    if (!claims) {
      res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
      return;
    }
    const user = await findUserById(claims.sub);
    if (!user) {
      res.status(401).json({ error: 'Account not found.' });
      return;
    }
    req.authUser = user;
    req.authSource = source ?? undefined;
    next();
  } catch (err) {
    console.error('Auth verification error:', err);
    res.status(500).json({ error: 'Authentication check failed.' });
  }
}

function isValidEmail(email: unknown): email is string {
  if (typeof email !== 'string') return false;
  const trimmed = email.trim();
  return trimmed.length >= 3 && trimmed.length <= 160 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
}

const AUTH_RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const AUTH_RATE_LIMIT_MAX_ATTEMPTS = 40;
const MAX_RATE_LIMIT_BUCKETS = 5000;
const authRateBuckets = new Map<string, { count: number; resetAt: number }>();

function checkAuthRateLimit(req: Request, bucketSuffix = ''): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  if (authRateBuckets.size > MAX_RATE_LIMIT_BUCKETS) {
    for (const [key, entry] of authRateBuckets.entries()) {
      if (entry.resetAt <= now) authRateBuckets.delete(key);
    }
  }
  const ip = (req.ip || req.socket.remoteAddress || 'unknown').slice(0, 64);
  const key = `${ip}:${bucketSuffix}`;
  const current = authRateBuckets.get(key);
  if (!current || current.resetAt <= now) {
    authRateBuckets.set(key, { count: 1, resetAt: now + AUTH_RATE_LIMIT_WINDOW_MS });
    return { allowed: true, retryAfterSec: 0 };
  }
  current.count += 1;
  if (current.count > AUTH_RATE_LIMIT_MAX_ATTEMPTS) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((current.resetAt - now) / 1000)),
    };
  }
  return { allowed: true, retryAfterSec: 0 };
}

function authRateLimitMiddleware(req: Request, res: Response, next: NextFunction): void {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const emailSuffix = typeof body.email === 'string' ? body.email.trim().toLowerCase().slice(0, 120) : '';
  const result = checkAuthRateLimit(req, `${req.path}:${emailSuffix}`);
  if (!result.allowed) {
    res.setHeader('Retry-After', String(result.retryAfterSec));
    res.status(429).json({
      error: `Too many authentication attempts. Please wait ${result.retryAfterSec} seconds and try again.`,
    });
    return;
  }
  next();
}

async function startServer() {
  assertProductionDatabaseConfig();
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  const httpServer = http.createServer(app);
  app.use(express.json({ limit: '2mb' }));

  app.use((req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');

    const origin = req.headers.origin;
    if (origin && isAllowedOrigin(req, origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
      res.setHeader(
        'Access-Control-Allow-Headers',
        'Content-Type, Authorization, X-Requested-With'
      );
    }

    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }

    if (
      req.path.startsWith('/api/') &&
      (req.method === 'POST' ||
        req.method === 'PUT' ||
        req.method === 'PATCH' ||
        req.method === 'DELETE')
    ) {
      if (origin && !isAllowedOrigin(req, origin)) {
        res.status(403).json({ error: 'Cross-origin request blocked.' });
        return;
      }
      const secFetchSite = req.headers['sec-fetch-site'];
      const hasCustomHeader = req.headers['x-requested-with'] === 'XMLHttpRequest';
      if (secFetchSite === 'cross-site' && !origin && !hasCustomHeader) {
        res.status(403).json({ error: 'Cross-site mutation blocked.' });
        return;
      }
    }

    next();
  });

  app.get('/api/health', async (_req: Request, res: Response) => {
    const health = await checkDatabaseHealth();
    res.status(health.connected ? 200 : 503).json(health);
  });

  /* ------------------ AUTHENTICATION ------------------ */
  app.post('/api/auth/register', authRateLimitMiddleware, async (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const name = typeof body.name === 'string' ? body.name.trim() : '';
      const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
      const password = typeof body.password === 'string' ? body.password : '';
      const institution = typeof body.institution === 'string' ? body.institution.trim() : '';
      const program = typeof body.program === 'string' ? body.program.trim() : '';
      const semester = typeof body.semester === 'string' ? body.semester.trim() : '';

      if (!name || name.length > 120) {
        res.status(400).json({ error: 'Enter your full name (up to 120 characters).' });
        return;
      }
      if (!isValidEmail(email)) {
        res.status(400).json({ error: 'Enter a valid academic email address.' });
        return;
      }
      if (password.length < 6 || password.length > 128) {
        res.status(400).json({ error: 'Password must be between 6 and 128 characters.' });
        return;
      }

      const existing = await findUserByEmail(email);
      if (existing) {
        res.status(409).json({ error: 'An account with that email already exists.' });
        return;
      }

      const user = await createUserAccount({
        name,
        email,
        passwordHash: hashPassword(password),
        institution,
        program,
        semester,
      });
      const token = signAuthToken(user.id, user.email);
      const hydrated = await hydrateWorkspaceForUser(user);
      setSessionCookie(req, res, token);
      res.setHeader('Cache-Control', 'no-store');

      res.status(201).json({
        user: rowToUserProfile(user),
        workspace: hydrated.workspace,
        studyGroups: hydrated.studyGroups,
        directoryGroups: hydrated.directoryGroups,
      });
    } catch (err) {
      if (err instanceof DuplicateEmailError) {
        res.status(409).json({ error: err.message });
        return;
      }
      console.error('Register error:', err);
      const msg =
        err instanceof Error && err.message.startsWith('Supabase')
          ? err.message
          : 'Unable to create account right now.';
      res.status(500).json({ error: msg });
    }
  });

  app.post('/api/auth/login', authRateLimitMiddleware, async (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
      const password = typeof body.password === 'string' ? body.password : '';

      if (!isValidEmail(email) || !password) {
        res.status(400).json({ error: 'Enter your email and password.' });
        return;
      }

      const user = await findUserByEmail(email);
      if (!user || !verifyPassword(password, user.password_hash)) {
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }

      const token = signAuthToken(user.id, user.email);
      const hydrated = await hydrateWorkspaceForUser(user);
      setSessionCookie(req, res, token);
      res.setHeader('Cache-Control', 'no-store');

      res.json({
        user: rowToUserProfile(user),
        workspace: hydrated.workspace,
        studyGroups: hydrated.studyGroups,
        directoryGroups: hydrated.directoryGroups,
      });
    } catch (err) {
      console.error('Login error:', err);
      const msg =
        err instanceof Error && err.message.startsWith('Supabase')
          ? err.message
          : 'Unable to sign in right now.';
      res.status(500).json({ error: msg });
    }
  });

  app.post('/api/auth/demo', authRateLimitMiddleware, async (req: Request, res: Response) => {
    if (process.env.NODE_ENV === 'production') {
      res.status(404).json({ error: 'Demo sign-in is disabled in production.' });
      return;
    }
    try {
      const demoUser = await findUserById('student-demo-1');
      if (!demoUser) {
        res.status(500).json({ error: 'Demo account is unavailable.' });
        return;
      }
      const token = signAuthToken(demoUser.id, demoUser.email);
      const hydrated = await hydrateWorkspaceForUser(demoUser);
      setSessionCookie(req, res, token);
      res.setHeader('Cache-Control', 'no-store');

      res.json({
        user: rowToUserProfile(demoUser),
        workspace: hydrated.workspace,
        studyGroups: hydrated.studyGroups,
        directoryGroups: hydrated.directoryGroups,
      });
    } catch (err) {
      console.error('Demo sign-in error:', err);
      const msg = err instanceof Error && err.message.startsWith('Supabase')
        ? err.message
        : 'Unable to open demo workspace.';
      res.status(500).json({ error: msg });
    }
  });

  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ user: rowToUserProfile(req.authUser!) });
  });

  app.post('/api/auth/logout', (req: Request, res: Response) => {
    const { token } = extractSessionToken(req);
    if (token) {
      revokeAuthToken(token);
    }
    clearSessionCookie(req, res);
    res.setHeader('Cache-Control', 'no-store');
    res.json({ ok: true });
  });

  /* ------------------ WORKSPACE SYNC ------------------ */
  app.get('/api/workspace', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const hydrated = await hydrateWorkspaceForUser(req.authUser!);
      res.json(hydrated);
    } catch (err) {
      console.error('Workspace load error:', err);
      res.status(500).json({ error: 'Unable to load workspace.' });
    }
  });

  app.put('/api/workspace', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const body = req.body as { workspace?: WorkspaceState } | WorkspaceState | undefined;
      const candidate =
        body && typeof body === 'object' && 'workspace' in body && body.workspace
          ? body.workspace
          : (body as WorkspaceState | undefined);

      if (!candidate || typeof candidate !== 'object' || !Array.isArray(candidate.subjects)) {
        res.status(400).json({ error: 'Invalid workspace payload.' });
        return;
      }

      const saved = await saveUserWorkspace(req.authUser!, candidate);
      res.json({ workspace: saved });
    } catch (err) {
      console.error('Workspace save error:', err);
      res.status(500).json({ error: 'Unable to save workspace.' });
    }
  });

  app.post('/api/workspace/reset', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const workspace = await resetUserWorkspaceInDb(req.authUser!);
      res.json({ workspace });
    } catch (err) {
      console.error('Workspace reset error:', err);
      res.status(500).json({ error: 'Unable to reset workspace.' });
    }
  });

  /* ------------------ SHARED STUDY GROUPS ------------------ */
  app.get('/api/groups', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const groups = await getUserStudyGroups(req.authUser!.id);
      res.json(groups);
    } catch (err) {
      console.error('Load groups error:', err);
      res.status(500).json({ error: 'Unable to load study groups.' });
    }
  });

  app.post('/api/groups', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const name = typeof body.name === 'string' ? body.name.trim() : '';
      const description = typeof body.description === 'string' ? body.description.trim() : '';
      const goalType = body.goalType === 'weekly' ? 'weekly' : 'daily';
      const goalMinutes =
        typeof body.goalMinutes === 'number' && Number.isFinite(body.goalMinutes)
          ? body.goalMinutes
          : 120;
      const shareStatus = body.shareStatus !== false;
      const shareDuration = body.shareDuration === true;

      if (!name || name.length > 80) {
        res.status(400).json({ error: 'Group name is required (up to 80 characters).' });
        return;
      }
      if (description.length > 240) {
        res.status(400).json({ error: 'Group description must be 240 characters or fewer.' });
        return;
      }
      if (goalMinutes < 15 || goalMinutes > 5000) {
        res.status(400).json({ error: 'Goal target must be between 15 and 5000 minutes.' });
        return;
      }

      const group = await createSharedStudyGroup(
        req.authUser!,
        { name, description, goalType, goalMinutes },
        { shareStatus, shareDuration }
      );
      const allGroups = await getUserStudyGroups(req.authUser!.id);
      res.status(201).json({ group, ...allGroups });
    } catch (err) {
      console.error('Create group error:', err);
      res.status(500).json({ error: 'Unable to create study group.' });
    }
  });

  app.post('/api/groups/join', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const inviteCode = typeof body.inviteCode === 'string' ? body.inviteCode : '';
      const shareStatus = body.shareStatus !== false;
      const shareDuration = body.shareDuration === true;

      const result = await joinSharedStudyGroupByCode(req.authUser!, inviteCode, {
        shareStatus,
        shareDuration,
      });
      if (!result.ok) {
        const status =
          result.reason === 'bad_request' ? 400 : result.reason === 'conflict' ? 409 : 404;
        res.status(status).json({ ok: false, message: result.message });
        return;
      }
      const allGroups = await getUserStudyGroups(req.authUser!.id);
      res.json({ ok: true, message: result.message, group: result.group, ...allGroups });
    } catch (err) {
      console.error('Join group error:', err);
      res.status(500).json({ error: 'Unable to join study group.' });
    }
  });

  app.post(
    '/api/groups/:groupId/leave',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const rawGroupId = req.params.groupId;
        const groupId = Array.isArray(rawGroupId) ? rawGroupId[0] : rawGroupId;
        if (!groupId) {
          res.status(400).json({ error: 'Invalid group ID.' });
          return;
        }
        const left = await leaveSharedStudyGroup(req.authUser!, groupId);
        if (!left) {
          res.status(404).json({ error: 'Group membership not found.' });
          return;
        }
        const allGroups = await getUserStudyGroups(req.authUser!.id);
        res.json({ ok: true, ...allGroups });
      } catch (err) {
        console.error('Leave group error:', err);
        res.status(500).json({ error: 'Unable to leave study group.' });
      }
    }
  );

  app.patch(
    '/api/groups/:groupId/privacy',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const rawGroupId = req.params.groupId;
        const groupId = Array.isArray(rawGroupId) ? rawGroupId[0] : rawGroupId;
        if (!groupId) {
          res.status(400).json({ error: 'Invalid group ID.' });
          return;
        }
        const body = (req.body ?? {}) as Record<string, unknown>;
        const shareStatus = typeof body.shareStatus === 'boolean' ? body.shareStatus : undefined;
        const shareDuration = typeof body.shareDuration === 'boolean' ? body.shareDuration : undefined;

        const updated = await updateSharedGroupPrivacy(req.authUser!, groupId, {
          shareStatus,
          shareDuration,
        });
        if (!updated) {
          res.status(404).json({ error: 'Group membership not found.' });
          return;
        }
        const allGroups = await getUserStudyGroups(req.authUser!.id);
        res.json({ group: updated, ...allGroups });
      } catch (err) {
        console.error('Update group privacy error:', err);
        res.status(500).json({ error: 'Unable to update group privacy.' });
      }
    }
  );

  app.delete(
    '/api/groups/:groupId/members/:memberId',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const rawGroupId = req.params.groupId;
        const rawMemberId = req.params.memberId;
        const groupId = Array.isArray(rawGroupId) ? rawGroupId[0] : rawGroupId;
        const memberId = Array.isArray(rawMemberId) ? rawMemberId[0] : rawMemberId;
        if (!groupId || !memberId) {
          res.status(400).json({ error: 'Invalid group or member ID.' });
          return;
        }

        const result = await removeSharedGroupMember(req.authUser!, groupId, memberId);
        if (!result.ok) {
          const status =
            result.reason === 'bad_request'
              ? 400
              : result.reason === 'not_found'
                ? 404
                : 403;
          res.status(status).json({ error: result.error || 'Unable to remove member.' });
          return;
        }
        const allGroups = await getUserStudyGroups(req.authUser!.id);
        res.json({ ok: true, group: result.group, ...allGroups });
      } catch (err) {
        console.error('Remove member error:', err);
        res.status(500).json({ error: 'Unable to remove member.' });
      }
    }
  );

  app.post('/api/groups/activity', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const summary = typeof body.summary === 'string' ? body.summary.trim() : '';
      const groupId = typeof body.groupId === 'string' && body.groupId.trim() ? body.groupId.trim() : undefined;
      if (!summary) {
        res.status(400).json({ error: 'Activity summary is required.' });
        return;
      }
      if (summary.length > 240) {
        res.status(400).json({ error: 'Activity summary must be 240 characters or fewer.' });
        return;
      }
      const posted = await postSharedGroupActivity(req.authUser!, summary, groupId);
      if (!posted) {
        res.status(404).json({ error: 'Study group membership not found.' });
        return;
      }
      const allGroups = await getUserStudyGroups(req.authUser!.id);
      res.json({ ok: true, ...allGroups });
    } catch (err) {
      console.error('Post group activity error:', err);
      res.status(500).json({ error: 'Unable to record activity.' });
    }
  });

  app.post('/api/resources/search', async (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as SearchRequestPayload;
      const result = await searchInternetResources(body);
      res.json(result);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Failed to search the web. Please try again.';
      console.error('Resource search error:', err);
      res.status(502).json({ error: message });
    }
  });

  app.get('/api/resources/search', async (req: Request, res: Response) => {
    try {
      const payload: SearchRequestPayload = {
        query: typeof req.query.q === 'string' ? req.query.q : '',
        category: typeof req.query.category === 'string' ? req.query.category : 'all',
        level: typeof req.query.level === 'string' ? req.query.level : 'all',
        language: typeof req.query.language === 'string' ? req.query.language : 'all',
        sortBy:
          req.query.sortBy === 'reviews' || req.query.sortBy === 'relevance'
            ? req.query.sortBy
            : 'popularity',
      };
      const result = await searchInternetResources(payload);
      res.json(result);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Failed to search the web. Please try again.';
      console.error('Resource search error:', err);
      res.status(502).json({ error: message });
    }
  });

  // Return structured JSON 404 for unknown API paths instead of falling through to SPA HTML
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  // Centralized error handler for malformed JSON bodies, payload limits, and unexpected errors
  app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
    if (res.headersSent) {
      next(err);
      return;
    }
    const statusErr = err as { status?: number; statusCode?: number; type?: string; message?: string };
    if (statusErr?.type === 'entity.parse.failed' || (err instanceof SyntaxError && 'body' in err)) {
      res.status(400).json({ error: 'Malformed JSON request body.' });
      return;
    }
    if (statusErr?.type === 'entity.too.large' || statusErr?.status === 413) {
      res.status(413).json({ error: 'Request payload exceeds the 2MB limit.' });
      return;
    }
    if (req.path.startsWith('/api/')) {
      console.error('Unhandled API error:', err);
      res.status(500).json({ error: 'Internal server error.' });
      return;
    }
    next(err);
  });

  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      const indexHtml = path.join(distPath, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Production build not found. Run npm run build first.');
      }
    });
  } else {
    const enableHmr = process.env.ENABLE_HMR === 'true';
    const vitePromise = (async () => {
      const { createServer: createViteServer } = await import('vite');
      return createViteServer({
        plugins: enableHmr
          ? []
          : [
              {
                name: 'disable-preview-hmr-ws',
                apply: 'serve',
                transform(code, id) {
                  if (id.includes('/vite/dist/client/client.mjs')) {
                    return code
                      .replace(
                        'transport.connect(createHMRHandler(handleMessage));',
                        '/* HMR WebSocket disabled in non-HMR preview environment */'
                      )
                      .replace(
                        'else throw new SendBeforeConnectError("send was called before connect");',
                        'else return;'
                      )
                      .replace(
                        'else throw new SendBeforeConnectError("invoke was called before connect");',
                        'else return;'
                      );
                  }
                  return null;
                },
              },
            ],
        server: {
          middlewareMode: true,
          hmr: enableHmr ? { server: httpServer } : false,
          ws: enableHmr ? undefined : false,
        },
        appType: 'spa',
      });
    })();

    vitePromise.catch((err) => {
      console.error('Failed to initialize Vite middleware:', err);
    });

    app.use(async (req: Request, res: Response, next: NextFunction) => {
      try {
        const vite = await vitePromise;
        vite.middlewares(req, res, next);
      } catch (err) {
        next(err);
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`MARGIN server running at http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
