import crypto from 'node:crypto';
import fs from 'node:fs';
import type {IncomingMessage, ServerResponse} from 'node:http';
import path from 'node:path';
import dotenv from 'dotenv';
import express from 'express';
import type {NextFunction, Request, Response} from 'express';
import QRCode from 'qrcode';

dotenv.config();

const IS_SERVERLESS = Boolean(
  process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.SERVERLESS
);
const ROOT_DIR = process.cwd();
const DATA_DIR = IS_SERVERLESS
  ? path.resolve('/tmp', '.data')
  : path.resolve(ROOT_DIR, '.data');
const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');
const OWNER_AUTH_FILE = path.resolve(DATA_DIR, 'owner-auth.json');
const INQUIRIES_FILE = path.resolve(DATA_DIR, 'inquiries.json');
const FLEET_OVERRIDES_FILE = path.resolve(DATA_DIR, 'fleet-overrides.json');
const NOTIFICATIONS_FILE = path.resolve(DATA_DIR, 'owner-notifications.json');
const FLEET_SEED_FILE = path.resolve(ROOT_DIR, 'src', 'data', 'fleet-overrides.seed.json');

function resolveSessionSecret(): string {
  const explicit = process.env.SESSION_SECRET?.trim();
  if (explicit) return explicit;
  if (IS_SERVERLESS && process.env.ADMIN_PHONE?.trim() && process.env.ADMIN_PASSWORD?.trim()) {
    return crypto
      .createHmac('sha256', 'danaf-vercel-session-v1')
      .update(
        `${process.env.ADMIN_PHONE.trim()}:${process.env.ADMIN_PASSWORD.trim()}:${process.env.VERCEL_PROJECT_ID || ''}`
      )
      .digest('hex');
  }
  return crypto.randomBytes(32).toString('hex');
}

const SESSION_SECRET = resolveSessionSecret();
const TOKEN_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours

interface StoredOwnerAuth {
  phoneNormalized: string;
  phoneDisplay: string;
  salt: string;
  passwordHash: string;
  claimedAt: string;
  tokenVersion?: number;
}

export interface StoredInquiry {
  id: string;
  name: string;
  company: string;
  phone: string;
  email: string;
  model: string;
  requestType: 'inspection' | 'purchase';
  preferredDate: string;
  message: string;
  status: 'new' | 'confirmed' | 'rejected' | 'contacted' | 'booked' | 'closed';
  createdAt: string;
}

export interface FleetOverride {
  id: string;
  nameAr?: string;
  nameEn?: string;
  category?: 'rear' | 'side' | 'lowbed' | 'curtain' | 'tractor';
  year?: number;
  price?: number;
  power?: number;
  payload?: number;
  mileage?: number;
  stock?: number;
  status?: 'available' | 'reserved' | 'sold';
  image?: string;
  isCustom?: boolean;
  deleted?: boolean;
  updatedAt: string;
}

interface TokenPayload {
  role: 'owner';
  phone: string;
  jti: string;
  ver: number;
  exp: number;
}

interface AuthedRequest extends Request {
  owner?: TokenPayload;
}

interface StoredNotificationSettings {
  ntfyTopic?: string;
  telegramBotToken?: string;
  telegramChatId?: string;
  updatedAt: string;
}

const checkNotificationTestRateLimit = createRateLimiter(6, 5 * 60 * 1000);

function normalizeNtfyTopic(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  let s = raw.trim();
  s = s.replace(/^https?:\/\/(www\.)?ntfy\.sh\/+/i, '');
  s = s.replace(/^ntfy\.sh\/+/i, '');
  s = s.replace(/^\/+|\/+$/g, '');
  s = s.trim();
  return s;
}

function isValidNtfyTopic(topic: unknown): topic is string {
  const cleaned = normalizeNtfyTopic(topic);
  return /^[A-Za-z0-9._-]{3,64}$/.test(cleaned);
}

function isValidTelegramToken(token: unknown): token is string {
  return typeof token === 'string' && /^\d{6,15}:[A-Za-z0-9_-]{20,64}$/.test(token.trim());
}

function isValidTelegramChatId(chatId: unknown): chatId is string {
  return typeof chatId === 'string' && /^-?\d{5,20}$/.test(chatId.trim());
}

function maskSecretValue(value: string): string {
  const trimmed = value.trim();
  if (trimmed.length <= 8) return '••••••••';
  return `${trimmed.slice(0, 4)}••••••••${trimmed.slice(-4)}`;
}

const DEFAULT_NTFY_TOPIC = 'eldanaf-alerts-123456';

function getEffectiveNotificationSettings(): {
  ntfyTopic: string | null;
  telegramBotToken: string | null;
  telegramChatId: string | null;
  source: 'env' | 'saved' | 'default' | 'none';
} {
  const envNtfy = process.env.NTFY_TOPIC?.trim() || '';
  const envTgToken = process.env.TELEGRAM_BOT_TOKEN?.trim() || '';
  const envTgChat = process.env.TELEGRAM_CHAT_ID?.trim() || '';

  const validEnvNtfy = isValidNtfyTopic(envNtfy) ? normalizeNtfyTopic(envNtfy) : null;
  const validEnvTg =
    isValidTelegramToken(envTgToken) && isValidTelegramChatId(envTgChat)
      ? {token: envTgToken, chatId: envTgChat}
      : null;

  const saved = readJsonSafe<StoredNotificationSettings | null>(NOTIFICATIONS_FILE, null);
  const validSavedNtfy = isValidNtfyTopic(saved?.ntfyTopic)
    ? normalizeNtfyTopic(saved!.ntfyTopic)
    : null;
  const validSavedTg =
    isValidTelegramToken(saved?.telegramBotToken) && isValidTelegramChatId(saved?.telegramChatId)
      ? {token: saved!.telegramBotToken!.trim(), chatId: saved!.telegramChatId!.trim()}
      : null;

  if (validEnvNtfy || validEnvTg) {
    return {
      ntfyTopic: validEnvNtfy ?? validSavedNtfy ?? DEFAULT_NTFY_TOPIC,
      telegramBotToken: validEnvTg?.token ?? validSavedTg?.token ?? null,
      telegramChatId: validEnvTg?.chatId ?? validSavedTg?.chatId ?? null,
      source: 'env',
    };
  }

  if (validSavedNtfy || validSavedTg) {
    return {
      ntfyTopic: validSavedNtfy ?? DEFAULT_NTFY_TOPIC,
      telegramBotToken: validSavedTg?.token ?? null,
      telegramChatId: validSavedTg?.chatId ?? null,
      source: 'saved',
    };
  }

  return {
    ntfyTopic: DEFAULT_NTFY_TOPIC,
    telegramBotToken: null,
    telegramChatId: null,
    source: 'default',
  };
}

function toWhatsappDigits(phone: string): string {
  const normalized = normalizePhone(phone);
  if (normalized.startsWith('01') && normalized.length === 11) {
    return `20${normalized.slice(1)}`;
  }
  return normalized.replace(/[^\d]/g, '');
}

