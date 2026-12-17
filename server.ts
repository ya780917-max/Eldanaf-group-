import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express from 'express';
import type {NextFunction, Request, Response} from 'express';
import nodemailer from 'nodemailer';
import QRCode from 'qrcode';

dotenv.config();

const ROOT_DIR = process.cwd();
const DATA_DIR = path.resolve(ROOT_DIR, '.data');
const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');
const OWNER_AUTH_FILE = path.resolve(DATA_DIR, 'owner-auth.json');
const INQUIRIES_FILE = path.resolve(DATA_DIR, 'inquiries.json');
const FLEET_OVERRIDES_FILE = path.resolve(DATA_DIR, 'fleet-overrides.json');

const SESSION_SECRET = process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');
const TOKEN_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours

interface StoredOwnerAuth {
  phoneNormalized: string;
  phoneDisplay: string;
  salt: string;
  passwordHash: string;
  claimedAt: string;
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
  exp: number;
}

interface AuthedRequest extends Request {
  owner?: TokenPayload;
}

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, {recursive: true});
  }
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, {recursive: true});
  }
}

function isValidImageUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 1000) return false;
  if (/^\/uploads\/[a-f0-9]{16,40}\.(jpg|png|webp)$/.test(trimmed)) return true;
  if (/^\/src\/assets\/images\/[a-zA-Z0-9_.-]+\.(jpg|png|webp)$/.test(trimmed)) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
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

/**
 * Normalizes Egyptian and international phone numbers so variations like
 * "+20 10 900 50 505", "00201090050505", and "01090050505" match reliably.
 */
function normalizePhone(raw: string): string {
  const digits = raw.replace(/[^\d+]/g, '').replace(/^\+/, '');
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

function getOwnerIdentity(): {
  phoneNormalized: string;
  phoneDisplay: string;
  source: 'env' | 'claimed';
} | null {
  const envCreds = getEnvCredentials();
  if (envCreds) {
    return {
      phoneNormalized: envCreds.phone,
      phoneDisplay: envCreds.phoneDisplay,
      source: 'env',
    };
  }
  const claimed = readJsonSafe<StoredOwnerAuth | null>(OWNER_AUTH_FILE, null);
  if (claimed && claimed.phoneNormalized) {
    return {
      phoneNormalized: claimed.phoneNormalized,
      phoneDisplay: claimed.phoneDisplay,
      source: 'claimed',
    };
  }
  return null;
}

function getWhatsAppConfig(): {
  accessToken: string;
  phoneNumberId: string;
  templateName: string;
  templateLang: string;
} | null {
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN?.trim() || '';
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim() || '';
  if (!accessToken || !/^\d{6,25}$/.test(phoneNumberId)) {
    return null;
  }
  return {
    accessToken,
    phoneNumberId,
    templateName: process.env.WHATSAPP_OTP_TEMPLATE?.trim() || '',
    templateLang: process.env.WHATSAPP_OTP_LANG?.trim() || 'ar',
  };
}

function toWhatsAppRecipientDigits(normalizedPhone: string): string {
  // Egyptian mobile numbers like 01xxxxxxxxx -> 201xxxxxxxxx for Meta Cloud API
  if (/^01\d{9}$/.test(normalizedPhone)) {
    return `2${normalizedPhone}`;
  }
  return normalizedPhone.replace(/[^\d]/g, '');
}

function getGmailConfig(): {user: string; appPassword: string; recipient: string} | null {
  const user = process.env.GMAIL_USER?.trim() || '';
  const appPassword = (process.env.GMAIL_APP_PASSWORD?.trim() || '').replace(/\s+/g, '');
  const recipient = process.env.GMAIL_TO?.trim() || user;
  if (!user || !appPassword || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(user)) {
    return null;
  }
  return {user, appPassword, recipient};
}

function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!local || !domain) return email;
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}***@${domain}`;
}

function signToken(payload: TokenPayload): string {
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
    if (decoded.role !== 'owner' || typeof decoded.exp !== 'number' || decoded.exp < Date.now()) {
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

// Simple in-memory rate limiter for auth endpoints
const authAttempts = new Map<string, {count: number; resetAt: number}>();
function checkAuthRateLimit(ip: string): boolean {
  const now = Date.now();
  const record = authAttempts.get(ip);
  if (!record || record.resetAt < now) {
    authAttempts.set(ip, {count: 1, resetAt: now + 10 * 60 * 1000});
    return true;
  }
  if (record.count >= 12) {
    return false;
  }
  record.count += 1;
  return true;
}

interface PendingOtp {
  challengeId: string;
  channel: 'gmail' | 'whatsapp';
  destination: string;
  salt: string;
  codeHash: string;
  phoneNormalized: string;
  phoneDisplay: string;
  source: 'env' | 'claimed';
  expiresAt: number;
  lastSentAt: number;
  attemptsLeft: number;
}
let pendingOwnerOtp: PendingOtp | null = null;

async function dispatchGmailOtp(
  gmailConfig: NonNullable<ReturnType<typeof getGmailConfig>>,
  owner: NonNullable<ReturnType<typeof getOwnerIdentity>>,
  challengeId: string
): Promise<{ok: true; destination: string} | {ok: false; status: number; error: string}> {
  const now = Date.now();
  if (pendingOwnerOtp && now - pendingOwnerOtp.lastSentAt < 60 * 1000) {
    return {
      ok: false,
      status: 429,
      error: 'تم إرسال كود بالفعل. انتظر دقيقة قبل إعادة الإرسال.',
    };
  }

  const otp = String(crypto.randomInt(100000, 1000000));
  const salt = crypto.randomBytes(16).toString('hex');
  const codeHash = hashPasswordScrypt(otp, salt);
  const maskedDestination = maskEmail(gmailConfig.recipient);

  pendingOwnerOtp = {
    challengeId,
    channel: 'gmail',
    destination: maskedDestination,
    salt,
    codeHash,
    phoneNormalized: owner.phoneNormalized,
    phoneDisplay: owner.phoneDisplay,
    source: owner.source,
    expiresAt: now + 5 * 60 * 1000,
    lastSentAt: now,
    attemptsLeft: 5,
  };

  try {
    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: gmailConfig.user,
        pass: gmailConfig.appPassword,
      },
    });

    await transporter.sendMail({
      from: `"الدنف جروب — لوحة المالك" <${gmailConfig.user}>`,
      to: gmailConfig.recipient,
      subject: `كود تأكيد دخول المالك (${otp}) — الدنف جروب`,
      text: `كود تأكيد دخول المالك إلى صفحة التعديل في موقع الدنف جروب هو: ${otp}\nالكود متغير وصالح لمرة واحدة فقط لمدة 5 دقائق.`,
      html: `
        <div dir="rtl" style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; background: #ffffff; color: #0f172a;">
          <h2 style="margin: 0 0 12px; font-size: 18px;">كود تأكيد دخول المالك — الدنف جروب</h2>
          <p style="margin: 0 0 16px; font-size: 14px; color: #475569;">استخدم الكود التالي لإكمال تسجيل الدخول والانتقال إلى صفحة التعديل:</p>
          <div style="margin: 0 0 16px; padding: 14px; text-align: center; background: #f1f5f9; border-radius: 8px; font-size: 28px; font-weight: bold; letter-spacing: 8px; color: #1d4ed8;">
            ${otp}
          </div>
          <p style="margin: 0; font-size: 12px; color: #64748b;">هذا الكود صالح لمرة واحدة فقط لمدة 5 دقائق. إذا لم تطلب الدخول، تجاهل هذه الرسالة.</p>
        </div>
      `,
    });

    return {ok: true, destination: maskedDestination};
  } catch {
    pendingOwnerOtp = null;
    return {
      ok: false,
      status: 502,
      error: 'تعذر إرسال كود التأكيد إلى جيميل. تأكد من صحة GMAIL_USER و GMAIL_APP_PASSWORD في Secrets.',
    };
  }
}

async function dispatchWhatsAppOtp(
  waConfig: NonNullable<ReturnType<typeof getWhatsAppConfig>>,
  owner: NonNullable<ReturnType<typeof getOwnerIdentity>>,
  challengeId: string
): Promise<{ok: true} | {ok: false; status: number; error: string}> {
  const now = Date.now();
  if (pendingOwnerOtp && now - pendingOwnerOtp.lastSentAt < 60 * 1000) {
    return {
      ok: false,
      status: 429,
      error: 'تم إرسال كود بالفعل. انتظر دقيقة قبل إعادة الإرسال.',
    };
  }

  const otp = String(crypto.randomInt(100000, 1000000));
  const salt = crypto.randomBytes(16).toString('hex');
  const codeHash = hashPasswordScrypt(otp, salt);

  pendingOwnerOtp = {
    challengeId,
    channel: 'whatsapp',
    destination: owner.phoneDisplay,
    salt,
    codeHash,
    phoneNormalized: owner.phoneNormalized,
    phoneDisplay: owner.phoneDisplay,
    source: owner.source,
    expiresAt: now + 5 * 60 * 1000,
    lastSentAt: now,
    attemptsLeft: 5,
  };

  const recipient = toWhatsAppRecipientDigits(owner.phoneNormalized);
  const graphUrl = `https://graph.facebook.com/v21.0/${encodeURIComponent(waConfig.phoneNumberId)}/messages`;
  const payload = waConfig.templateName
    ? {
        messaging_product: 'whatsapp',
        to: recipient,
        type: 'template',
        template: {
          name: waConfig.templateName,
          language: {code: waConfig.templateLang},
          components: [
            {
              type: 'body',
              parameters: [{type: 'text', text: otp}],
            },
          ],
        },
      }
    : {
        messaging_product: 'whatsapp',
        to: recipient,
        type: 'text',
        text: {
          body: `كود تأكيد دخول المالك — الدنف جروب: ${otp}\nالكود صالح لمدة 5 دقائق.`,
        },
      };

  try {
    const waRes = await fetch(graphUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${waConfig.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!waRes.ok) {
      pendingOwnerOtp = null;
      return {
        ok: false,
        status: 502,
        error: 'تعذر إرسال رسالة واتساب عبر Meta Cloud API. تأكد من صحة بيانات الربط وقالب الرسالة.',
      };
    }

    return {ok: true};
  } catch {
    pendingOwnerOtp = null;
    return {
      ok: false,
      status: 502,
      error: 'تعذر الاتصال بخادم واتساب لإرسال الكود.',
    };
  }
}