async function dispatchOwnerNotifications(
  entry: StoredInquiry,
  override?: {
    ntfyTopic?: string | null;
    telegramBotToken?: string | null;
    telegramChatId?: string | null;
  }
): Promise<{
  ntfy?: 'sent' | 'failed';
  ntfyStatus?: number;
  ntfyError?: string;
  telegram?: 'sent' | 'failed';
}> {
  const effective = getEffectiveNotificationSettings();
  const settings = {
    ntfyTopic: override?.ntfyTopic ?? effective.ntfyTopic,
    telegramBotToken: override?.telegramBotToken ?? effective.telegramBotToken,
    telegramChatId: override?.telegramChatId ?? effective.telegramChatId,
  };
  if (!settings.ntfyTopic && !(settings.telegramBotToken && settings.telegramChatId)) {
    return {};
  }

  const typeLabel = entry.requestType === 'purchase' ? 'حجز شراء' : 'طلب معاينة وعرض سعر';
  const waDigits = toWhatsappDigits(entry.phone);
  const waUrl = waDigits ? `https://wa.me/${waDigits}` : '';

  const textLines = [
    `العميل: ${entry.name}${entry.company ? ` (${entry.company})` : ''}`,
    `الهاتف: ${entry.phone}`,
    ...(entry.email ? [`البريد الإلكتروني: ${entry.email}`] : []),
    `الوحدة: ${entry.model}`,
    `النوع: ${typeLabel}`,
    `التاريخ المفضل: ${entry.preferredDate}`,
    `التفاصيل: ${entry.message}`,
  ];
  const bodyText = textLines.join('\n');

  const results: {
    ntfy?: 'sent' | 'failed';
    ntfyStatus?: number;
    ntfyError?: string;
    telegram?: 'sent' | 'failed';
  } = {};
  const tasks: Promise<void>[] = [];

  if (settings.ntfyTopic) {
    const topic = settings.ntfyTopic;
    const title = `طلب جديد — ${entry.name}`;
    tasks.push(
      (async () => {
        try {
          const res = await fetch('https://ntfy.sh', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            signal: AbortSignal.timeout(8000),
            body: JSON.stringify({
              topic,
              title,
              message: bodyText,
              priority: 4,
              tags: ['bell', 'truck'],
              ...(waUrl
                ? {
                    actions: [
                      {
                        action: 'view',
                        label: 'واتساب العميل',
                        url: waUrl,
                      },
                    ],
                  }
                : {}),
            }),
          });
          if (res.ok) {
            results.ntfy = 'sent';
          } else {
            results.ntfy = 'failed';
            results.ntfyStatus = res.status;
            results.ntfyError = `ntfy HTTP ${res.status}`;
          }
        } catch (err) {
          results.ntfy = 'failed';
          results.ntfyError = err instanceof Error ? err.message : 'network_error';
        }
      })()
    );
  }

  if (settings.telegramBotToken && settings.telegramChatId) {
    const botToken = settings.telegramBotToken;
    const chatId = settings.telegramChatId;
    tasks.push(
      (async () => {
        try {
          const escapeHtml = (value: string) =>
            value
              .replace(/&/g, '&amp;')
              .replace(/</g, '&lt;')
              .replace(/>/g, '&gt;');
          const tgText = [
            `🚚 <b>طلب عرض سعر جديد — الدنف جروب</b>`,
            ``,
            `<b>العميل:</b> ${escapeHtml(entry.name)}`,
            `<b>الشركة:</b> ${escapeHtml(entry.company)}`,
            `<b>الموبايل:</b> ${escapeHtml(entry.phone)}`,
            ...(entry.email ? [`<b>البريد الإلكتروني:</b> ${escapeHtml(entry.email)}`] : []),
            `<b>الوحدة:</b> ${escapeHtml(entry.model)}`,
            `<b>النوع:</b> ${escapeHtml(typeLabel)}`,
            `<b>الموعد المفضل:</b> ${escapeHtml(entry.preferredDate)}`,
            `<b>التفاصيل:</b> ${escapeHtml(entry.message)}`,
            ...(waUrl ? [``, `💬 <a href="${waUrl}">محادثة واتساب مباشرة</a>`] : []),
          ].join('\n');

          const res = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            signal: AbortSignal.timeout(4000),
            body: JSON.stringify({
              chat_id: chatId,
              text: tgText,
              parse_mode: 'HTML',
              disable_web_page_preview: true,
            }),
          });
          results.telegram = res.ok ? 'sent' : 'failed';
        } catch {
          results.telegram = 'failed';
        }
      })()
    );
  }

  await Promise.allSettled(tasks);
  return results;
}

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, {recursive: true});
  }
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, {recursive: true});
  }
}

function isPrivateOrLoopbackHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    host === 'localhost' ||
    host === '0.0.0.0' ||
    host === '::1' ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    return true;
  }
  if (/^127\./.test(host) || /^10\./.test(host) || /^169\.254\./.test(host)) {
    return true;
  }
  if (/^192\.168\./.test(host)) return true;
  const match172 = /^172\.(\d+)\./.exec(host);
  if (match172) {
    const secondOctet = Number(match172[1]);
    if (secondOctet >= 16 && secondOctet <= 31) return true;
  }
  return false;
}

function isValidImageUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 1000) return false;
  if (/^\/uploads\/[a-f0-9]{16,40}\.(jpg|png|webp)$/.test(trimmed)) return true;
  if (/^\/src\/assets\/images\/[a-zA-Z0-9_.-]+\.(jpg|png|webp)$/.test(trimmed)) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' && !isPrivateOrLoopbackHost(parsed.hostname);
  } catch {
    return false;
  }
}

function detectImageType(buf: Buffer): {ext: 'jpg' | 'png' | 'webp'; mime: string} | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return {ext: 'jpg', mime: 'image/jpeg'};
  }
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return {ext: 'png', mime: 'image/png'};
  }
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return {ext: 'webp', mime: 'image/webp'};
  }
  return null;
}