async function startServer() {
  const app = express();
  app.set('trust proxy', true);
  app.set('etag', false);
  app.use(express.json({limit: '4mb'}));

  app.use('/api', (req: Request, res: Response, next: NextFunction) => {
    if (req.path !== '/qr.png' && req.path !== '/showroom-photo') {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
    }
    next();
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ok: true});
  });

  app.get('/api/qr.png', async (req: Request, res: Response) => {
    const raw = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    let target = 'https://eldanafgroup.ai.studio';
    if (raw) {
      try {
        const parsed = new URL(raw);
        if (parsed.protocol === 'https:') {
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
    const gmailConfigured = Boolean(getGmailConfig());
    const whatsappConfigured = Boolean(getWhatsAppConfig());
    const token = extractBearerToken(req);
    const payload = token ? verifyToken(token) : null;
    res.json({
      configured: config.configured,
      source: config.source,
      gmailOtpEnabled: gmailConfigured,
      whatsappOtpEnabled: whatsappConfigured,
      otpChannel: gmailConfigured ? 'gmail' : whatsappConfigured ? 'whatsapp' : null,
      authenticated: Boolean(payload),
      ownerPhone: payload?.phone ?? null,
    });
  });

  // One-time bootstrap claim when no env secrets or saved owner credentials exist
  app.post('/api/auth/claim', (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    if (!checkAuthRateLimit(clientIp)) {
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

    if (normalized.length < 8 || normalized.length > 16) {
      res.status(400).json({error: 'يرجى إدخال رقم موبايل صحيح (8 إلى 15 رقماً).'});
      return;
    }
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({error: 'كلمة المرور يجب أن تكون 6 أحرف على الأقل.'});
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
    };

    writeJsonAtomic(OWNER_AUTH_FILE, record);

    const token = signToken({
      role: 'owner',
      phone: rawPhone,
      exp: Date.now() + TOKEN_TTL_MS,
    });

    res.status(201).json({
      token,
      ownerPhone: rawPhone,
      source: 'claimed',
    });
  });

  app.post('/api/auth/login', async (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    if (!checkAuthRateLimit(clientIp)) {
      res.status(429).json({error: 'تم تجاوز عدد محاولات الدخول. حاول بعد عدة دقائق.'});
      return;
    }

    const rawPhone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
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
        res.status(401).json({error: 'رقم الموبايل أو كلمة المرور غير صحيحة.'});
        return;
      }
      verifiedOwner = {
        phoneNormalized: claimed.phoneNormalized,
        phoneDisplay: claimed.phoneDisplay,
        source: 'claimed',
      };
    }

    const token = signToken({
      role: 'owner',
      phone: verifiedOwner.phoneDisplay,
      exp: Date.now() + TOKEN_TTL_MS,
    });
    res.json({token, ownerPhone: verifiedOwner.phoneDisplay, source: verifiedOwner.source});
  });

  async function handleResendOtp(req: Request, res: Response) {
    const clientIp = req.ip || 'unknown';
    if (!checkAuthRateLimit(clientIp)) {
      res.status(429).json({error: 'تم تجاوز عدد المحاولات المسموح به. حاول بعد عدة دقائق.'});
      return;
    }

    const challengeId = typeof req.body?.challengeId === 'string' ? req.body.challengeId.trim() : '';
    const rawPhone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : '';
    const normalized = normalizePhone(rawPhone);

    if (
      !challengeId ||
      !normalized ||
      !pendingOwnerOtp ||
      Date.now() > pendingOwnerOtp.expiresAt ||
      !safeEqualText(challengeId, pendingOwnerOtp.challengeId) ||
      !safeEqualText(normalized, pendingOwnerOtp.phoneNormalized)
    ) {
      res.status(401).json({error: 'انتهت جلسة التحقق. أدخل كلمة المرور مرة أخرى.'});
      return;
    }

    const ownerObj = {
      phoneNormalized: pendingOwnerOtp.phoneNormalized,
      phoneDisplay: pendingOwnerOtp.phoneDisplay,
      source: pendingOwnerOtp.source,
    };

    if (pendingOwnerOtp.channel === 'gmail') {
      const gmailConfig = getGmailConfig();
      if (!gmailConfig) {
        res.status(503).json({error: 'خدمة جيميل غير مفعلة.'});
        return;
      }
      const sent = await dispatchGmailOtp(gmailConfig, ownerObj, challengeId);
      if (!sent.ok) {
        res.status(sent.status).json({error: sent.error});
        return;
      }
      res.json({ok: true, expiresInSeconds: 300});
      return;
    }

    const waConfig = getWhatsAppConfig();
    if (!waConfig) {
      res.status(503).json({error: 'خدمة كود واتساب غير مفعلة بعد.'});
      return;
    }
    const sent = await dispatchWhatsAppOtp(waConfig, ownerObj, challengeId);
    if (!sent.ok) {
      res.status(sent.status).json({error: sent.error});
      return;
    }
    res.json({ok: true, expiresInSeconds: 300});
  }

  function handleVerifyOtp(req: Request, res: Response) {
    const clientIp = req.ip || 'unknown';
    if (!checkAuthRateLimit(clientIp)) {
      res.status(429).json({error: 'تم تجاوز عدد المحاولات. حاول بعد عدة دقائق.'});
      return;
    }

    const challengeId = typeof req.body?.challengeId === 'string' ? req.body.challengeId.trim() : '';
    const rawPhone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : '';
    const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
    const normalized = normalizePhone(rawPhone);

    if (!challengeId || !normalized || !/^\d{6}$/.test(code)) {
      res.status(400).json({error: 'أدخل كود التأكيد المكون من 6 أرقام.'});
      return;
    }

    if (!pendingOwnerOtp || Date.now() > pendingOwnerOtp.expiresAt) {
      pendingOwnerOtp = null;
      res.status(401).json({error: 'انتهت صلاحية كود التأكيد. أدخل كلمة المرور لطلب كود جديد.'});
      return;
    }

    if (
      !safeEqualText(challengeId, pendingOwnerOtp.challengeId) ||
      !safeEqualText(normalized, pendingOwnerOtp.phoneNormalized)
    ) {
      res.status(401).json({error: 'جلسة التحقق غير صالحة.'});
      return;
    }

    const valid = verifyPasswordScrypt(code, pendingOwnerOtp.salt, pendingOwnerOtp.codeHash);
    if (!valid) {
      pendingOwnerOtp.attemptsLeft -= 1;
      if (pendingOwnerOtp.attemptsLeft <= 0) {
        pendingOwnerOtp = null;
        res.status(401).json({error: 'تم استنفاد المحاولات. أدخل كلمة المرور لطلب كود جديد.'});
        return;
      }
      res.status(401).json({error: 'كود التأكيد غير صحيح.'});
      return;
    }

    const {phoneDisplay, source} = pendingOwnerOtp;
    pendingOwnerOtp = null;

    const token = signToken({
      role: 'owner',
      phone: phoneDisplay,
      exp: Date.now() + TOKEN_TTL_MS,
    });
    res.json({token, ownerPhone: phoneDisplay, source});
  }

  app.post('/api/auth/otp/resend', handleResendOtp);
  app.post('/api/auth/otp/verify', handleVerifyOtp);
  app.post('/api/auth/whatsapp/resend-otp', handleResendOtp);
  app.post('/api/auth/whatsapp/verify-otp', handleVerifyOtp);

  app.post('/api/auth/change-credentials', requireOwner, (req: AuthedRequest, res: Response) => {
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

    if (!verifyPasswordScrypt(currentPassword, claimed.salt, claimed.passwordHash)) {
      res.status(401).json({error: 'كلمة المرور الحالية غير صحيحة.'});
      return;
    }

    const normalized = normalizePhone(newPhone);
    if (normalized.length < 8 || normalized.length > 16) {
      res.status(400).json({error: 'يرجى إدخال رقم موبايل صحيح.'});
      return;
    }
    if (newPassword && (newPassword.length < 6 || newPassword.length > 128)) {
      res.status(400).json({error: 'كلمة المرور الجديدة يجب أن تكون 6 أحرف على الأقل.'});
      return;
    }

    const salt = newPassword ? crypto.randomBytes(16).toString('hex') : claimed.salt;
    const passwordHash = newPassword ? hashPasswordScrypt(newPassword, salt) : claimed.passwordHash;

    const updated: StoredOwnerAuth = {
      phoneNormalized: normalized,
      phoneDisplay: newPhone,
      salt,
      passwordHash,
      claimedAt: claimed.claimedAt,
    };

    writeJsonAtomic(OWNER_AUTH_FILE, updated);
    const token = signToken({
      role: 'owner',
      phone: newPhone,
      exp: Date.now() + TOKEN_TTL_MS,
    });

    res.json({ok: true, ownerPhone: newPhone, token});
  });

  // Public: submit customer quote / inspection inquiry
  app.post('/api/inquiries', (req: Request, res: Response) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const company = typeof req.body?.company === 'string' ? req.body.company.trim().slice(0, 120) : '';
    const phone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : '';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().slice(0, 120) : '';
    const model = typeof req.body?.model === 'string' ? req.body.model.trim().slice(0, 160) : '';
    const requestType = req.body?.requestType === 'purchase' ? 'purchase' : 'inspection';
    const preferredDate = typeof req.body?.preferredDate === 'string' ? req.body.preferredDate.trim().slice(0, 40) : '';
    const message = typeof req.body?.message === 'string' ? req.body.message.trim().slice(0, 500) : '';

    if (name.length < 2 || name.length > 120) {
      res.status(400).json({error: 'يرجى إدخال الاسم بالكامل.'});
      return;
    }
    if (normalizePhone(phone).length < 8) {
      res.status(400).json({error: 'يرجى إدخال رقم موبايل صحيح.'});
      return;
    }
    if (company.length < 2) {
      res.status(400).json({error: 'يرجى إدخال اسم الشركة.'});
      return;
    }
    if (!model) {
      res.status(400).json({error: 'يرجى اختيار الوحدة المطلوبة.'});
      return;
    }
    if (!preferredDate) {
      res.status(400).json({error: 'يرجى تحديد اليوم المناسب للمعاينة أو الشراء.'});
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({error: 'يرجى إدخال بريد إلكتروني صحيح.'});
      return;
    }
    if (message.length < 3) {
      res.status(400).json({error: 'يرجى كتابة تفاصيل الطلب.'});
      return;
    }

    const list = readJsonSafe<StoredInquiry[]>(INQUIRIES_FILE, []);
    const entry: StoredInquiry = {
      id: `inq_${crypto.randomBytes(5).toString('hex')}`,
      name,
      company,
      phone,
      email,
      model,
      requestType,
      preferredDate,
      message,
      status: 'new',
      createdAt: new Date().toISOString(),
    };

    list.unshift(entry);
    writeJsonAtomic(INQUIRIES_FILE, list.slice(0, 500));
    res.status(201).json({ok: true, id: entry.id});
  });

  // Protected: owner views & updates inquiries
  app.get('/api/inquiries', requireOwner, (_req: AuthedRequest, res: Response) => {
    const list = readJsonSafe<StoredInquiry[]>(INQUIRIES_FILE, []);
    res.json({inquiries: list});
  });

  app.patch('/api/inquiries/:id', requireOwner, (req: AuthedRequest, res: Response) => {
    const id = String(req.params.id || '').trim();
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
    const overrides = readJsonSafe<FleetOverride[]>(FLEET_OVERRIDES_FILE, []);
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
    const power = Number(req.body?.power) || 400;
    const payload = Number(req.body?.payload) || 0;
    const mileage = Number(req.body?.mileage) || 0;
    const stock = Math.max(0, Number(req.body?.stock) || 1);
    const image = isValidImageUrl(req.body?.image) ? req.body.image.trim() : undefined;

    if (!nameAr || !Number.isFinite(year) || year < 1995 || year > 2030 || !Number.isFinite(price) || price <= 0) {
      res.status(400).json({error: 'يرجى إدخال اسم الوحدة وسنة الصنع والسعر بشكل صحيح.'});
      return;
    }

    const overrides = readJsonSafe<FleetOverride[]>(FLEET_OVERRIDES_FILE, []);
    const item: FleetOverride = {
      id: `unit-${crypto.randomBytes(4).toString('hex')}`,
      nameAr,
      nameEn,
      category,
      year,
      price,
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
    writeJsonAtomic(FLEET_OVERRIDES_FILE, overrides);
    res.status(201).json({ok: true, override: item});
  });

  app.patch('/api/fleet-overrides/:id', requireOwner, (req: AuthedRequest, res: Response) => {
    const id = String(req.params.id || '').trim();
    if (!id) {
      res.status(400).json({error: 'معرّف الوحدة مطلوب.'});
      return;
    }

    const overrides = readJsonSafe<FleetOverride[]>(FLEET_OVERRIDES_FILE, []);
    let entry = overrides.find((item) => item.id === id);
    if (!entry) {
      entry = {id, updatedAt: new Date().toISOString()};
      overrides.push(entry);
    }

    if (typeof req.body?.price === 'number' && req.body.price > 0) entry.price = req.body.price;
    if (typeof req.body?.stock === 'number' && req.body.stock >= 0) entry.stock = req.body.stock;
    if (typeof req.body?.year === 'number' && req.body.year >= 1995) entry.year = req.body.year;
    if (typeof req.body?.mileage === 'number' && req.body.mileage >= 0) entry.mileage = req.body.mileage;
    if (['available', 'reserved', 'sold'].includes(req.body?.status)) entry.status = req.body.status;
    if (isValidImageUrl(req.body?.image)) entry.image = req.body.image.trim();
    if (typeof req.body?.deleted === 'boolean') entry.deleted = req.body.deleted;
    entry.updatedAt = new Date().toISOString();

    writeJsonAtomic(FLEET_OVERRIDES_FILE, overrides);
    res.json({ok: true, override: entry});
  });

  app.post('/api/fleet-overrides/clear', requireOwner, (req: AuthedRequest, res: Response) => {
    const rawIds: unknown[] = Array.isArray(req.body?.ids) ? req.body.ids : [];
    const ids = rawIds
      .filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
      .map((id) => id.trim());

    const overrides = readJsonSafe<FleetOverride[]>(FLEET_OVERRIDES_FILE, []);
    const now = new Date().toISOString();

    for (const id of ids) {
      const existing = overrides.find((item) => item.id === id);
      if (existing) {
        existing.deleted = true;
        existing.updatedAt = now;
      } else {
        overrides.push({id, deleted: true, updatedAt: now});
      }
    }

    writeJsonAtomic(FLEET_OVERRIDES_FILE, overrides);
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
        'X-Goog-Maps-Solution-ID': 'gmp_git_agentskills_v1',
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
      res.status(503).json({
        errorCode: 'MISSING_API_KEY',
        quotaExceeded: false,
        error: 'Google Maps API key is not configured.',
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

          const photos = orderedPhotos.map((p, index) => ({
            id: p.name,
            widthPx: typeof p.widthPx === 'number' ? p.widthPx : 1200,
            heightPx: typeof p.heightPx === 'number' ? p.heightPx : 900,
            googleMapsUri: normalizeMapsUri(p.googleMapsUri),
            thumbnailUrl: `/api/showroom-photo?name=${encodeURIComponent(p.name)}&w=${index === 0 ? 1400 : 900}`,
            fullUrl: `/api/showroom-photo?name=${encodeURIComponent(p.name)}&w=1800`,
            attributions: Array.isArray(p.authorAttributions)
              ? p.authorAttributions
                  .filter((a) => typeof a.displayName === 'string' && a.displayName.trim().length > 0)
                  .map((a) => ({
                    displayName: a.displayName!.trim(),
                    uri: normalizeMapsUri(a.uri),
                  }))
              : [],
          }));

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
          'X-Goog-Maps-Solution-ID': 'gmp_git_agentskills_v1',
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

  if (process.env.NODE_ENV !== 'production') {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(ROOT_DIR, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