function readJsonSafe<T>(filePath: string, fallback: T): T {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    const raw = fs.readFileSync(filePath, 'utf8');
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJsonAtomic(filePath: string, data: unknown): void {
  ensureDataDir();
  const tmpPath = `${filePath}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), {encoding: 'utf8', mode: 0o600});
  fs.renameSync(tmpPath, filePath);
}

function readFleetOverrides(): FleetOverride[] {
  if (fs.existsSync(FLEET_OVERRIDES_FILE)) {
    return readJsonSafe<FleetOverride[]>(FLEET_OVERRIDES_FILE, []);
  }
  return readJsonSafe<FleetOverride[]>(FLEET_SEED_FILE, []);
}

function saveFleetOverrides(overrides: FleetOverride[]): void {
  writeJsonAtomic(FLEET_OVERRIDES_FILE, overrides);
  if (!IS_SERVERLESS && fs.existsSync(path.dirname(FLEET_SEED_FILE))) {
    try {
      const tmpPath = `${FLEET_SEED_FILE}.${crypto.randomBytes(6).toString('hex')}.tmp`;
      fs.writeFileSync(tmpPath, JSON.stringify(overrides, null, 2) + '\n', {encoding: 'utf8'});
      fs.renameSync(tmpPath, FLEET_SEED_FILE);
    } catch {
      // Read-only production container; runtime .data file remains authoritative
    }
  }
}

function cleanupUnusedUploadImage(imagePath: string | undefined, remainingOverrides: FleetOverride[]): void {
  if (!imagePath || !/^\/uploads\/[a-f0-9]{16,40}\.(jpg|png|webp)$/.test(imagePath)) return;
  const stillUsed = remainingOverrides.some((o) => !o.deleted && o.image === imagePath);
  if (stillUsed) return;
  const filename = path.basename(imagePath);
  const resolved = path.resolve(UPLOADS_DIR, filename);
  if (resolved.startsWith(UPLOADS_DIR + path.sep) && fs.existsSync(resolved)) {
    try {
      fs.unlinkSync(resolved);
    } catch {
      // ignore cleanup error
    }
  }
}

function sanitizeText(raw: unknown, maxLen: number, preserveNewlines = false): string {
  if (typeof raw !== 'string') return '';
  const pattern = preserveNewlines ? /[\u0000-\u0009\u000B-\u001F\u007F]/g : /[\u0000-\u001F\u007F]/g;
  return raw.replace(pattern, ' ').trim().slice(0, maxLen);
}

function normalizePhone(raw: string): string {
  const digits = raw.slice(0, 40).replace(/[^\d+]/g, '').replace(/^\+/, '');
  if (!digits) return '';
  if (digits.startsWith('0020') && digits.length >= 13) {
    return `0${digits.slice(4)}`;
  }
  if (digits.startsWith('20') && digits.length >= 12 && digits[2] === '1') {
    return `0${digits.slice(2)}`;
  }
  return digits;
}

function sha256Buffer(value: string): Buffer {
  return crypto.createHash('sha256').update(value, 'utf8').digest();
}

function safeEqualText(a: string, b: string): boolean {
  return crypto.timingSafeEqual(sha256Buffer(a), sha256Buffer(b));
}

function hashPasswordScrypt(password: string, saltHex: string): string {
  return crypto.scryptSync(password, saltHex, 64).toString('hex');
}

function verifyPasswordScrypt(password: string, saltHex: string, expectedHashHex: string): boolean {
  const computed = crypto.scryptSync(password, saltHex, 64);
  const expected = Buffer.from(expectedHashHex, 'hex');
  if (computed.length !== expected.length) return false;
  return crypto.timingSafeEqual(computed, expected);
}

function getEnvCredentials(): {phone: string; phoneDisplay: string; password: string} | null {
  const envPhone = process.env.ADMIN_PHONE?.trim() || '';
  const envPass = process.env.ADMIN_PASSWORD?.trim() || '';
  if (envPhone && envPass) {
    return {
      phone: normalizePhone(envPhone),
      phoneDisplay: envPhone,
      password: envPass,
    };
  }
  return null;
}

function getAuthConfiguration(): {configured: boolean; source: 'env' | 'claimed' | 'none'} {
  if (getEnvCredentials()) {
    return {configured: true, source: 'env'};
  }
  const claimed = readJsonSafe<StoredOwnerAuth | null>(OWNER_AUTH_FILE, null);
  if (claimed && claimed.phoneNormalized && claimed.passwordHash && claimed.salt) {
    return {configured: true, source: 'claimed'};
  }
  return {configured: false, source: 'none'};
}

const revokedTokens = new Map<string, number>();

function getCurrentTokenVersion(): number {
  const claimed = readJsonSafe<StoredOwnerAuth | null>(OWNER_AUTH_FILE, null);
  return typeof claimed?.tokenVersion === 'number' ? claimed.tokenVersion : 1;
}

function revokeTokenJti(jti: string, exp: number): void {
  const now = Date.now();
  if (revokedTokens.size > 1000) {
    for (const [key, expiresAt] of revokedTokens.entries()) {
      if (expiresAt <= now) revokedTokens.delete(key);
    }
  }
  revokedTokens.set(jti, exp);
}

function issueOwnerToken(phone: string): string {
  const payload: TokenPayload = {
    role: 'owner',
    phone,
    jti: crypto.randomBytes(12).toString('hex'),
    ver: getCurrentTokenVersion(),
    exp: Date.now() + TOKEN_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyToken(token: string): TokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    const decoded = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as TokenPayload;
    if (
      !decoded ||
      typeof decoded !== 'object' ||
      decoded.role !== 'owner' ||
      typeof decoded.phone !== 'string' ||
      !decoded.phone ||
      typeof decoded.jti !== 'string' ||
      !decoded.jti ||
      typeof decoded.ver !== 'number' ||
      decoded.ver !== getCurrentTokenVersion() ||
      typeof decoded.exp !== 'number' ||
      !Number.isFinite(decoded.exp) ||
      decoded.exp <= Date.now()
    ) {
      return null;
    }
    const revokedExp = revokedTokens.get(decoded.jti);
    if (revokedExp && revokedExp > Date.now()) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  return header.slice(7).trim() || null;
}

function requireOwner(req: AuthedRequest, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({error: 'غير مصرح — يرجى تسجيل دخول المالك أولاً.'});
    return;
  }
  const payload = verifyToken(token);
  if (!payload) {
    res.status(401).json({error: 'انتهت جلسة الدخول — يرجى تسجيل الدخول مرة أخرى.'});
    return;
  }
  req.owner = payload;
  next();
}

function createRateLimiter(maxRequests: number, windowMs: number) {
  const store = new Map<string, {count: number; resetAt: number}>();
  return function allow(ip: string): boolean {
    const now = Date.now();
    if (store.size > 5000) {
      for (const [key, entry] of store.entries()) {
        if (entry.resetAt < now) store.delete(key);
      }
    }
    const record = store.get(ip);
    if (!record || record.resetAt < now) {
      store.set(ip, {count: 1, resetAt: now + windowMs});
      return true;
    }
    if (record.count >= maxRequests) {
      return false;
    }
    record.count += 1;
    return true;
  };
}

const checkAuthRateLimit = createRateLimiter(12, 10 * 60 * 1000);
const checkInquiryRateLimit = createRateLimiter(8, 15 * 60 * 1000);
const checkMapsRateLimit = createRateLimiter(45, 60 * 1000);

const CSP_HEADER_VALUE = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://apis.google.com https://accounts.google.com https://www.gstatic.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  "img-src 'self' data: blob: https:",
  "connect-src 'self' https://firestore.googleapis.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://www.googleapis.com https://firebase.googleapis.com https://places.googleapis.com https://*.firebaseio.com https://*.googleapis.com",
  "frame-src 'self' https://data-simplicity-kvg3r.firebaseapp.com https://accounts.google.com",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ');

function logSecurityEvent(event: string, req: Request, detail?: string): void {
  const ip = req.ip || 'unknown';
  console.warn(
    JSON.stringify({
      ts: new Date().toISOString(),
      securityEvent: event,
      method: req.method,
      path: req.path,
      ip,
      ...(detail ? {detail} : {}),
    })
  );
}

export function createApiApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.set('etag', false);

  app.use((req: Request, res: Response, next: NextFunction) => {
    const forwardedProto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim().toLowerCase();
    const isHttps = req.secure || forwardedProto === 'https';

    if (
      process.env.NODE_ENV === 'production' &&
      forwardedProto === 'http' &&
      !isPrivateOrLoopbackHost(req.hostname || '')
    ) {
      const safeHost = String(req.headers.host || '').replace(/[^\w.:-]/g, '');
      if (safeHost) {
        res.redirect(301, `https://${safeHost}${req.originalUrl}`);
        return;
      }
    }

    if (isHttps) {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader('Content-Security-Policy', CSP_HEADER_VALUE);
    next();
  });

  // Upload endpoint accepts up to 4MB base64 payload; all other JSON routes strictly cap at 100KB
  app.use('/api/upload-image', express.json({limit: '4mb'}));
  app.use(express.json({limit: '100kb'}));

  app.use('/api', (req: Request, res: Response, next: NextFunction) => {
    if (req.path !== '/qr.png' && req.path !== '/showroom-photo') {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
    }
    next();
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    const config = getAuthConfiguration();
    res.json({
      ok: true,
      runtime: IS_SERVERLESS ? 'serverless' : 'standalone',
      configured: config.configured,
    });
  });

  app.get('/api/qr.png', async (req: Request, res: Response) => {
    const raw = typeof req.query.url === 'string' ? req.query.url.trim().slice(0, 500) : '';
    let target = 'https://eldanaf-group.vercel.app';
    if (raw) {
      try {
        const parsed = new URL(raw);
        if (parsed.protocol === 'https:' && !isPrivateOrLoopbackHost(parsed.hostname)) {
          target = parsed.toString();
        }
      } catch {
        // Fallback to default URL
      }
    }

    try {
      const pngBuffer = await QRCode.toBuffer(target, {
        type: 'png',
        width: 800,
        margin: 2,
        errorCorrectionLevel: 'M',
        color: {dark: '#14100a', light: '#ffffff'},
      });
      res.setHeader('Content-Type', 'image/png');
      res.setHeader('Content-Disposition', 'inline; filename="eldanafgroup-qr.png"');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.send(pngBuffer);
    } catch {
      res.status(500).json({error: 'تعذر إنشاء صورة QR.'});
    }
  });

  app.get('/api/auth/status', (req: Request, res: Response) => {
    const config = getAuthConfiguration();
    const token = extractBearerToken(req);
    const payload = token ? verifyToken(token) : null;
    res.json({
      configured: config.configured,
      source: payload ? config.source : 'none',
      authenticated: Boolean(payload),
      ownerPhone: payload?.phone ?? null,
    });
  });

  // One-time bootstrap claim when no env secrets or saved owner credentials exist
  app.post('/api/auth/claim', (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    if (!checkAuthRateLimit(clientIp)) {
      res.setHeader('Retry-After', '600');
      res.status(429).json({error: 'تم تجاوز عدد المحاولات المسموح به. انتظر قليلاً.'});
      return;
    }

    const currentConfig = getAuthConfiguration();
    if (currentConfig.configured) {
      res.status(409).json({error: 'تم إعداد حساب المالك مسبقاً. استخدم تسجيل الدخول.'});
      return;
    }

    const rawPhone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const normalized = normalizePhone(rawPhone);

    if (rawPhone.length > 32 || normalized.length < 8 || normalized.length > 16) {
      res.status(400).json({error: 'يرجى إدخال رقم موبايل صحيح (8 إلى 15 رقماً).'});
      return;
    }
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({error: 'كلمة المرور يجب أن تكون 8 أحرف على الأقل.'});
      return;
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const passwordHash = hashPasswordScrypt(password, salt);
    const record: StoredOwnerAuth = {
      phoneNormalized: normalized,
      phoneDisplay: rawPhone,
      salt,
      passwordHash,
      claimedAt: new Date().toISOString(),
      tokenVersion: 1,
    };

    writeJsonAtomic(OWNER_AUTH_FILE, record);
    logSecurityEvent('owner_account_claimed', req);

    const token = issueOwnerToken(rawPhone);

    res.status(201).json({
      token,
      ownerPhone: rawPhone,
      source: 'claimed',
    });
  });

  app.post('/api/auth/login', async (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    if (!checkAuthRateLimit(clientIp)) {
      logSecurityEvent('auth_rate_limited', req);
      res.setHeader('Retry-After', '600');
      res.status(429).json({error: 'تم تجاوز عدد محاولات الدخول. حاول بعد عدة دقائق.'});
      return;
    }

    const rawPhone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (rawPhone.length > 32 || password.length > 128) {
      res.status(400).json({error: 'بيانات الدخول غير صالحة.'});
      return;
    }
    const normalized = normalizePhone(rawPhone);

    if (!normalized || !password) {
      res.status(400).json({error: 'يرجى إدخال رقم الموبايل وكلمة المرور.'});
      return;
    }

    let verifiedOwner: {phoneNormalized: string; phoneDisplay: string; source: 'env' | 'claimed'} | null = null;

    const envCreds = getEnvCredentials();
    if (envCreds) {
      const phoneOk = safeEqualText(normalized, envCreds.phone);
      const passOk = safeEqualText(password, envCreds.password);
      if (!phoneOk || !passOk) {
        logSecurityEvent('auth_login_failed', req, 'env');
        res.status(401).json({error: 'رقم الموبايل أو كلمة المرور غير صحيحة.'});
        return;
      }
      verifiedOwner = {
        phoneNormalized: envCreds.phone,
        phoneDisplay: envCreds.phoneDisplay,
        source: 'env',
      };
    } else {
      const claimed = readJsonSafe<StoredOwnerAuth | null>(OWNER_AUTH_FILE, null);
      if (!claimed) {
        res.status(404).json({error: 'لم يتم تعيين حساب المالك بعد.'});
        return;
      }

      const phoneOk = safeEqualText(normalized, claimed.phoneNormalized);
      const passOk = verifyPasswordScrypt(password, claimed.salt, claimed.passwordHash);
      if (!phoneOk || !passOk) {
        logSecurityEvent('auth_login_failed', req, 'claimed');
        res.status(401).json({error: 'رقم الموبايل أو كلمة المرور غير صحيحة.'});
        return;
      }
      verifiedOwner = {
        phoneNormalized: claimed.phoneNormalized,
        phoneDisplay: claimed.phoneDisplay,
        source: 'claimed',
      };
    }

    const token = issueOwnerToken(verifiedOwner.phoneDisplay);
    res.json({token, ownerPhone: verifiedOwner.phoneDisplay, source: verifiedOwner.source});
  });

  app.post('/api/auth/logout', requireOwner, (req: AuthedRequest, res: Response) => {
    if (req.owner?.jti && req.owner?.exp) {
      revokeTokenJti(req.owner.jti, req.owner.exp);
    }
    res.json({ok: true});
  });

  app.post('/api/auth/change-credentials', requireOwner, (req: AuthedRequest, res: Response) => {
    const clientIp = req.ip || 'unknown';
    if (!checkAuthRateLimit(clientIp)) {
      res.setHeader('Retry-After', '600');
      res.status(429).json({error: 'تم تجاوز عدد المحاولات المسموح به. انتظر قليلاً.'});
      return;
    }

    if (getEnvCredentials()) {
      res.status(400).json({
        error: 'بيانات الدخول مُدارة عبر إعدادات البيئة (Secrets) ولا يمكن تعديلها من هنا.',
      });
      return;
    }

    const claimed = readJsonSafe<StoredOwnerAuth | null>(OWNER_AUTH_FILE, null);
    if (!claimed) {
      res.status(404).json({error: 'لا يوجد حساب محفوظ لتعديله.'});
      return;
    }

    const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const newPhone = typeof req.body?.newPhone === 'string' ? req.body.newPhone.trim() : claimed.phoneDisplay;
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

    if (
      !currentPassword ||
      currentPassword.length > 128 ||
      newPhone.length > 32 ||
      !verifyPasswordScrypt(currentPassword, claimed.salt, claimed.passwordHash)
    ) {
      res.status(401).json({error: 'كلمة المرور الحالية غير صحيحة.'});
      return;
    }

    const normalized = normalizePhone(newPhone);
    if (normalized.length < 8 || normalized.length > 16) {
      res.status(400).json({error: 'يرجى إدخال رقم موبايل صحيح.'});
      return;
    }
    if (newPassword && (newPassword.length < 8 || newPassword.length > 128)) {
      res.status(400).json({error: 'كلمة المرور الجديدة يجب أن تكون 8 أحرف على الأقل.'});
      return;
    }

    const salt = newPassword ? crypto.randomBytes(16).toString('hex') : claimed.salt;
    const passwordHash = newPassword ? hashPasswordScrypt(newPassword, salt) : claimed.passwordHash;

    const nextVersion = (typeof claimed.tokenVersion === 'number' ? claimed.tokenVersion : 1) + 1;
    const updated: StoredOwnerAuth = {
      phoneNormalized: normalized,
      phoneDisplay: newPhone,
      salt,
      passwordHash,
      claimedAt: claimed.claimedAt,
      tokenVersion: nextVersion,
    };

    writeJsonAtomic(OWNER_AUTH_FILE, updated);
    logSecurityEvent('owner_credentials_updated', req);
    const token = issueOwnerToken(newPhone);

    res.json({ok: true, ownerPhone: newPhone, token});
  });

  // Public: submit customer quote / inspection inquiry
  app.post('/api/inquiries', async (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    if (!checkInquiryRateLimit(clientIp)) {
      res.setHeader('Retry-After', '900');
      res.status(429).json({error: 'تم إرسال عدد كبير من الطلبات. يرجى الانتظار بضع دقائق.'});
      return;
    }

    const name = sanitizeText(req.body?.name, 120);
    const company = sanitizeText(req.body?.company, 120);
    const phone = sanitizeText(req.body?.phone, 32);
    const email = sanitizeText(req.body?.email, 120);
    const model = sanitizeText(req.body?.model, 160);
    const requestType = req.body?.requestType === 'purchase' ? 'purchase' : 'inspection';
    const preferredDate = sanitizeText(req.body?.preferredDate, 40);
    const message = sanitizeText(req.body?.message, 500, true);

    if (name.length < 2 || name.length > 120) {
      res.status(400).json({error: 'يرجى إدخال الاسم بالكامل.'});
      return;
    }
    const normalizedPhone = normalizePhone(phone);
    if (normalizedPhone.length < 6 || normalizedPhone.length > 20) {
      res.status(400).json({error: 'يرجى إدخال رقم موبايل صحيح.'});
      return;
    }

    const list = readJsonSafe<StoredInquiry[]>(INQUIRIES_FILE, []);
    const entry: StoredInquiry = {
      id: `inq_${crypto.randomBytes(5).toString('hex')}`,
      name,
      company: company || 'غير محدد',
      phone,
      email: email || 'غير محدد',
      model: model || 'استفسار عام',
      requestType,
      preferredDate: /^\d{4}-\d{2}-\d{2}$/.test(preferredDate)
        ? preferredDate
        : new Date().toISOString().slice(0, 10),
      message: message || 'طلب تواصل عبر الموقع',
      status: 'new',
      createdAt: new Date().toISOString(),
    };

    list.unshift(entry);
    try {
      writeJsonAtomic(INQUIRIES_FILE, list.slice(0, 500));
    } catch {
      // Serverless /tmp write failure must never block push notifications
    }
    const notifyResults = await dispatchOwnerNotifications(entry);
    res.status(201).json({
      ok: true,
      id: entry.id,
      notifications: {
        ntfy: notifyResults.ntfy,
        ntfyStatus: notifyResults.ntfyStatus,
        telegram: notifyResults.telegram,
      },
    });
  });

  // Protected: owner mobile push notification settings & testing
  app.get('/api/notifications/settings', requireOwner, (_req: AuthedRequest, res: Response) => {
    const effective = getEffectiveNotificationSettings();
    res.json({
      configured: effective.source !== 'none',
      source: effective.source,
      ephemeral: IS_SERVERLESS,
      ntfyConfigured: Boolean(effective.ntfyTopic),
      ntfyMasked: effective.ntfyTopic ? maskSecretValue(effective.ntfyTopic) : null,
      telegramConfigured: Boolean(effective.telegramBotToken && effective.telegramChatId),
      telegramChatIdMasked: effective.telegramChatId ? maskSecretValue(effective.telegramChatId) : null,
    });
  });

  app.post('/api/notifications/settings', requireOwner, (req: AuthedRequest, res: Response) => {
    const effective = getEffectiveNotificationSettings();
    if (effective.source === 'env') {
      res.status(400).json({
        error: 'تم ضبط الإشعارات عبر متغيرات البيئة (Environment Variables). عدّلها من إعدادات الاستضافة.',
      });
      return;
    }

    const rawNtfy = normalizeNtfyTopic(req.body?.ntfyTopic);
    const rawTgToken = typeof req.body?.telegramBotToken === 'string' ? req.body.telegramBotToken.trim() : '';
    const rawTgChatId = typeof req.body?.telegramChatId === 'string' ? req.body.telegramChatId.trim() : '';

    if (rawNtfy && !isValidNtfyTopic(rawNtfy)) {
      res.status(400).json({
        error: 'كود قناة ntfy يجب أن يكون 3 إلى 64 حرفاً باللغة الإنجليزية أو أرقاماً أو (-) أو (_) أو (.) بدون مسافات.',
      });
      return;
    }

    if ((rawTgToken && !rawTgChatId) || (!rawTgToken && rawTgChatId)) {
      res.status(400).json({
        error: 'لتفعيل تليجرام، يرجى إدخال كل من Bot Token و Chat ID معاً.',
      });
      return;
    }
    if (rawTgToken && !isValidTelegramToken(rawTgToken)) {
      res.status(400).json({error: 'صيغة Telegram Bot Token غير صحيحة.'});
      return;
    }
    if (rawTgChatId && !isValidTelegramChatId(rawTgChatId)) {
      res.status(400).json({error: 'صيغة Telegram Chat ID يجب أن تكون أرقاماً فقط.'});
      return;
    }

    if (!rawNtfy && !(rawTgToken && rawTgChatId)) {
      res.status(400).json({error: 'اكتب كود قناة ntfy أولاً قبل الحفظ.'});
      return;
    }

    const nextSettings: StoredNotificationSettings = {
      ...(rawNtfy ? {ntfyTopic: rawNtfy} : {}),
      ...(rawTgToken && rawTgChatId ? {telegramBotToken: rawTgToken, telegramChatId: rawTgChatId} : {}),
      updatedAt: new Date().toISOString(),
    };

    writeJsonAtomic(NOTIFICATIONS_FILE, nextSettings);
    const updated = getEffectiveNotificationSettings();
    res.json({
      ok: true,
      configured: updated.source !== 'none',
      source: updated.source,
      ephemeral: IS_SERVERLESS,
      ntfyConfigured: Boolean(updated.ntfyTopic),
      ntfyMasked: updated.ntfyTopic ? maskSecretValue(updated.ntfyTopic) : null,
      ntfyTopicCleaned: updated.ntfyTopic ?? null,
      telegramConfigured: Boolean(updated.telegramBotToken && updated.telegramChatId),
      telegramChatIdMasked: updated.telegramChatId ? maskSecretValue(updated.telegramChatId) : null,
    });
  });

  app.post('/api/notifications/test', requireOwner, async (req: AuthedRequest, res: Response) => {
    const clientIp = req.ip || 'unknown';
    if (!checkNotificationTestRateLimit(clientIp)) {
      res.setHeader('Retry-After', '300');
      res.status(429).json({error: 'انتظر بضع دقائق قبل إرسال تجربة أخرى.'});
      return;
    }

    const bodyNtfy = normalizeNtfyTopic(req.body?.ntfyTopic);
    const bodyTgToken = typeof req.body?.telegramBotToken === 'string' ? req.body.telegramBotToken.trim() : '';
    const bodyTgChatId = typeof req.body?.telegramChatId === 'string' ? req.body.telegramChatId.trim() : '';

    if (bodyNtfy && !isValidNtfyTopic(bodyNtfy)) {
      res.status(400).json({
        error: 'كود قناة ntfy يجب أن يكون 3 إلى 64 حرفاً إنجليزياً أو أرقاماً أو (-) أو (_) أو (.) بدون مسافات.',
      });
      return;
    }

    const effective = getEffectiveNotificationSettings();
    const overrideNtfy = bodyNtfy && isValidNtfyTopic(bodyNtfy) ? bodyNtfy : null;
    const overrideTg =
      isValidTelegramToken(bodyTgToken) && isValidTelegramChatId(bodyTgChatId)
        ? {token: bodyTgToken, chatId: bodyTgChatId}
        : null;

    if (!overrideNtfy && !overrideTg && effective.source === 'none') {
      res.status(400).json({error: 'قم بكتابة كود قناة ntfy أولاً قبل التجربة.'});
      return;
    }

    // Persist on the running server if tested directly while not using env vars
    if (effective.source !== 'env' && (overrideNtfy || overrideTg)) {
      try {
        writeJsonAtomic(NOTIFICATIONS_FILE, {
          ...(overrideNtfy ? {ntfyTopic: overrideNtfy} : effective.ntfyTopic ? {ntfyTopic: effective.ntfyTopic} : {}),
          ...(overrideTg
            ? {telegramBotToken: overrideTg.token, telegramChatId: overrideTg.chatId}
            : effective.telegramBotToken && effective.telegramChatId
              ? {telegramBotToken: effective.telegramBotToken, telegramChatId: effective.telegramChatId}
              : {}),
          updatedAt: new Date().toISOString(),
        });
      } catch {
        // Ignore read-only / ephemeral disk issues
      }
    }

    const sampleEntry: StoredInquiry = {
      id: 'inq_test_0001',
      name: 'عميل تجريبي — الدنف جروب',
      company: 'شركة النقل السريع',
      phone: '01090050505',
      email: 'test@eldanaf.example',
      model: 'أكتروس 2545 — سناد خلفي 2021',
      requestType: 'inspection',
      preferredDate: new Date().toISOString().slice(0, 10),
      message: 'هذا إشعار تجريبي للتأكد من وصول طلبات عرض السعر إلى هاتفك فوراً.',
      status: 'new',
      createdAt: new Date().toISOString(),
    };

    const results = await dispatchOwnerNotifications(sampleEntry, {
      ntfyTopic: overrideNtfy,
      telegramBotToken: overrideTg?.token,
      telegramChatId: overrideTg?.chatId,
    });
    const anySent = results.ntfy === 'sent' || results.telegram === 'sent';
    if (!anySent) {
      res.status(502).json({
        error:
          results.ntfyStatus === 429
            ? 'خدمة ntfy.sh وصلت للحد اليومي على عنوان الخادم المشترك (HTTP 429 — 250 رسالة/يوم لكل IP)، وتمنع الإرسال من المتصفح مباشرة. الكود نفسه سليم — انتظر إعادة الضبط أو اربط بوت تليجرام بالأسفل (مجاني وبدون حدود).'
            : results.ntfyError
              ? `تعذر الإرسال إلى ntfy (${results.ntfyError}). تأكد من صحة الكود واتصال الإنترنت.`
              : 'تعذر إرسال الإشعار التجريبي. تأكد من صحة الكود واتصال الخادم بالإنترنت.',
        results: {
          ntfy: results.ntfy,
          ntfyStatus: results.ntfyStatus,
          ntfyError: results.ntfyError,
          telegram: results.telegram,
        },
      });
      return;
    }

    res.json({
      ok: true,
      results: {
        ntfy: results.ntfy,
        ntfyStatus: results.ntfyStatus,
        telegram: results.telegram,
      },
      ntfyTopicCleaned: overrideNtfy ?? effective.ntfyTopic ?? null,
    });
  });

  // Protected: owner views & updates inquiries
  app.get('/api/inquiries', requireOwner, (_req: AuthedRequest, res: Response) => {
    const list = readJsonSafe<StoredInquiry[]>(INQUIRIES_FILE, []);
    res.json({inquiries: list});
  });

  app.patch('/api/inquiries/:id', requireOwner, (req: AuthedRequest, res: Response) => {
    const id = String(req.params.id || '').trim();
    if (!/^inq_[a-f0-9]{8,24}$/.test(id)) {
      res.status(400).json({error: 'معرّف الطلب غير صالح.'});
      return;
    }
    const status = req.body?.status;
    if (!['new', 'confirmed', 'rejected', 'contacted', 'booked', 'closed'].includes(status)) {
      res.status(400).json({error: 'حالة غير صالحة.'});
      return;
    }
    const list = readJsonSafe<StoredInquiry[]>(INQUIRIES_FILE, []);
    const target = list.find((item) => item.id === id);
    if (!target) {
      res.status(404).json({error: 'الطلب غير موجود.'});
      return;
    }
    target.status = status;
    writeJsonAtomic(INQUIRIES_FILE, list);
    res.json({ok: true, inquiry: target});
  });

  app.delete('/api/inquiries/trash/empty', requireOwner, (_req: AuthedRequest, res: Response) => {
    const list = readJsonSafe<StoredInquiry[]>(INQUIRIES_FILE, []);
    const remaining = list.filter((item) => item.status !== 'rejected');
    writeJsonAtomic(INQUIRIES_FILE, remaining);
    res.json({ok: true});
  });

  app.delete('/api/inquiries/:id', requireOwner, (req: AuthedRequest, res: Response) => {
    const id = String(req.params.id || '').trim();
    if (!/^inq_[a-f0-9]{8,24}$/.test(id)) {
      res.status(400).json({error: 'معرّف الطلب غير صالح.'});
      return;
    }
    const list = readJsonSafe<StoredInquiry[]>(INQUIRIES_FILE, []);
    const nextList = list.filter((item) => item.id !== id);
    if (nextList.length === list.length) {
      res.status(404).json({error: 'الطلب غير موجود.'});
      return;
    }
    writeJsonAtomic(INQUIRIES_FILE, nextList);
    res.json({ok: true});
  });

  // Serve uploaded showroom vehicle images safely
  app.get('/uploads/:filename', (req: Request, res: Response) => {
    const filename = String(req.params.filename || '');
    if (!/^[a-f0-9]{16,40}\.(jpg|png|webp)$/.test(filename)) {
      res.status(404).end();
      return;
    }
    const resolved = path.resolve(UPLOADS_DIR, filename);
    if (!resolved.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).end();
      return;
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.sendFile(resolved);
  });

  // Protected: owner uploads a vehicle photo (JPEG/PNG/WebP verified by magic bytes)
  app.post('/api/upload-image', requireOwner, (req: AuthedRequest, res: Response) => {
    const dataUrl = typeof req.body?.dataUrl === 'string' ? req.body.dataUrl : '';
    const match = /^data:image\/(?:jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
    if (!match) {
      res.status(400).json({error: 'صيغة الصورة غير مدعومة. استخدم JPG أو PNG أو WebP.'});
      return;
    }

    const buf = Buffer.from(match[1], 'base64');
    if (buf.length === 0 || buf.length > 3 * 1024 * 1024) {
      res.status(400).json({error: 'حجم الصورة يجب ألا يتجاوز 3 ميجابايت.'});
      return;
    }

    const detected = detectImageType(buf);
    if (!detected) {
      res.status(400).json({error: 'الملف المرفوع ليس صورة صالحة.'});
      return;
    }

    ensureDataDir();
    const filename = `${crypto.randomBytes(12).toString('hex')}.${detected.ext}`;
    const targetPath = path.resolve(UPLOADS_DIR, filename);
    if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(400).json({error: 'مسار غير صالح.'});
      return;
    }

    fs.writeFileSync(targetPath, buf, {mode: 0o600});
    res.status(201).json({ok: true, imageUrl: `/uploads/${filename}`});
  });

  // Public: fleet overrides & custom units
  app.get('/api/fleet-overrides', (_req: Request, res: Response) => {
    const overrides = readFleetOverrides();
    res.json({overrides});
  });

  // Protected: owner adds or updates a unit
  app.post('/api/fleet-overrides', requireOwner, (req: AuthedRequest, res: Response) => {
    const allowedCategories = ['rear', 'side', 'lowbed', 'curtain', 'tractor'];
    const nameAr = typeof req.body?.nameAr === 'string' ? req.body.nameAr.trim().slice(0, 140) : '';
    const nameEn = typeof req.body?.nameEn === 'string' ? req.body.nameEn.trim().slice(0, 140) : nameAr;
    const category = allowedCategories.includes(req.body?.category) ? req.body.category : 'rear';
    const year = Number(req.body?.year);
    const price = Number(req.body?.price);
    const rawPower = Number(req.body?.power);
    const rawPayload = Number(req.body?.payload);
    const rawMileage = Number(req.body?.mileage);
    const rawStock = Number(req.body?.stock);
    const power = Number.isFinite(rawPower) && rawPower >= 0 ? Math.min(5000, Math.round(rawPower)) : 400;
    const payload = Number.isFinite(rawPayload) && rawPayload >= 0 ? Math.min(1000, Math.round(rawPayload)) : 0;
    const mileage = Number.isFinite(rawMileage) && rawMileage >= 0 ? Math.min(10_000_000, Math.round(rawMileage)) : 0;
    const stock = Number.isFinite(rawStock) && rawStock >= 0 ? Math.min(1000, Math.round(rawStock)) : 1;
    const image = isValidImageUrl(req.body?.image) ? req.body.image.trim() : undefined;

    if (
      !nameAr ||
      !Number.isFinite(year) ||
      year < 1995 ||
      year > 2035 ||
      !Number.isFinite(price) ||
      price <= 0 ||
      price > 1_000_000_000
    ) {
      res.status(400).json({error: 'يرجى إدخال اسم الوحدة وسنة الصنع والسعر بشكل صحيح.'});
      return;
    }

    const overrides = readFleetOverrides();
    const item: FleetOverride = {
      id: `unit-${crypto.randomBytes(4).toString('hex')}`,
      nameAr,
      nameEn,
      category,
      year: Math.round(year),
      price: Math.round(price),
      power,
      payload,
      mileage,
      stock,
      status: 'available',
      ...(image ? {image} : {}),
      isCustom: true,
      updatedAt: new Date().toISOString(),
    };
    overrides.unshift(item);
    saveFleetOverrides(overrides);
    res.status(201).json({ok: true, override: item});
  });

  app.patch('/api/fleet-overrides/:id', requireOwner, (req: AuthedRequest, res: Response) => {
    const id = String(req.params.id || '').trim();
    if (!/^[a-zA-Z0-9_-]{1,80}$/.test(id)) {
      res.status(400).json({error: 'معرّف الوحدة غير صالح.'});
      return;
    }

    let overrides = readFleetOverrides();
    let entry = overrides.find((item) => item.id === id);

    if (req.body?.deleted === true) {
      const removedImage = entry?.image;
      const now = new Date().toISOString();
      if (entry?.isCustom || id.startsWith('unit-')) {
        overrides = overrides.filter((item) => item.id !== id);
        cleanupUnusedUploadImage(removedImage, overrides);
        saveFleetOverrides(overrides);
        res.json({ok: true, override: {id, deleted: true, updatedAt: now}});
        return;
      }

      const tombstone: FleetOverride = {id, deleted: true, updatedAt: now};
      overrides = overrides.filter((item) => item.id !== id);
      overrides.push(tombstone);
      cleanupUnusedUploadImage(removedImage, overrides);
      saveFleetOverrides(overrides);
      res.json({ok: true, override: tombstone});
      return;
    }

    if (!entry) {
      entry = {id, updatedAt: new Date().toISOString()};
      overrides.push(entry);
    }

    if (
      typeof req.body?.price === 'number' &&
      Number.isFinite(req.body.price) &&
      req.body.price > 0 &&
      req.body.price <= 1_000_000_000
    ) {
      entry.price = Math.round(req.body.price);
    }
    if (
      typeof req.body?.stock === 'number' &&
      Number.isFinite(req.body.stock) &&
      req.body.stock >= 0 &&
      req.body.stock <= 1000
    ) {
      entry.stock = Math.round(req.body.stock);
    }
    if (
      typeof req.body?.year === 'number' &&
      Number.isFinite(req.body.year) &&
      req.body.year >= 1995 &&
      req.body.year <= 2035
    ) {
      entry.year = Math.round(req.body.year);
    }
    if (
      typeof req.body?.mileage === 'number' &&
      Number.isFinite(req.body.mileage) &&
      req.body.mileage >= 0 &&
      req.body.mileage <= 10_000_000
    ) {
      entry.mileage = Math.round(req.body.mileage);
    }
    if (['available', 'reserved', 'sold'].includes(req.body?.status)) entry.status = req.body.status;
    if (isValidImageUrl(req.body?.image)) entry.image = req.body.image.trim();
    if (typeof req.body?.deleted === 'boolean') entry.deleted = req.body.deleted;
    entry.updatedAt = new Date().toISOString();

    saveFleetOverrides(overrides);
    res.json({ok: true, override: entry});
  });

  app.post('/api/fleet-overrides/clear', requireOwner, (req: AuthedRequest, res: Response) => {
    const rawIds: unknown[] = Array.isArray(req.body?.ids) ? req.body.ids.slice(0, 200) : [];
    const ids = rawIds
      .filter((id): id is string => typeof id === 'string' && /^[a-zA-Z0-9_-]{1,80}$/.test(id.trim()))
      .map((id) => id.trim());

    const prevOverrides = readFleetOverrides();
    const now = new Date().toISOString();
    const idSet = new Set(ids);

    const nextOverrides: FleetOverride[] = [];
    const seen = new Set<string>();
    const removedImages: Array<string | undefined> = [];

    for (const item of prevOverrides) {
      if (idSet.has(item.id) || item.deleted) {
        removedImages.push(item.image);
        if (item.isCustom || item.id.startsWith('unit-')) {
          continue;
        }
        nextOverrides.push({id: item.id, deleted: true, updatedAt: now});
        seen.add(item.id);
      } else {
        nextOverrides.push(item);
        seen.add(item.id);
      }
    }

    for (const id of ids) {
      if (seen.has(id) || id.startsWith('unit-')) continue;
      nextOverrides.push({id, deleted: true, updatedAt: now});
      seen.add(id);
    }

    for (const img of removedImages) {
      cleanupUnusedUploadImage(img, nextOverrides);
    }

    saveFleetOverrides(nextOverrides);
    res.json({ok: true});
  });

  // Google Maps Platform Places API (New) — Showroom Gallery & Photo Media Proxy
  interface PlacesPhotoAuthor {
    displayName?: string;
    uri?: string;
  }
  interface PlacesPhoto {
    name?: string;
    widthPx?: number;
    heightPx?: number;
    googleMapsUri?: string;
    authorAttributions?: PlacesPhotoAuthor[];
  }
  interface PlacesCandidate {
    id?: string;
    displayName?: {text?: string; languageCode?: string};
    formattedAddress?: string;
    rating?: number;
    userRatingCount?: number;
    googleMapsUri?: string;
    googleMapsLinks?: {
      placeUri?: string;
      directionsUri?: string;
      photosUri?: string;
      reviewsUri?: string;
    };
    photos?: PlacesPhoto[];
  }

  function getGoogleMapsApiKey(): string {
    return (
      process.env.VITE_GOOGLE_MAPS_API_KEY?.trim() ||
      process.env.GOOGLE_MAPS_API_KEY?.trim() ||
      ''
    );
  }

  function normalizeMapsUri(raw?: string | null): string | null {
    if (typeof raw !== 'string') return null;
    const trimmed = raw.trim();
    if (!trimmed) return null;
    if (trimmed.startsWith('//')) return `https:${trimmed}`;
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return parsed.toString();
      }
    } catch {
      return null;
    }
    return null;
  }

  function isQuotaExhaustedPayload(status: number, rawBody: string): boolean {
    if (status === 429) return true;
    return /RESOURCE_EXHAUSTED|OVER_QUERY_LIMIT|QuotaExceeded|quota/i.test(rawBody);
  }

  let mapsQuotaCooldownUntil = 0;
  let inFlightGalleryFetch: Promise<{status: number; body: unknown}> | null = null;

  async function queryPlacesTextSearch(
    apiKey: string,
    textQuery: string,
    languageCode: 'ar' | 'en'
  ): Promise<
    | {ok: true; places: PlacesCandidate[]}
    | {ok: false; status: number; quotaExceeded: boolean; error: string}
  > {
    const fieldMask = [
      'places.id',
      'places.displayName',
      'places.formattedAddress',
      'places.rating',
      'places.userRatingCount',
      'places.googleMapsUri',
      'places.googleMapsLinks',
      'places.photos',
    ].join(',');

    const response = await fetch('https://places.googleapis.com/v1/places:searchText', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': fieldMask,
        'X-Goog-Maps-Solution-ID': 'gmp_mcp_codeassist_v1_aistudio',
      },
      body: JSON.stringify({
        textQuery,
        languageCode,
        regionCode: 'EG',
        pageSize: 3,
      }),
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      const quota = isQuotaExhaustedPayload(response.status, errText);
      if (quota) {
        mapsQuotaCooldownUntil = Date.now() + 120_000;
      }
      return {
        ok: false,
        status: quota ? 429 : response.status,
        quotaExceeded: quota,
        error: quota
          ? 'Google Maps API quota exceeded.'
          : `Google Places search failed with HTTP ${response.status}.`,
      };
    }

    const data = (await response.json()) as {places?: PlacesCandidate[]};
    return {ok: true, places: Array.isArray(data.places) ? data.places : []};
  }

  app.get('/api/showroom-gallery', async (req: Request, res: Response) => {
    if (!checkMapsRateLimit(req.ip || 'unknown')) {
      res.status(429).json({
        errorCode: 'RATE_LIMITED',
        quotaExceeded: false,
        error: 'Too many gallery requests.',
      });
      return;
    }

    const langParam = req.query.lang === 'en' ? 'en' : 'ar';

    if (Date.now() < mapsQuotaCooldownUntil) {
      res.status(429).json({
        errorCode: 'RESOURCE_EXHAUSTED',
        quotaExceeded: true,
        error: 'Google Maps API quota exceeded.',
      });
      return;
    }

    const apiKey = getGoogleMapsApiKey();
    if (!apiKey) {
      res.status(200).json({
        place: null,
        photos: [],
        errorCode: 'MISSING_API_KEY',
        quotaExceeded: false,
      });
      return;
    }

    if (!inFlightGalleryFetch) {
      inFlightGalleryFetch = (async () => {
        try {
          let result = await queryPlacesTextSearch(apiKey, 'الدنف جروب المنصورة', langParam);
          if (!result.ok) {
            return {
              status: result.status,
              body: {
                errorCode: result.quotaExceeded ? 'RESOURCE_EXHAUSTED' : 'PLACES_ERROR',
                quotaExceeded: result.quotaExceeded,
                error: result.error,
              },
            };
          }

          let chosen = result.places.find((p) => Array.isArray(p.photos) && p.photos.length > 0);
          if (!chosen) {
            const fallbackResult = await queryPlacesTextSearch(
              apiKey,
              'ALDANAF GROUP Mansoura Dakahlia Egypt',
              langParam
            );
            if (!fallbackResult.ok) {
              return {
                status: fallbackResult.status,
                body: {
                  errorCode: fallbackResult.quotaExceeded ? 'RESOURCE_EXHAUSTED' : 'PLACES_ERROR',
                  quotaExceeded: fallbackResult.quotaExceeded,
                  error: fallbackResult.error,
                },
              };
            }
            chosen =
              fallbackResult.places.find((p) => Array.isArray(p.photos) && p.photos.length > 0) ||
              fallbackResult.places[0] ||
              result.places[0];
          }

          if (!chosen) {
            return {status: 200, body: {place: null, photos: []}};
          }

          const validRawPhotos = (
            Array.isArray(chosen.photos) ? chosen.photos.slice(0, 10) : []
          ).filter(
            (p): p is PlacesPhoto & {name: string} =>
              typeof p.name === 'string' && p.name.length > 0
          );
          const orderedPhotos =
            validRawPhotos.length >= 5
              ? [validRawPhotos[4], ...validRawPhotos.slice(0, 4), ...validRawPhotos.slice(5)]
              : validRawPhotos;

          const photos = orderedPhotos.map((p) => {
            const sharedUrl = `/api/showroom-photo?name=${encodeURIComponent(p.name)}&w=1200`;
            return {
              id: p.name,
              widthPx: typeof p.widthPx === 'number' ? p.widthPx : 1200,
              heightPx: typeof p.heightPx === 'number' ? p.heightPx : 900,
              googleMapsUri: normalizeMapsUri(p.googleMapsUri),
              thumbnailUrl: sharedUrl,
              fullUrl: sharedUrl,
              attributions: Array.isArray(p.authorAttributions)
                ? p.authorAttributions
                    .filter((a) => typeof a.displayName === 'string' && a.displayName.trim().length > 0)
                    .map((a) => ({
                      displayName: a.displayName!.trim(),
                      uri: normalizeMapsUri(a.uri),
                    }))
                : [],
            };
          });

          return {
            status: 200,
            body: {
              place: {
                id: chosen.id || '',
                name: chosen.displayName?.text || '',
                address: chosen.formattedAddress || '',
                rating: typeof chosen.rating === 'number' ? chosen.rating : null,
                userRatingCount:
                  typeof chosen.userRatingCount === 'number' ? chosen.userRatingCount : null,
                googleMapsUri:
                  normalizeMapsUri(chosen.googleMapsLinks?.placeUri) ||
                  normalizeMapsUri(chosen.googleMapsUri),
                photosUri:
                  normalizeMapsUri(chosen.googleMapsLinks?.photosUri) ||
                  normalizeMapsUri(chosen.googleMapsUri),
                directionsUri: normalizeMapsUri(chosen.googleMapsLinks?.directionsUri),
              },
              photos,
            },
          };
        } catch {
          return {
            status: 502,
            body: {errorCode: 'NETWORK_ERROR', quotaExceeded: false, error: 'Unable to reach Places API.'},
          };
        } finally {
          inFlightGalleryFetch = null;
        }
      })();
    }

    const result = await inFlightGalleryFetch;
    res.status(result.status).json(result.body);
  });

  app.get('/api/showroom-photo', async (req: Request, res: Response) => {
    if (!checkMapsRateLimit(req.ip || 'unknown')) {
      res.status(429).json({errorCode: 'RATE_LIMITED', quotaExceeded: false});
      return;
    }

    const rawName = typeof req.query.name === 'string' ? req.query.name.trim() : '';
    if (!/^places\/[A-Za-z0-9_-]+\/photos\/[A-Za-z0-9_-]+$/.test(rawName)) {
      res.status(400).json({error: 'Invalid photo resource name.'});
      return;
    }

    if (Date.now() < mapsQuotaCooldownUntil) {
      res.status(429).json({errorCode: 'RESOURCE_EXHAUSTED', quotaExceeded: true});
      return;
    }

    const apiKey = getGoogleMapsApiKey();
    if (!apiKey) {
      res.status(503).json({errorCode: 'MISSING_API_KEY'});
      return;
    }

    const requestedW = Number(req.query.w);
    const maxWidthPx = Number.isFinite(requestedW)
      ? Math.min(2400, Math.max(200, Math.round(requestedW)))
      : 1200;

    try {
      const upstreamUrl = `https://places.googleapis.com/v1/${rawName}/media?maxWidthPx=${maxWidthPx}`;
      const upstream = await fetch(upstreamUrl, {
        method: 'GET',
        redirect: 'follow',
        headers: {
          'X-Goog-Api-Key': apiKey,
          'X-Goog-Maps-Solution-ID': 'gmp_mcp_codeassist_v1_aistudio',
        },
      });

      if (!upstream.ok) {
        const errText = await upstream.text().catch(() => '');
        const quota = isQuotaExhaustedPayload(upstream.status, errText);
        if (quota) {
          mapsQuotaCooldownUntil = Date.now() + 120_000;
        }
        res.status(quota ? 429 : upstream.status).json({
          errorCode: quota ? 'RESOURCE_EXHAUSTED' : 'PHOTO_FETCH_FAILED',
          quotaExceeded: quota,
        });
        return;
      }

      const contentType = upstream.headers.get('content-type') || 'image/jpeg';
      if (!contentType.startsWith('image/')) {
        res.status(502).json({error: 'Unexpected media response type.'});
        return;
      }

      const buf = Buffer.from(await upstream.arrayBuffer());
      res.setHeader('Content-Type', contentType);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'public, max-age=1800');
      res.send(buf);
    } catch {
      res.status(502).json({error: 'Failed to retrieve showroom photo.'});
    }
  });

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof SyntaxError && 'body' in err) {
      res.status(400).json({error: 'صيغة البيانات المرسلة غير صالحة.'});
      return;
    }
    console.error('Unhandled API error:', err);
    res.status(500).json({error: 'حدث خطأ داخلي في الخادم.'});
  });

  return app;
}

let cachedApp: ReturnType<typeof createApiApp> | null = null;

function getServerlessApp() {
  if (!cachedApp) {
    cachedApp = createApiApp();
  }
  return cachedApp;
}

function normalizeRewrittenUrl(req: IncomingMessage): void {
  if (!req.url) return;
  try {
    const parsed = new URL(req.url, 'http://localhost');
    const rewrittenPath = parsed.searchParams.get('__path');
    if (
      rewrittenPath &&
      (rewrittenPath.startsWith('/api/') || rewrittenPath.startsWith('/uploads/'))
    ) {
      parsed.searchParams.delete('__path');
      const remainingQuery = parsed.searchParams.toString();
      req.url = remainingQuery ? `${rewrittenPath}?${remainingQuery}` : rewrittenPath;
    }
  } catch {
    // keep original req.url
  }
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  try {
    normalizeRewrittenUrl(req);
    const app = getServerlessApp();
    await new Promise<void>((resolve, reject) => {
      let settled = false;
      const done = (err?: unknown) => {
        if (settled) return;
        settled = true;
        if (err) reject(err);
        else resolve();
      };
      res.once('finish', () => done());
      res.once('close', () => done());
      res.once('error', (err) => done(err));
      app(req as Parameters<typeof app>[0], res as Parameters<typeof app>[1]);
    });
  } catch (err) {
    console.error('Serverless API handler error:', err);
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({error: 'حدث خطأ داخلي في الخادم.'}));
    }
  }
}
