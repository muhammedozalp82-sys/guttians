import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import { Pool } from 'pg';
import sharp from 'sharp';
import type {
  AbandonedCartRecord,
  AnnouncementMessage,
  AuditLogEntry,
  BannerItem,
  BrandingAssets,
  CategoryItem,
  CollectionItem,
  ContactInquiry,
  CountryRule,
  CustomerRecord,
  CustomerServicePageCMS,
  DiscountCode,
  EmailLogEntry,
  EmailTemplate,
  ErrorLogEntry,
  ExchangeRatesState,
  HomepageCMS,
  MarketingConfig,
  NewsletterSubscriber,
  OrderCustomer,
  OrderItem,
  OrderRecord,
  Product,
  ProductReview,
  SizeCode,
  StockAlertRequest,
  StoreSettings,
  ThemeConfig,
} from './src/types.ts';
import {
  initialCategories,
  initialCollections,
  initialDiscounts,
  initialHomepageCMS,
  initialPagesCMS,
  initialProducts,
  initialSettings,
} from './server/seedData.ts';
import {
  initialAnnouncements,
  initialBanners,
  initialBranding,
  initialCountries,
  initialEmailTemplates,
  initialMarketing,
  initialTheme,
  ISRAEL_RESTRICTION_STATEMENT_TR,
} from './server/countriesSeed.ts';
import {
  applyGlobalMarginToRates,
  convertUsdAmount,
  createInitialFxState,
  refreshLiveExchangeRates,
} from './server/fxService.ts';
import {
  buildOtpAuthUri,
  calculateCheckoutQuote,
  createRateLimiter,
  generateTotpSecret,
  isStrongAdminPassword,
  sanitizeRichHtml,
  verifyTotpCode,
} from './server/securityUtils.ts';
import { dispatchAutomatedEmail } from './server/emailService.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.resolve(__dirname, 'data');
const STORE_FILE = path.join(DATA_DIR, 'store.json');
const UPLOADS_DIR = path.resolve(__dirname, 'public', 'uploads');
const DATABASE_URL = process.env.DATABASE_URL?.trim() || '';

const pgPool: Pool | null = DATABASE_URL
  ? new Pool({
      connectionString: DATABASE_URL,
      ssl:
        DATABASE_URL.includes('localhost') || DATABASE_URL.includes('127.0.0.1')
          ? false
          : { rejectUnauthorized: false },
    })
  : null;

const TOKEN_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

const ADMIN_ROUTE_PATH = (process.env.ADMIN_ROUTE_PATH?.trim() || '/studio-manage').replace(/\/+$/, '');

interface AdminCredential {
  email: string;
  passwordHash: string;
  salt: string;
  role: 'super_admin';
  totpEnabled?: boolean;
  totpSecret?: string;
  pendingTotpSecret?: string;
  resetCodeHash?: string;
  resetExpiresAt?: number;
  createdAt: string;
}

interface StoredCustomer extends CustomerRecord {
  passwordHash: string;
  salt: string;
  resetCodeHash?: string;
  resetExpiresAt?: number;
}

interface StoreDatabase {
  products: Product[];
  categories: CategoryItem[];
  collections: CollectionItem[];
  homepage: HomepageCMS;
  pages: Record<string, CustomerServicePageCMS>;
  discounts: DiscountCode[];
  orders: OrderRecord[];
  customers: StoredCustomer[];
  newsletter: NewsletterSubscriber[];
  inquiries: ContactInquiry[];
  settings: StoreSettings;
  adminCredential: AdminCredential | null;
  countries: CountryRule[];
  fx: ExchangeRatesState;
  theme: ThemeConfig;
  themeHistory: ThemeConfig[];
  branding: BrandingAssets;
  announcements: AnnouncementMessage[];
  banners: BannerItem[];
  marketing: MarketingConfig;
  emailTemplates: EmailTemplate[];
  emailLogs: EmailLogEntry[];
  reviews: ProductReview[];
  stockAlerts: StockAlertRequest[];
  abandonedCarts: AbandonedCartRecord[];
  auditLogs: AuditLogEntry[];
  errorLogs: ErrorLogEntry[];
  translations: Record<string, Record<string, string>>;
  checkoutSessionsCount: number;
}

function ensureDirs(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
}

function createInitialStore(): StoreDatabase {
  return {
    products: initialProducts,
    categories: initialCategories,
    collections: initialCollections,
    homepage: initialHomepageCMS,
    pages: initialPagesCMS,
    discounts: initialDiscounts,
    orders: [],
    customers: [],
    newsletter: [],
    inquiries: [],
    settings: { ...initialSettings, adminRouteSlug: ADMIN_ROUTE_PATH },
    adminCredential: null,
    countries: initialCountries,
    fx: createInitialFxState(),
    theme: initialTheme,
    themeHistory: [],
    branding: initialBranding,
    announcements: initialAnnouncements,
    banners: initialBanners,
    marketing: initialMarketing,
    emailTemplates: initialEmailTemplates,
    emailLogs: [],
    reviews: [],
    stockAlerts: [],
    abandonedCarts: [],
    auditLogs: [],
    errorLogs: [],
    translations: {},
    checkoutSessionsCount: 0,
  };
}

function mergeCountries(existing: CountryRule[] | undefined): CountryRule[] {
  if (!Array.isArray(existing) || existing.length === 0) return initialCountries;
  const byCode = new Map<string, CountryRule>();
  for (const c of initialCountries) {
    byCode.set(c.code.toUpperCase(), c);
  }
  for (const c of existing) {
    if (!c?.code) continue;
    const upper = c.code.toUpperCase();
    const seed = byCode.get(upper);
    if (upper === 'IL') {
      byCode.set(upper, {
        ...(seed || c),
        ...c,
        salesEnabled: false,
        restrictedPolicy: true,
        restrictionReason: c.restrictionReason || ISRAEL_RESTRICTION_STATEMENT_TR,
      });
    } else if (seed) {
      byCode.set(upper, {
        ...seed,
        ...c,
        shipping: { ...seed.shipping, ...(c.shipping || {}) },
        tax: { ...seed.tax, ...(c.tax || {}) },
      });
    } else {
      byCode.set(upper, c);
    }
  }
  return Array.from(byCode.values()).sort((a, b) => a.name.localeCompare(b.name, 'en'));
}

function normalizeParsedStore(parsed: Partial<StoreDatabase>): StoreDatabase {
  const defaults = createInitialStore();
  const parsedSettings = parsed.settings;
  const isOldPlaceholderSettings =
    !parsedSettings ||
    parsedSettings.supportEmail === 'clientcare@guttians.com' ||
    parsedSettings.studioAddress?.includes('Configure Studio Address');

  const mergedSettings: StoreSettings = isOldPlaceholderSettings
    ? {
        ...defaults.settings,
        standardShippingRate: parsedSettings?.standardShippingRate ?? defaults.settings.standardShippingRate,
        expressShippingRate: parsedSettings?.expressShippingRate ?? defaults.settings.expressShippingRate,
      }
    : { ...defaults.settings, ...parsedSettings, adminRouteSlug: ADMIN_ROUTE_PATH };

  const mergedPages: Record<string, CustomerServicePageCMS> = { ...defaults.pages };
  if (parsed.pages) {
    for (const [slug, pageObj] of Object.entries(parsed.pages)) {
      const isPlaceholderNotice =
        typeof pageObj?.notice === 'string' &&
        (pageObj.notice.startsWith('Operational Note:') || pageObj.notice.startsWith('Legal Review Notice:'));
      if (!isPlaceholderNotice && pageObj) {
        mergedPages[slug] = pageObj;
      }
    }
  }

  const parsedTemplates = Array.isArray(parsed.emailTemplates) ? parsed.emailTemplates : [];
  const templateByKey = new Map(defaults.emailTemplates.map((t) => [t.key, t]));
  for (const t of parsedTemplates) {
    if (t?.key) templateByKey.set(t.key, t);
  }

  return {
    products: Array.isArray(parsed.products) ? parsed.products : defaults.products,
    categories: Array.isArray(parsed.categories) ? parsed.categories : defaults.categories,
    collections: Array.isArray(parsed.collections) ? parsed.collections : defaults.collections,
    homepage: parsed.homepage ?? defaults.homepage,
    pages: mergedPages,
    discounts: Array.isArray(parsed.discounts) ? parsed.discounts : defaults.discounts,
    orders: Array.isArray(parsed.orders) ? parsed.orders : [],
    customers: Array.isArray(parsed.customers) ? parsed.customers : [],
    newsletter: Array.isArray(parsed.newsletter) ? parsed.newsletter : [],
    inquiries: Array.isArray(parsed.inquiries) ? parsed.inquiries : [],
    settings: mergedSettings,
    adminCredential: parsed.adminCredential ?? null,
    countries: mergeCountries(parsed.countries),
    fx: parsed.fx?.rawRates ? parsed.fx : defaults.fx,
    theme: parsed.theme?.canvasBg ? parsed.theme : defaults.theme,
    themeHistory: Array.isArray(parsed.themeHistory) ? parsed.themeHistory : [],
    branding: (() => {
      const legacy = '/assets/aistudio/guttians_logo_74de7627.png';
      const merged = parsed.branding?.mainLogo ? { ...defaults.branding, ...parsed.branding } : { ...defaults.branding };
      if (merged.mainLogo === legacy) merged.mainLogo = defaults.branding.mainLogo;
      if (merged.mobileLogo === legacy) merged.mobileLogo = defaults.branding.mobileLogo;
      if (merged.whiteLogo === legacy) merged.whiteLogo = defaults.branding.whiteLogo;
      if (merged.blackLogo === legacy) merged.blackLogo = defaults.branding.blackLogo;
      if (merged.footerLogo === legacy) merged.footerLogo = defaults.branding.footerLogo;
      return merged;
    })(),
    announcements: Array.isArray(parsed.announcements) ? parsed.announcements : defaults.announcements,
    banners: Array.isArray(parsed.banners) ? parsed.banners : defaults.banners,
    marketing: parsed.marketing ? { ...defaults.marketing, ...parsed.marketing } : defaults.marketing,
    emailTemplates: Array.from(templateByKey.values()),
    emailLogs: Array.isArray(parsed.emailLogs) ? parsed.emailLogs : [],
    reviews: Array.isArray(parsed.reviews) ? parsed.reviews : [],
    stockAlerts: Array.isArray(parsed.stockAlerts) ? parsed.stockAlerts : [],
    abandonedCarts: Array.isArray(parsed.abandonedCarts) ? parsed.abandonedCarts : [],
    auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
    errorLogs: Array.isArray(parsed.errorLogs) ? parsed.errorLogs : [],
    translations: parsed.translations && typeof parsed.translations === 'object' ? parsed.translations : {},
    checkoutSessionsCount: typeof parsed.checkoutSessionsCount === 'number' ? parsed.checkoutSessionsCount : 0,
  };
}

function loadStoreFromDisk(): StoreDatabase {
  ensureDirs();
  if (!fs.existsSync(STORE_FILE)) {
    const seeded = createInitialStore();
    writeStoreFile(seeded);
    return seeded;
  }
  try {
    const raw = fs.readFileSync(STORE_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoreDatabase>;
    return normalizeParsedStore(parsed);
  } catch {
    const seeded = createInitialStore();
    writeStoreFile(seeded);
    return seeded;
  }
}

function writeStoreFile(database: StoreDatabase): void {
  ensureDirs();
  const tmpFile = `${STORE_FILE}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(database, null, 2), 'utf8');
  fs.renameSync(tmpFile, STORE_FILE);
}

let pgPersistQueue: Promise<void> = Promise.resolve();

function saveStore(database: StoreDatabase): void {
  writeStoreFile(database);
  if (pgPool) {
    const snapshot = JSON.stringify(database);
    pgPersistQueue = pgPersistQueue
      .then(async () => {
        await pgPool.query(
          `INSERT INTO guttians_store (id, payload, updated_at)
           VALUES ('main', $1::jsonb, NOW())
           ON CONFLICT (id) DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW()`,
          [snapshot]
        );
      })
      .catch((err) => {
        console.error('Failed to persist store snapshot to PostgreSQL:', err);
      });
  }
}

async function initStore(): Promise<StoreDatabase> {
  const diskStore = loadStoreFromDisk();
  if (!pgPool) return diskStore;

  try {
    await pgPool.query(`
      CREATE TABLE IF NOT EXISTS guttians_store (
        id TEXT PRIMARY KEY,
        payload JSONB NOT NULL,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);
    await pgPool.query(`
      CREATE TABLE IF NOT EXISTS guttians_uploads (
        filename TEXT PRIMARY KEY,
        mime TEXT NOT NULL,
        data_base64 TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);
    await pgPool.query(`
      CREATE TABLE IF NOT EXISTS guttians_sync_products (
        id TEXT PRIMARY KEY,
        slug TEXT NOT NULL,
        sku TEXT,
        title TEXT NOT NULL,
        payload JSONB NOT NULL,
        images JSONB NOT NULL,
        variants JSONB NOT NULL,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    const existing = await pgPool.query<{ payload: Partial<StoreDatabase> }>(
      `SELECT payload FROM guttians_store WHERE id = 'main' LIMIT 1`
    );

    if (existing.rows.length > 0 && existing.rows[0]?.payload) {
      const normalized = normalizeParsedStore(existing.rows[0].payload);
      writeStoreFile(normalized);
      return normalized;
    }

    await pgPool.query(
      `INSERT INTO guttians_store (id, payload, updated_at)
       VALUES ('main', $1::jsonb, NOW())
       ON CONFLICT (id) DO NOTHING`,
      [JSON.stringify(diskStore)]
    );
    return diskStore;
  } catch (err) {
    console.error('PostgreSQL initialization failed, falling back to local JSON store:', err);
    return diskStore;
  }
}

let db: StoreDatabase = createInitialStore();

function getClientIp(req: Request): string {
  const forwardedFor = req.headers['x-forwarded-for'];
  const rawIp = Array.isArray(forwardedFor)
    ? forwardedFor[0]
    : typeof forwardedFor === 'string'
    ? forwardedFor.split(',')[0].trim()
    : req.ip || '127.0.0.1';
  return rawIp.replace(/^::ffff:/, '') || '127.0.0.1';
}

function recordAudit(actor: string, action: string, target: string, ip: string, details?: string): void {
  const entry: AuditLogEntry = {
    id: `aud_${crypto.randomBytes(4).toString('hex')}`,
    timestamp: new Date().toISOString(),
    actor,
    action,
    target,
    ip,
    ...(details ? { details } : {}),
  };
  db.auditLogs.unshift(entry);
  if (db.auditLogs.length > 500) db.auditLogs = db.auditLogs.slice(0, 500);
}

function recordErrorLog(route: string, message: string): void {
  db.errorLogs.unshift({
    id: `err_${crypto.randomBytes(4).toString('hex')}`,
    timestamp: new Date().toISOString(),
    route,
    message: message.slice(0, 500),
  });
  if (db.errorLogs.length > 250) db.errorLogs = db.errorLogs.slice(0, 250);
}

function recordEmailLog(entry: EmailLogEntry): void {
  db.emailLogs.unshift(entry);
  if (db.emailLogs.length > 300) db.emailLogs = db.emailLogs.slice(0, 300);
}

// Crypto & Auth helpers
function hashPassword(password: string, existingSalt?: string): { hash: string; salt: string } {
  const salt = existingSalt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { hash: derived, salt };
}

function verifyPassword(password: string, hash: string, salt: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const stored = Buffer.from(hash, 'hex');
  if (derived.length !== stored.length) return false;
  return crypto.timingSafeEqual(derived, stored);
}

function safeCompareStrings(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

interface TokenPayload {
  sub: string;
  email: string;
  role: 'super_admin' | 'customer';
  exp: number;
}

function signToken(payload: Omit<TokenPayload, 'exp'>, ttlMs = 1000 * 60 * 60 * 12): string {
  const fullPayload: TokenPayload = {
    ...payload,
    exp: Date.now() + ttlMs,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload)).toString('base64url');
  const sig = crypto.createHmac('sha256', TOKEN_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyToken(token: string): TokenPayload | null {
  try {
    const [encoded, sig] = token.split('.');
    if (!encoded || !sig) return null;
    const expectedSig = crypto.createHmac('sha256', TOKEN_SECRET).update(encoded).digest('base64url');
    if (!safeCompareStrings(sig, expectedSig)) return null;
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as TokenPayload;
    if (!parsed.exp || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

interface AuthedRequest extends Request {
  auth?: TokenPayload;
}

function extractBearer(req: Request): TokenPayload | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  return verifyToken(header.slice(7).trim());
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction): void {
  const auth = extractBearer(req);
  if (!auth || auth.role !== 'super_admin') {
    res.status(401).json({ error: 'Administration authentication required.' });
    return;
  }
  req.auth = auth;
  next();
}

function requireCustomer(req: AuthedRequest, res: Response, next: NextFunction): void {
  const auth = extractBearer(req);
  if (!auth || (auth.role !== 'customer' && auth.role !== 'super_admin')) {
    res.status(401).json({ error: 'Account sign-in required.' });
    return;
  }
  req.auth = auth;
  next();
}

function requireGuttiansSync(req: Request, res: Response, next: NextFunction): void {
  const secret = process.env.GUTTIANS_SYNC_SECRET?.trim() || '';
  if (!secret) {
    res.status(503).json({ error: 'GUTTIANS_SYNC_SECRET is not configured on the server.' });
    return;
  }
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Missing Authorization: Bearer <token> header.' });
    return;
  }
  const token = authHeader.slice(7).trim();
  if (!token || !safeCompareStrings(token, secret)) {
    res.status(401).json({ error: 'Invalid sync token.' });
    return;
  }
  next();
}

function detectImageType(buffer: Buffer): { mime: string; ext: string } | null {
  if (buffer.length < 12) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mime: 'image/jpeg', ext: 'jpg' };
  }
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { mime: 'image/png', ext: 'png' };
  }
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { mime: 'image/webp', ext: 'webp' };
  }
  if (buffer.subarray(0, 4).toString('ascii') === 'GIF8') {
    return { mime: 'image/gif', ext: 'gif' };
  }
  // AVIF / HEIF ftyp box check
  if (buffer.subarray(4, 8).toString('ascii') === 'ftyp') {
    const brand = buffer.subarray(8, 12).toString('ascii');
    if (brand === 'avif' || brand === 'avis') {
      return { mime: 'image/avif', ext: 'avif' };
    }
  }
  return null;
}

async function persistUploadBinary(filename: string, mime: string, buffer: Buffer): Promise<void> {
  ensureDirs();
  const resolved = path.resolve(UPLOADS_DIR, filename);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep)) return;
  fs.writeFileSync(resolved, buffer);
  if (pgPool) {
    await pgPool
      .query(
        `INSERT INTO guttians_uploads (filename, mime, data_base64)
         VALUES ($1, $2, $3)
         ON CONFLICT (filename) DO UPDATE SET mime = EXCLUDED.mime, data_base64 = EXCLUDED.data_base64`,
        [filename, mime, buffer.toString('base64')]
      )
      .catch(() => {});
  }
}

async function saveImageWithOptimizedVariants(
  baseName: string,
  buffer: Buffer,
  detected: { mime: string; ext: string },
  urlPrefix: '/uploads' | '/api/uploads'
): Promise<{ url: string; webpUrl?: string; avifUrl?: string }> {
  const uniquePrefix = `${baseName}_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
  const mainName = `${uniquePrefix}.${detected.ext}`;
  await persistUploadBinary(mainName, detected.mime, buffer);

  let webpUrl: string | undefined;
  let avifUrl: string | undefined;

  if (detected.ext !== 'gif') {
    try {
      const pipeline = sharp(buffer).rotate();
      const webpBuf = await pipeline.clone().resize({ width: 1600, withoutEnlargement: true }).webp({ quality: 84 }).toBuffer();
      const webpName = `${uniquePrefix}.webp`;
      await persistUploadBinary(webpName, 'image/webp', webpBuf);
      webpUrl = `${urlPrefix}/${webpName}`;

      const avifBuf = await pipeline.clone().resize({ width: 1600, withoutEnlargement: true }).avif({ quality: 68 }).toBuffer();
      const avifName = `${uniquePrefix}.avif`;
      await persistUploadBinary(avifName, 'image/avif', avifBuf);
      avifUrl = `${urlPrefix}/${avifName}`;
    } catch {
      // If optimization fails on unusual input, fallback cleanly to the validated original file
    }
  }

  return {
    url: `${urlPrefix}/${mainName}`,
    ...(webpUrl ? { webpUrl } : {}),
    ...(avifUrl ? { avifUrl } : {}),
  };
}

const STANDARD_SIZES: SizeCode[] = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];

function normalizeSizeCode(raw: unknown): SizeCode | null {
  if (typeof raw !== 'string') return null;
  const s = raw.trim().toUpperCase();
  if ((STANDARD_SIZES as string[]).includes(s)) return s as SizeCode;
  if (s === 'EXTRA SMALL' || s === 'X-SMALL') return 'XS';
  if (s === 'SMALL') return 'S';
  if (s === 'MEDIUM') return 'M';
  if (s === 'LARGE') return 'L';
  if (s === 'EXTRA LARGE' || s === 'X-LARGE') return 'XL';
  if (s === '2XL' || s === 'XX-LARGE' || s === 'EXTRA EXTRA LARGE') return 'XXL';
  return null;
}

const COLOR_HEX_MAP: Record<string, string> = {
  black: '#0A0A0A',
  siyah: '#0A0A0A',
  noir: '#0A0A0A',
  ivory: '#F6F6F6',
  white: '#FFFFFF',
  beyaz: '#FFFFFF',
  cream: '#ECECEC',
  ekru: '#ECECEC',
  beige: '#D4D4D4',
  bej: '#D4D4D4',
  sand: '#BFBFBF',
  taupe: '#8A8A8A',
  brown: '#404040',
  kahverengi: '#404040',
  espresso: '#262626',
  navy: '#1F2937',
  lacivert: '#1F2937',
  burgundy: '#4A1D24',
  bordo: '#4A1D24',
  olive: '#4B5340',
  haki: '#4B5340',
  grey: '#737373',
  gray: '#737373',
  gri: '#737373',
};

function stripBasicHtml(input: unknown): string {
  if (typeof input !== 'string') return '';
  return input
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|h[1-6])>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function normalizeImportedImages(rawImages: unknown): string[] {
  if (!Array.isArray(rawImages)) return [];
  const out: string[] = [];
  for (const item of rawImages) {
    let candidate = '';
    if (typeof item === 'string') {
      candidate = item;
    } else if (item && typeof item === 'object') {
      const obj = item as Record<string, unknown>;
      candidate = String(obj.url || obj.src || obj.image || '');
    }
    const clean = sanitizeUrl(candidate);
    if (clean && !out.includes(clean)) {
      out.push(clean);
    }
  }
  return out;
}

function parseImportedVariants(rawVariants: unknown) {
  const sizesSet = new Set<SizeCode>();
  const stockBySize: Partial<Record<SizeCode, number>> = {};
  const colorsMap = new Map<string, string>();
  let fallbackPrice = NaN;
  let unmappedTotalQty = 0;

  if (Array.isArray(rawVariants)) {
    for (const v of rawVariants) {
      if (!v || typeof v !== 'object') continue;
      const variant = v as Record<string, unknown>;
      const opts = (variant.options && typeof variant.options === 'object' ? variant.options : {}) as Record<
        string,
        unknown
      >;

      if (!Number.isFinite(fallbackPrice)) {
        const vp = parseUsdAmount(variant.price);
        if (Number.isFinite(vp) && vp > 0) fallbackPrice = vp;
      }

      const rawQty =
        variant.stock ?? variant.quantity ?? variant.inventory ?? variant.inventoryQuantity ?? variant.qty ?? 10;
      const qty = Math.max(0, Math.floor(Number.isFinite(Number(rawQty)) ? Number(rawQty) : 10));

      const sizeCandidate =
        variant.size ?? opts.Size ?? opts.size ?? opts.Beden ?? variant.option1 ?? variant.title;
      const matchedSize = normalizeSizeCode(sizeCandidate) ?? normalizeSizeCode(variant.option2);

      if (matchedSize) {
        sizesSet.add(matchedSize);
        stockBySize[matchedSize] = (stockBySize[matchedSize] ?? 0) + qty;
      } else {
        unmappedTotalQty += qty;
      }

      const colorCandidate =
        variant.color ?? opts.Color ?? opts.color ?? opts.Renk ?? variant.option2 ?? variant.option1;
      if (typeof colorCandidate === 'string') {
        const trimmedColor = colorCandidate.trim();
        if (trimmedColor && !normalizeSizeCode(trimmedColor) && trimmedColor.toLowerCase() !== 'default title') {
          const hex =
            typeof variant.hex === 'string' && /^#[0-9a-fA-F]{6}$/.test(variant.hex)
              ? variant.hex
              : COLOR_HEX_MAP[trimmedColor.toLowerCase()] || '#0A0A0A';
          colorsMap.set(trimmedColor, hex);
        }
      }
    }
  }

  let sizes = Array.from(sizesSet);
  if (sizes.length === 0) {
    sizes = ['XS', 'S', 'M', 'L', 'XL'];
    const defaultPerSize = unmappedTotalQty > 0 ? Math.max(1, Math.ceil(unmappedTotalQty / sizes.length)) : 10;
    for (const s of sizes) {
      stockBySize[s] = defaultPerSize;
    }
  }

  const totalStock = Object.values(stockBySize).reduce((sum, n) => sum + (n || 0), 0);
  const colors =
    colorsMap.size > 0
      ? Array.from(colorsMap.entries()).map(([name, hex]) => ({ name, hex }))
      : [{ name: 'Black', hex: '#0A0A0A' }];

  return { sizes, colors, stockBySize, totalStock, fallbackPrice };
}

function sanitizeUrl(url: unknown): string {
  if (typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/')) return trimmed;
  if (/^data:image\/(?:jpeg|png|webp|avif);base64,[A-Za-z0-9+/=]+$/.test(trimmed) && trimmed.length <= 7_500_000) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return '';
  }
  return '';
}

function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || `item-${Date.now()}`
  );
}

function isValidEmail(email: unknown): email is string {
  return typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

function parseUsdAmount(value: unknown): number {
  if (typeof value === 'number') {
    return Number.isFinite(value) && value > 0 ? Math.round(value * 100) / 100 : NaN;
  }
  if (typeof value === 'string') {
    const normalized = value.trim().replace(/\s+/g, '').replace(',', '.');
    const parsed = Number(normalized);
    return Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed * 100) / 100 : NaN;
  }
  return NaN;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function getBaseUrl(req: Request): string {
  if (process.env.SITE_URL && process.env.SITE_URL.startsWith('http')) {
    return process.env.SITE_URL.replace(/\/+$/, '');
  }
  if (process.env.APP_URL && process.env.APP_URL !== 'MY_APP_URL') {
    return process.env.APP_URL.replace(/\/+$/, '');
  }
  const proto = (req.headers['x-forwarded-proto'] as string) || req.protocol || 'https';
  const host = (req.headers['x-forwarded-host'] as string) || req.get('host') || `localhost:${PORT}`;
  return `${proto}://${host}`;
}

function getPaytrConfig() {
  const merchantId = process.env.PAYTR_MERCHANT_ID?.trim() || '';
  const merchantKey = process.env.PAYTR_MERCHANT_KEY?.trim() || '';
  const merchantSalt = process.env.PAYTR_MERCHANT_SALT?.trim() || '';
  const testMode = process.env.PAYTR_TEST_MODE === '1' ? '1' : '0';
  return {
    merchantId,
    merchantKey,
    merchantSalt,
    testMode,
    configured: Boolean(merchantId && merchantKey && merchantSalt),
  };
}

function detectSuggestedCountry(req: Request): string {
  const headerCode =
    (req.headers['cf-ipcountry'] as string) ||
    (req.headers['x-vercel-ip-country'] as string) ||
    (req.headers['x-country-code'] as string) ||
    '';
  const upper = headerCode.trim().toUpperCase();
  if (upper && upper !== 'XX' && db.countries.some((c) => c.code === upper)) {
    return upper;
  }
  const acceptLang = String(req.headers['accept-language'] || '').toLowerCase();
  const regionMatch = /[-_]([a-z]{2})\b/.exec(acceptLang);
  if (regionMatch) {
    const code = regionMatch[1].toUpperCase();
    if (db.countries.some((c) => c.code === code)) return code;
  }
  return 'US';
}

function isBannerCurrentlyScheduled(b: BannerItem): boolean {
  if (!b.active) return false;
  const now = Date.now();
  if (b.startsAt && Number.isFinite(Date.parse(b.startsAt)) && Date.parse(b.startsAt) > now) return false;
  if (b.endsAt && Number.isFinite(Date.parse(b.endsAt)) && Date.parse(b.endsAt) < now) return false;
  return true;
}

function computeAnalyticsSummary() {
  const paidOrders = db.orders.filter((o) => o.paymentStatus === 'paid');
  const totalSalesUsd = paidOrders.reduce((s, o) => s + (o.total || 0), 0);
  const totalShippingUsd = paidOrders.reduce((s, o) => s + (o.shippingCost || 0), 0);
  const totalTaxUsd = paidOrders.reduce((s, o) => s + ((o.taxAmount || 0) + (o.dutyAmount || 0)), 0);
  const returnedCount = db.orders.filter((o) => o.status === 'returned' || o.status === 'cancelled').length;

  const byCountry: Record<string, { countryCode: string; countryName: string; orders: number; salesUsd: number }> = {};
  const byCurrency: Record<string, { currency: string; orders: number; displayVolume: number; usdVolume: number }> = {};
  const productPerf: Record<string, { productId: string; name: string; units: number; salesUsd: number }> = {};

  for (const ord of paidOrders) {
    const cCode = ord.countryCode || ord.customer.countryCode || 'US';
    const cObj = db.countries.find((c) => c.code === cCode);
    const cName = ord.customer.countryName || cObj?.name || cCode;

    if (!byCountry[cCode]) {
      byCountry[cCode] = { countryCode: cCode, countryName: cName, orders: 0, salesUsd: 0 };
    }
    byCountry[cCode].orders += 1;
    byCountry[cCode].salesUsd = Math.round((byCountry[cCode].salesUsd + ord.total) * 100) / 100;

    const dispCurr = ord.displayCurrency || 'USD';
    const dispVal = ord.displayTotal ?? ord.total;
    if (!byCurrency[dispCurr]) {
      byCurrency[dispCurr] = { currency: dispCurr, orders: 0, displayVolume: 0, usdVolume: 0 };
    }
    byCurrency[dispCurr].orders += 1;
    byCurrency[dispCurr].displayVolume = Math.round((byCurrency[dispCurr].displayVolume + dispVal) * 100) / 100;
    byCurrency[dispCurr].usdVolume = Math.round((byCurrency[dispCurr].usdVolume + ord.total) * 100) / 100;

    for (const item of ord.items) {
      if (!productPerf[item.productId]) {
        productPerf[item.productId] = { productId: item.productId, name: item.name, units: 0, salesUsd: 0 };
      }
      productPerf[item.productId].units += item.quantity;
      productPerf[item.productId].salesUsd =
        Math.round((productPerf[item.productId].salesUsd + item.price * item.quantity) * 100) / 100;
    }
  }

  const checkoutAttempts = Math.max(db.checkoutSessionsCount, db.orders.length);
  const conversionRate = checkoutAttempts > 0 ? Number(((paidOrders.length / checkoutAttempts) * 100).toFixed(1)) : 0;
  const returnRate = db.orders.length > 0 ? Number(((returnedCount / db.orders.length) * 100).toFixed(1)) : 0;

  return {
    totalSalesUsd: Math.round(totalSalesUsd * 100) / 100,
    paidOrdersCount: paidOrders.length,
    totalOrdersCount: db.orders.length,
    totalShippingUsd: Math.round(totalShippingUsd * 100) / 100,
    totalTaxUsd: Math.round(totalTaxUsd * 100) / 100,
    conversionRate,
    returnRate,
    salesByCountry: Object.values(byCountry).sort((a, b) => b.salesUsd - a.salesUsd),
    salesByCurrency: Object.values(byCurrency).sort((a, b) => b.usdVolume - a.usdVolume),
    topProducts: Object.values(productPerf).sort((a, b) => b.salesUsd - a.salesUsd).slice(0, 10),
  };
}

async function triggerBackInStockAlerts(product: Product, previousStock: Partial<Record<SizeCode, number>>) {
  const pending = db.stockAlerts.filter((a) => !a.notified && a.productId === product.id);
  if (pending.length === 0) return;
  let updated = false;
  for (const alert of pending) {
    const prevQty = previousStock[alert.size] ?? 0;
    const nextQty = product.stockBySize[alert.size] ?? 0;
    if (prevQty <= 0 && nextQty > 0) {
      const log = await dispatchAutomatedEmail({
        templates: db.emailTemplates,
        key: 'stock_alert',
        to: alert.email,
        lang: alert.lang || 'en',
        vars: {
          productName: product.name,
          size: alert.size,
        },
      });
      recordEmailLog(log);
      alert.notified = true;
      updated = true;
    }
  }
  if (updated) saveStore(db);
}

const adminLoginLimiter = createRateLimiter(15 * 60 * 1000, 10);
const resetLimiter = createRateLimiter(15 * 60 * 1000, 6);
const customerAuthLimiter = createRateLimiter(15 * 60 * 1000, 20);
const publicFormLimiter = createRateLimiter(10 * 60 * 1000, 30);

async function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '25mb' }));
  app.use(express.urlencoded({ extended: true, limit: '2mb' }));

  // Ensure live FX runs automatically without blocking startup
  const ensureFreshFx = async (force = false) => {
    const refreshed = await refreshLiveExchangeRates(db.fx, force);
    if (refreshed !== db.fx) {
      db.fx = refreshed;
      saveStore(db);
    }
  };

  // Serve uploaded images safely at both /uploads/:filename and /api/uploads/:filename
  const serveUploadedImage = async (req: Request, res: Response, next: NextFunction) => {
    const filename = path.basename(req.params.filename || '');
    if (!filename || !/^[a-zA-Z0-9._-]+$/.test(filename)) {
      res.status(400).send('Invalid filename');
      return;
    }
    const resolved = path.resolve(UPLOADS_DIR, filename);
    if (!resolved.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(400).send('Invalid path');
      return;
    }
    if (fs.existsSync(resolved)) {
      next();
      return;
    }
    if (pgPool) {
      try {
        const result = await pgPool.query<{ mime: string; data_base64: string }>(
          `SELECT mime, data_base64 FROM guttians_uploads WHERE filename = $1 LIMIT 1`,
          [filename]
        );
        const row = result.rows[0];
        if (row) {
          const buffer = Buffer.from(row.data_base64, 'base64');
          ensureDirs();
          fs.writeFileSync(resolved, buffer);
          res.setHeader('Content-Type', row.mime);
          res.setHeader('Cache-Control', 'public, max-age=31536000');
          res.send(buffer);
          return;
        }
      } catch {
        // fall through to 404
      }
    }
    res.status(404).send('Image not found');
  };

  app.get('/uploads/:filename', serveUploadedImage);
  app.use('/uploads', express.static(UPLOADS_DIR));
  app.get('/api/uploads/:filename', serveUploadedImage);
  app.use('/api/uploads', express.static(UPLOADS_DIR));

  // CORS support for Guttians Product Importer & Chrome Extension requests
  app.use('/api/guttians', (req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, OPTIONS');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  // Guttians Product Importer Receiver API (Preserved & enhanced with sharp variants + rich HTML sanitization)
  app.get('/api/guttians/health', requireGuttiansSync, (_req, res) => {
    res.status(200).json({
      status: 'ok',
      storeName: db.settings.storeName || 'GUTTIANS',
    });
  });

  app.post('/api/guttians/uploads', requireGuttiansSync, async (req, res) => {
    const rawFilename = typeof req.body?.filename === 'string' ? req.body.filename : 'product-image.jpg';
    const rawBase64 = typeof req.body?.base64 === 'string' ? req.body.base64.trim() : '';

    if (!rawBase64) {
      res.status(400).json({ error: 'base64 image payload is required.' });
      return;
    }

    const dataUrlMatch = /^data:image\/[a-zA-Z0-9.+-]+;base64,(.+)$/.exec(rawBase64);
    const base64Clean = (dataUrlMatch ? dataUrlMatch[1] : rawBase64).replace(/\s+/g, '');

    if (!/^[A-Za-z0-9+/=]+$/.test(base64Clean)) {
      res.status(400).json({ error: 'Invalid base64 image string.' });
      return;
    }

    const buffer = Buffer.from(base64Clean, 'base64');
    if (buffer.length === 0 || buffer.length > 10 * 1024 * 1024) {
      res.status(413).json({ error: 'Image must be between 1 byte and 10MB.' });
      return;
    }

    const detected = detectImageType(buffer);
    if (!detected) {
      res.status(400).json({ error: 'Invalid image bytes: only JPEG, PNG, WebP, AVIF, or GIF are supported.' });
      return;
    }

    const safeBase =
      path
        .basename(rawFilename, path.extname(rawFilename))
        .toLowerCase()
        .replace(/[^a-z0-9_-]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 40) || 'image';

    const saved = await saveImageWithOptimizedVariants(safeBase, buffer, detected, '/api/uploads');
    res.status(201).json(saved);
  });

  app.post('/api/guttians/products', requireGuttiansSync, async (req, res) => {
    const body = req.body as Record<string, unknown>;
    const title =
      (typeof body?.title === 'string' && body.title.trim()) ||
      (typeof body?.name === 'string' && body.name.trim()) ||
      '';

    if (!title) {
      res.status(400).json({ error: 'Product title is required.' });
      return;
    }

    const variantSummary = parseImportedVariants(body?.variants);
    const parsedTopPrice = parseUsdAmount(body?.price);
    const price =
      Number.isFinite(parsedTopPrice) && parsedTopPrice > 0
        ? parsedTopPrice
        : Number.isFinite(variantSummary.fallbackPrice) && variantSummary.fallbackPrice > 0
        ? variantSummary.fallbackPrice
        : NaN;

    if (!Number.isFinite(price) || price <= 0) {
      res.status(400).json({ error: 'A valid positive product price is required.' });
      return;
    }

    const compareAtParsed = parseUsdAmount(body?.compareAtPrice);
    const shortDesc = stripBasicHtml(body?.shortDescription);
    const fullDesc = stripBasicHtml(body?.description);
    const description =
      fullDesc && shortDesc && !fullDesc.includes(shortDesc)
        ? `${shortDesc}\n\n${fullDesc}`
        : fullDesc || shortDesc || '';
    const descriptionHtml =
      typeof body?.description === 'string' && /<[a-z][\s\S]*>/i.test(body.description)
        ? sanitizeRichHtml(body.description)
        : undefined;

    const category =
      (typeof body?.category === 'string' && body.category.trim()) ||
      (typeof body?.productType === 'string' && body.productType.trim()) ||
      'Dresses';
    const subcategory = (typeof body?.productType === 'string' && body.productType.trim()) || category;
    const collection = (typeof body?.collection === 'string' && body.collection.trim()) || 'Civilization I';
    const brand = (typeof body?.brand === 'string' && body.brand.trim()) || 'GUTTIANS';
    const sku = typeof body?.sku === 'string' ? body.sku.trim() : '';

    const rawTags = Array.isArray(body?.tags)
      ? body.tags.map((t) => String(t).trim()).filter(Boolean)
      : typeof body?.tags === 'string'
      ? body.tags
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean)
      : [];

    const images = normalizeImportedImages(body?.images);
    const finalImages =
      images.length > 0 ? images : ['/src/assets/images/lookbook_draped_dress_1796155629943.jpg'];

    const rawStatus = typeof body?.status === 'string' ? body.status.trim().toLowerCase() : 'active';
    const status: Product['status'] =
      rawStatus === 'draft' || rawStatus === 'inactive'
        ? 'draft'
        : rawStatus === 'archived'
        ? 'archived'
        : 'active';

    const id = `prod_${crypto.randomBytes(5).toString('hex')}`;
    const slug = `${slugify(title)}-${crypto.randomBytes(2).toString('hex')}`;

    const product: Product = {
      id,
      slug,
      name: title,
      price,
      category,
      subcategory,
      collection,
      style: brand || 'Minimalist',
      description,
      ...(descriptionHtml ? { descriptionHtml } : {}),
      composition: '100% Natural Fibres',
      careInstructions: 'Specialist dry clean only.',
      modelMeasurements: '',
      garmentMeasurements: '',
      sizes: variantSummary.sizes,
      colors: variantSummary.colors,
      images: finalImages,
      stockBySize: variantSummary.stockBySize,
      totalStock: variantSummary.totalStock,
      status,
      isNewArrival: true,
      isFeatured: false,
      isBestseller: false,
      tags: rawTags,
      ...(sku ? { sku } : {}),
      ...(brand ? { brand } : {}),
      ...(Number.isFinite(compareAtParsed) && compareAtParsed > 0 ? { compareAtPrice: compareAtParsed } : {}),
      createdAt: new Date().toISOString(),
    };

    db.products.unshift(product);
    saveStore(db);

    if (pgPool) {
      await pgPool
        .query(
          `INSERT INTO guttians_sync_products (id, slug, sku, title, payload, images, variants, updated_at)
           VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7::jsonb, NOW())
           ON CONFLICT (id) DO UPDATE SET
             slug = EXCLUDED.slug,
             sku = EXCLUDED.sku,
             title = EXCLUDED.title,
             payload = EXCLUDED.payload,
             images = EXCLUDED.images,
             variants = EXCLUDED.variants,
             updated_at = NOW()`,
          [
            product.id,
            product.slug,
            sku || null,
            product.name,
            JSON.stringify(product),
            JSON.stringify(finalImages),
            JSON.stringify(Array.isArray(body?.variants) ? body.variants : []),
          ]
        )
        .catch((err) => console.error('PostgreSQL sync product insert error:', err));
    }

    res.status(201).json({ id: product.id, url: `/products/${product.slug}` });
  });

  app.put('/api/guttians/products/:id', requireGuttiansSync, async (req, res) => {
    const paramId = req.params.id;
    const idx = db.products.findIndex((p) => p.id === paramId || p.slug === paramId);
    if (idx === -1) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }

    const existing = db.products[idx];
    const body = req.body as Record<string, unknown>;

    const nextTitle =
      (typeof body?.title === 'string' && body.title.trim()) ||
      (typeof body?.name === 'string' && body.name.trim()) ||
      existing.name;

    const hasVariants = Array.isArray(body?.variants) && body.variants.length > 0;
    const variantSummary = hasVariants ? parseImportedVariants(body.variants) : null;

    const parsedTopPrice = parseUsdAmount(body?.price);
    const nextPrice =
      Number.isFinite(parsedTopPrice) && parsedTopPrice > 0
        ? parsedTopPrice
        : variantSummary && Number.isFinite(variantSummary.fallbackPrice) && variantSummary.fallbackPrice > 0
        ? variantSummary.fallbackPrice
        : existing.price;

    const compareAtParsed = parseUsdAmount(body?.compareAtPrice);
    const shortDesc = stripBasicHtml(body?.shortDescription);
    const fullDesc = stripBasicHtml(body?.description);
    const nextDescription =
      fullDesc || shortDesc
        ? fullDesc && shortDesc && !fullDesc.includes(shortDesc)
          ? `${shortDesc}\n\n${fullDesc}`
          : fullDesc || shortDesc
        : existing.description;
    const nextDescriptionHtml =
      typeof body?.description === 'string' && /<[a-z][\s\S]*>/i.test(body.description)
        ? sanitizeRichHtml(body.description)
        : existing.descriptionHtml;

    const nextImages = normalizeImportedImages(body?.images);
    const rawTags = Array.isArray(body?.tags)
      ? body.tags.map((t) => String(t).trim()).filter(Boolean)
      : typeof body?.tags === 'string'
      ? body.tags
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean)
      : existing.tags;

    const rawStatus = typeof body?.status === 'string' ? body.status.trim().toLowerCase() : existing.status;
    const nextStatus: Product['status'] =
      rawStatus === 'draft' || rawStatus === 'inactive'
        ? 'draft'
        : rawStatus === 'archived'
        ? 'archived'
        : rawStatus === 'active' || rawStatus === 'published'
        ? 'active'
        : existing.status;

    const nextCategory =
      typeof body?.category === 'string' && body.category.trim() ? body.category.trim() : existing.category;
    const nextSubcategory =
      typeof body?.productType === 'string' && body.productType.trim()
        ? body.productType.trim()
        : existing.subcategory;
    const nextCollection =
      typeof body?.collection === 'string' && body.collection.trim()
        ? body.collection.trim()
        : existing.collection;
    const nextBrand =
      typeof body?.brand === 'string' && body.brand.trim() ? body.brand.trim() : existing.brand;
    const nextSku = typeof body?.sku === 'string' ? body.sku.trim() : existing.sku;

    const updated: Product = {
      ...existing,
      name: nextTitle,
      price: nextPrice,
      category: nextCategory,
      subcategory: nextSubcategory,
      collection: nextCollection,
      style: nextBrand || existing.style,
      description: nextDescription,
      ...(nextDescriptionHtml ? { descriptionHtml: nextDescriptionHtml } : {}),
      sizes: variantSummary ? variantSummary.sizes : existing.sizes,
      colors: variantSummary ? variantSummary.colors : existing.colors,
      images: nextImages.length > 0 ? nextImages : existing.images,
      stockBySize: variantSummary ? variantSummary.stockBySize : existing.stockBySize,
      totalStock: variantSummary ? variantSummary.totalStock : existing.totalStock,
      status: nextStatus,
      tags: rawTags,
      ...(nextSku ? { sku: nextSku } : {}),
      ...(nextBrand ? { brand: nextBrand } : {}),
      ...(Number.isFinite(compareAtParsed) && compareAtParsed > 0
        ? { compareAtPrice: compareAtParsed }
        : existing.compareAtPrice
        ? { compareAtPrice: existing.compareAtPrice }
        : {}),
    };

    db.products[idx] = updated;
    saveStore(db);

    if (pgPool) {
      await pgPool
        .query(
          `INSERT INTO guttians_sync_products (id, slug, sku, title, payload, images, variants, updated_at)
           VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7::jsonb, NOW())
           ON CONFLICT (id) DO UPDATE SET
             slug = EXCLUDED.slug,
             sku = EXCLUDED.sku,
             title = EXCLUDED.title,
             payload = EXCLUDED.payload,
             images = EXCLUDED.images,
             variants = EXCLUDED.variants,
             updated_at = NOW()`,
          [
            updated.id,
            updated.slug,
            nextSku || null,
            updated.name,
            JSON.stringify(updated),
            JSON.stringify(updated.images),
            JSON.stringify(Array.isArray(body?.variants) ? body.variants : []),
          ]
        )
        .catch((err) => console.error('PostgreSQL sync product update error:', err));
    }

    await triggerBackInStockAlerts(updated, existing.stockBySize);
    res.status(200).json({ id: updated.id, url: `/products/${updated.slug}` });
  });

  // Healthcheck
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', store: db.settings.storeName, fxStatus: db.fx.status });
  });

  // Public Storefront Data (triggers background FX sync when stale without revealing admin internals)
  app.get('/api/store', async (req, res) => {
    await ensureFreshFx(false).catch(() => {});
    const activeProducts = db.products.filter((p) => p.status === 'active');
    const activeAnnouncements = db.announcements
      .filter((a) => a.active)
      .sort((a, b) => a.order - b.order);
    const activeBanners = db.banners
      .filter(isBannerCurrentlyScheduled)
      .sort((a, b) => a.order - b.order);
    const approvedReviews = db.reviews.filter((r) => r.approved);

    const { adminRouteSlug: _omitAdminSlug, ...publicSettings } = db.settings;

    res.json({
      products: activeProducts,
      categories: db.categories,
      collections: db.collections,
      homepage: db.homepage,
      pages: db.pages,
      settings: publicSettings,
      countries: db.countries,
      fx: db.fx,
      theme: db.theme,
      branding: db.branding,
      announcements: activeAnnouncements,
      banners: activeBanners,
      marketing: db.marketing,
      reviews: approvedReviews,
      translations: db.translations,
      suggestedCountryCode: detectSuggestedCountry(req),
    });
  });

  // Public Product Reviews
  app.post('/api/products/:id/reviews', (req, res) => {
    const ip = getClientIp(req);
    if (!publicFormLimiter.check(`rev_${ip}`).allowed) {
      res.status(429).json({ error: 'Too many review submissions. Please try again shortly.' });
      return;
    }
    const product = db.products.find((p) => p.id === req.params.id && p.status === 'active');
    if (!product) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    const authorName = typeof req.body?.authorName === 'string' ? req.body.authorName.trim() : '';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const rating = Math.round(Number(req.body?.rating));
    const comment = typeof req.body?.comment === 'string' ? req.body.comment.trim() : '';
    const countryCode = typeof req.body?.countryCode === 'string' ? req.body.countryCode.trim().toUpperCase() : 'US';

    if (!authorName || comment.length < 6 || !Number.isFinite(rating) || rating < 1 || rating > 5) {
      res.status(400).json({ error: 'Please provide your name, a 1-5 rating, and a comment (6+ characters).' });
      return;
    }

    const verifiedPurchase = email
      ? db.orders.some(
          (o) =>
            o.paymentStatus === 'paid' &&
            o.customer.email.toLowerCase() === email &&
            o.items.some((i) => i.productId === product.id)
        )
      : false;

    const review: ProductReview = {
      id: `rev_${crypto.randomBytes(5).toString('hex')}`,
      productId: product.id,
      authorName: authorName.slice(0, 80),
      rating,
      comment: comment.slice(0, 1200),
      countryCode,
      verifiedPurchase,
      approved: true,
      createdAt: new Date().toISOString(),
    };
    db.reviews.unshift(review);
    saveStore(db);
    res.status(201).json({ review });
  });

  // Back in stock alert subscription
  app.post('/api/stock-alerts', (req, res) => {
    const ip = getClientIp(req);
    if (!publicFormLimiter.check(`stk_${ip}`).allowed) {
      res.status(429).json({ error: 'Too many requests. Please wait a moment.' });
      return;
    }
    const productId = typeof req.body?.productId === 'string' ? req.body.productId : '';
    const size = normalizeSizeCode(req.body?.size);
    const email = req.body?.email;
    const lang = typeof req.body?.lang === 'string' ? req.body.lang : 'en';

    const product = db.products.find((p) => p.id === productId);
    if (!product || !size || !isValidEmail(email)) {
      res.status(400).json({ error: 'Valid product, size, and email address are required.' });
      return;
    }
    const cleanEmail = email.trim().toLowerCase();
    const existing = db.stockAlerts.find(
      (a) => a.productId === product.id && a.size === size && a.email === cleanEmail && !a.notified
    );
    if (existing) {
      res.json({ ok: true, alert: existing });
      return;
    }
    const alert: StockAlertRequest = {
      id: `stk_${crypto.randomBytes(5).toString('hex')}`,
      productId: product.id,
      productName: product.name,
      size,
      email: cleanEmail,
      lang,
      notified: false,
      createdAt: new Date().toISOString(),
    };
    db.stockAlerts.unshift(alert);
    saveStore(db);
    res.status(201).json({ ok: true, alert });
  });

  // Discount validation
  app.post('/api/discounts/validate', (req, res) => {
    const code = typeof req.body?.code === 'string' ? req.body.code.trim().toUpperCase() : '';
    if (!code) {
      res.status(400).json({ error: 'Please enter a code.' });
      return;
    }
    const found = db.discounts.find((d) => d.active && d.code.toUpperCase() === code);
    if (!found) {
      res.status(404).json({ error: 'This code is invalid or no longer active.' });
      return;
    }
    res.json({ discount: found });
  });

  // Newsletter subscription
  app.post('/api/newsletter', (req, res) => {
    const ip = getClientIp(req);
    if (!publicFormLimiter.check(`nl_${ip}`).allowed) {
      res.status(429).json({ error: 'Too many requests.' });
      return;
    }
    const rawEmail = req.body?.email;
    if (!isValidEmail(rawEmail)) {
      res.status(400).json({ error: 'Please provide a valid email address.' });
      return;
    }
    const normalized = rawEmail.trim().toLowerCase();
    const existing = db.newsletter.find((n) => n.email === normalized);
    if (existing) {
      res.json({ ok: true, message: 'You are already part of the GUTTIANS world.' });
      return;
    }
    db.newsletter.unshift({
      id: `sub_${crypto.randomBytes(6).toString('hex')}`,
      email: normalized,
      countryCode: typeof req.body?.countryCode === 'string' ? req.body.countryCode : undefined,
      lang: typeof req.body?.lang === 'string' ? req.body.lang : undefined,
      subscribedAt: new Date().toISOString(),
    });
    saveStore(db);
    res.status(201).json({ ok: true, message: 'Welcome to the world of GUTTIANS.' });
  });

  // Contact form inquiry
  app.post('/api/contact', (req, res) => {
    const ip = getClientIp(req);
    if (!publicFormLimiter.check(`ctc_${ip}`).allowed) {
      res.status(429).json({ error: 'Too many inquiries sent.' });
      return;
    }
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const email = req.body?.email;
    const subject = typeof req.body?.subject === 'string' ? req.body.subject.trim() : '';
    const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';

    if (!name || !isValidEmail(email) || !subject || message.length < 10) {
      res.status(400).json({ error: 'Please complete your name, valid email, subject, and message (10+ characters).' });
      return;
    }

    const inquiry: ContactInquiry = {
      id: `inq_${crypto.randomBytes(6).toString('hex')}`,
      name: name.slice(0, 120),
      email: email.trim().toLowerCase(),
      subject: subject.slice(0, 160),
      message: message.slice(0, 3000),
      createdAt: new Date().toISOString(),
      status: 'new',
    };
    db.inquiries.unshift(inquiry);
    saveStore(db);
    res.status(201).json({ ok: true, id: inquiry.id });
  });

  // Customer Auth (+ Welcome Email & Password Reset)
  app.post('/api/auth/register', async (req, res) => {
    const ip = getClientIp(req);
    if (!customerAuthLimiter.check(`creg_${ip}`).allowed) {
      res.status(429).json({ error: 'Too many attempts. Please wait a few minutes.' });
      return;
    }
    const firstName = typeof req.body?.firstName === 'string' ? req.body.firstName.trim() : '';
    const lastName = typeof req.body?.lastName === 'string' ? req.body.lastName.trim() : '';
    const email = req.body?.email;
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const lang = typeof req.body?.lang === 'string' ? req.body.lang : 'en';
    const countryCode = typeof req.body?.countryCode === 'string' ? req.body.countryCode : 'US';

    if (!firstName || !lastName || !isValidEmail(email) || password.length < 8) {
      res.status(400).json({ error: 'Provide first name, last name, valid email, and password (8+ characters).' });
      return;
    }
    const normalizedEmail = email.trim().toLowerCase();
    if (db.customers.some((c) => c.email === normalizedEmail)) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const { hash, salt } = hashPassword(password);
    const customer: StoredCustomer = {
      id: `cus_${crypto.randomBytes(6).toString('hex')}`,
      email: normalizedEmail,
      firstName: firstName.slice(0, 80),
      lastName: lastName.slice(0, 80),
      preferredCountry: countryCode,
      preferredLang: lang,
      createdAt: new Date().toISOString(),
      passwordHash: hash,
      salt,
    };
    db.customers.unshift(customer);

    const log = await dispatchAutomatedEmail({
      templates: db.emailTemplates,
      key: 'welcome',
      to: customer.email,
      lang,
      vars: { firstName: customer.firstName },
    });
    recordEmailLog(log);
    saveStore(db);

    const token = signToken({ sub: customer.id, email: customer.email, role: 'customer' });
    res.status(201).json({
      token,
      user: {
        id: customer.id,
        email: customer.email,
        firstName: customer.firstName,
        lastName: customer.lastName,
        role: 'customer',
      },
    });
  });

  app.post('/api/auth/login', (req, res) => {
    const ip = getClientIp(req);
    if (!customerAuthLimiter.check(`clog_${ip}`).allowed) {
      res.status(429).json({ error: 'Too many sign-in attempts. Try again later.' });
      return;
    }
    const email = req.body?.email;
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!isValidEmail(email) || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }
    const normalizedEmail = email.trim().toLowerCase();
    const customer = db.customers.find((c) => c.email === normalizedEmail);
    if (!customer || !verifyPassword(password, customer.passwordHash, customer.salt)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }
    const token = signToken({ sub: customer.id, email: customer.email, role: 'customer' });
    res.json({
      token,
      user: {
        id: customer.id,
        email: customer.email,
        firstName: customer.firstName,
        lastName: customer.lastName,
        role: 'customer',
      },
    });
  });

  app.post('/api/auth/reset-request', async (req, res) => {
    const ip = getClientIp(req);
    if (!resetLimiter.check(`crst_${ip}`).allowed) {
      res.status(429).json({ error: 'Too many reset requests. Please try again later.' });
      return;
    }
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const lang = typeof req.body?.lang === 'string' ? req.body.lang : 'en';
    const customer = db.customers.find((c) => c.email === email);
    if (customer) {
      const code = String(crypto.randomInt(100000, 999999));
      customer.resetCodeHash = crypto.createHash('sha256').update(code).digest('hex');
      customer.resetExpiresAt = Date.now() + 20 * 60 * 1000;
      const log = await dispatchAutomatedEmail({
        templates: db.emailTemplates,
        key: 'password_reset',
        to: customer.email,
        lang,
        vars: { resetToken: code },
      });
      recordEmailLog(log);
      saveStore(db);
    }
    res.json({ ok: true, message: 'If an account matches this email, a verification code has been issued.' });
  });

  app.post('/api/auth/reset-confirm', (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
    const customer = db.customers.find((c) => c.email === email);
    const codeHash = crypto.createHash('sha256').update(code).digest('hex');
    if (
      !customer ||
      !customer.resetCodeHash ||
      !customer.resetExpiresAt ||
      Date.now() > customer.resetExpiresAt ||
      !safeCompareStrings(codeHash, customer.resetCodeHash) ||
      newPassword.length < 8
    ) {
      res.status(400).json({ error: 'Invalid or expired reset code, or password under 8 characters.' });
      return;
    }
    const { hash, salt } = hashPassword(newPassword);
    customer.passwordHash = hash;
    customer.salt = salt;
    delete customer.resetCodeHash;
    delete customer.resetExpiresAt;
    saveStore(db);
    res.json({ ok: true });
  });

  app.get('/api/account/me', requireCustomer, (req: AuthedRequest, res) => {
    const email = req.auth!.email;
    const customer = db.customers.find((c) => c.email === email);
    const orders = db.orders.filter((o) => o.customer.email.toLowerCase() === email.toLowerCase());
    res.json({
      user: customer
        ? {
            id: customer.id,
            email: customer.email,
            firstName: customer.firstName,
            lastName: customer.lastName,
            role: req.auth!.role,
          }
        : { id: req.auth!.sub, email, firstName: 'GUTTIANS', lastName: 'Admin', role: req.auth!.role },
      orders,
    });
  });

  // Global Checkout Quote & Abandoned Cart Capture
  app.post('/api/checkout/quote', async (req, res) => {
    const countryCode = typeof req.body?.countryCode === 'string' ? req.body.countryCode : 'US';
    const shippingCountryCode = typeof req.body?.shippingCountryCode === 'string' ? req.body.shippingCountryCode : countryCode;
    const billingCountryCode = typeof req.body?.billingCountryCode === 'string' ? req.body.billingCountryCode : shippingCountryCode;
    const regionState = typeof req.body?.regionState === 'string' ? req.body.regionState : '';
    const postalCode = typeof req.body?.postalCode === 'string' ? req.body.postalCode : '';
    const shippingMethod = req.body?.shippingMethod === 'express' ? 'express' : 'standard';
    const discountCodeInput = typeof req.body?.discountCode === 'string' ? req.body.discountCode.trim().toUpperCase() : '';
    const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];

    const quoteItems = rawItems
      .map((raw: { productId?: string; quantity?: number }) => {
        const product = db.products.find((p) => p.id === raw?.productId && p.status === 'active');
        const qty = Number(raw?.quantity || 1);
        if (!product || !Number.isInteger(qty) || qty < 1) return null;
        return { product, quantity: qty };
      })
      .filter((x: { product: Product; quantity: number } | null): x is { product: Product; quantity: number } => Boolean(x));

    const foundDiscount = discountCodeInput
      ? db.discounts.find((d) => d.active && d.code.toUpperCase() === discountCodeInput) || null
      : null;

    const quote = await calculateCheckoutQuote({
      countryCode,
      shippingCountryCode,
      billingCountryCode,
      regionState,
      postalCode,
      shippingMethod,
      items: quoteItems,
      discount: foundDiscount,
      countries: db.countries,
      fx: db.fx,
    });

    res.json(quote);
  });

  app.post('/api/checkout/abandoned-cart', (req, res) => {
    const email = req.body?.email;
    const items = Array.isArray(req.body?.items) ? req.body.items : [];
    const countryCode = typeof req.body?.countryCode === 'string' ? req.body.countryCode.toUpperCase() : 'US';
    const lang = typeof req.body?.lang === 'string' ? req.body.lang : 'en';
    const displayCurrency = typeof req.body?.displayCurrency === 'string' ? req.body.displayCurrency : 'USD';
    const subtotalUsd = Number(req.body?.subtotalUsd || 0);

    if (!isValidEmail(email) || items.length === 0) {
      res.status(400).json({ ok: false });
      return;
    }

    const cleanEmail = email.trim().toLowerCase();
    const existing = db.abandonedCarts.find((c) => c.email === cleanEmail && !c.recovered);
    if (existing) {
      existing.countryCode = countryCode;
      existing.lang = lang;
      existing.displayCurrency = displayCurrency;
      existing.subtotalUsd = subtotalUsd;
      existing.items = items;
      existing.updatedAt = new Date().toISOString();
    } else {
      db.abandonedCarts.unshift({
        id: `abd_${crypto.randomBytes(5).toString('hex')}`,
        email: cleanEmail,
        countryCode,
        lang,
        displayCurrency,
        subtotalUsd,
        items,
        recovered: false,
        updatedAt: new Date().toISOString(),
      });
    }
    if (db.abandonedCarts.length > 300) db.abandonedCarts = db.abandonedCarts.slice(0, 300);
    saveStore(db);
    res.json({ ok: true });
  });

  // Checkout Config & PayTR USD Session Creation
  app.get('/api/checkout/config', (_req, res) => {
    const paytr = getPaytrConfig();
    res.json({
      provider: 'paytr',
      configured: paytr.configured,
      settlementCurrency: 'USD',
      currency: 'USD',
    });
  });

  app.post('/api/checkout/create-session', async (req, res) => {
    const paytr = getPaytrConfig();
    const customer = req.body?.customer as OrderCustomer | undefined;
    const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
    const shippingMethod = req.body?.shippingMethod === 'express' ? 'express' : 'standard';
    const discountCodeInput =
      typeof req.body?.discountCode === 'string' ? req.body.discountCode.trim().toUpperCase() : '';
    const lang = typeof req.body?.lang === 'string' ? req.body.lang : 'en';

    const selectedCountryCode = String(
      req.body?.countryCode || customer?.countryCode || 'US'
    ).trim().toUpperCase();
    const shippingCountryCode = String(customer?.countryCode || selectedCountryCode).trim().toUpperCase();
    const billingCountryCode = String(customer?.billingCountryCode || shippingCountryCode).trim().toUpperCase();

    // Strict server-side Israel commercial restriction check (selection, shipping, OR billing)
    if (selectedCountryCode === 'IL' || shippingCountryCode === 'IL' || billingCountryCode === 'IL') {
      res.status(403).json({
        code: 'RESTRICTED_COUNTRY_POLICY',
        error: ISRAEL_RESTRICTION_STATEMENT_TR,
      });
      return;
    }

    const postalClean = customer?.zip?.trim() || '';
    const isUs = shippingCountryCode === 'US';
    const usZipValid = /^\d{5}(-\d{4})?$/.test(postalClean);
    const intlPostalValid = postalClean.length >= 2 && postalClean.length <= 24;

    if (
      !customer ||
      !customer.firstName?.trim() ||
      !customer.lastName?.trim() ||
      !isValidEmail(customer.email) ||
      !customer.phone?.trim() ||
      !customer.street?.trim() ||
      !customer.city?.trim() ||
      (isUs && (!customer.state?.trim() || !usZipValid)) ||
      (!isUs && !intlPostalValid)
    ) {
      res.status(400).json({
        error: isUs
          ? 'Please complete all required United States shipping fields and a valid ZIP code.'
          : 'Please complete all required international shipping address, city, phone, and postal fields.',
      });
      return;
    }

    if (rawItems.length === 0) {
      res.status(400).json({ error: 'Your shopping bag is empty.' });
      return;
    }

    const verifiedItems: OrderItem[] = [];
    const quoteInputs: { product: Product; quantity: number }[] = [];

    for (const raw of rawItems) {
      const product = db.products.find((p) => p.id === raw.productId && p.status === 'active');
      const qty = Number(raw.quantity);
      const size = raw.size as SizeCode;
      if (!product || !Number.isInteger(qty) || qty < 1 || qty > 20 || !product.sizes.includes(size)) {
        res.status(400).json({ error: 'One or more items in your bag are unavailable or invalid.' });
        return;
      }
      const available = product.stockBySize[size] ?? 0;
      if (available < qty) {
        res.status(409).json({ error: `${product.name} (${size}) has insufficient stock (${available} remaining).` });
        return;
      }
      quoteInputs.push({ product, quantity: qty });
      verifiedItems.push({
        productId: product.id,
        name: product.name,
        slug: product.slug,
        image: product.images[0] || '',
        price: product.price,
        quantity: qty,
        size,
        color: typeof raw.color === 'string' && raw.color ? raw.color : product.colors[0]?.name || 'Default',
      });
    }

    const foundDiscount = discountCodeInput
      ? db.discounts.find((d) => d.active && d.code.toUpperCase() === discountCodeInput) || null
      : null;

    const quote = await calculateCheckoutQuote({
      countryCode: selectedCountryCode,
      shippingCountryCode,
      billingCountryCode,
      regionState: customer.state || '',
      postalCode: postalClean,
      shippingMethod,
      items: quoteInputs,
      discount: foundDiscount,
      countries: db.countries,
      fx: db.fx,
    });

    if (!quote.allowed) {
      res.status(quote.restrictedPolicy ? 403 : 400).json({
        code: quote.restrictedPolicy ? 'RESTRICTED_COUNTRY_POLICY' : 'CHECKOUT_RESTRICTED',
        error: quote.restrictionMessage || quote.warnings[0] || 'Checkout is not available for this destination.',
      });
      return;
    }

    db.checkoutSessionsCount += 1;

    if (!paytr.configured) {
      saveStore(db);
      res.status(503).json({
        code: 'PAYMENT_PROVIDER_UNCONFIGURED',
        error:
          'PayTR payment infrastructure is not configured yet. Set PAYTR_MERCHANT_ID, PAYTR_MERCHANT_KEY, and PAYTR_MERCHANT_SALT in environment secrets.',
      });
      return;
    }

    const baseUrl = getBaseUrl(req);
    const merchantOid = `GUT${Date.now()}${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const orderId = `ord_${crypto.randomBytes(6).toString('hex')}`;
    const userIp = getClientIp(req);

    const discountRatio = quote.subtotalUsd > 0 ? Math.max(0, (quote.subtotalUsd - quote.discountUsd) / quote.subtotalUsd) : 1;
    const basketEntries: [string, string, number][] = verifiedItems.map((item) => [
      `${item.name} (${item.color}, ${item.size})`,
      (item.price * discountRatio).toFixed(2),
      item.quantity,
    ]);
    if (quote.shippingUsd > 0) {
      basketEntries.push([
        `${quote.countryName} ${shippingMethod === 'express' ? 'Express' : 'Standard'} Shipping`,
        quote.shippingUsd.toFixed(2),
        1,
      ]);
    }
    if (!quote.taxIncludedInPrice && quote.taxUsd > 0) {
      basketEntries.push([`${quote.taxName}`, quote.taxUsd.toFixed(2), 1]);
    }
    if (quote.dutyUsd > 0) {
      basketEntries.push(['Import Duties', quote.dutyUsd.toFixed(2), 1]);
    }

    const finalUsd = Math.max(0.5, quote.totalUsd);
    const userBasket = Buffer.from(JSON.stringify(basketEntries)).toString('base64');
    const paymentAmount = String(Math.round(finalUsd * 100));
    const noInstallment = '0';
    const maxInstallment = '0';
    // STRICT RULE: Checkout & payment gateway ALWAYS settle in USD regardless of display currency
    const currency = 'USD';
    const testMode = paytr.testMode;

    const hashStr =
      paytr.merchantId +
      userIp +
      merchantOid +
      customer.email.trim().toLowerCase() +
      paymentAmount +
      userBasket +
      noInstallment +
      maxInstallment +
      currency +
      testMode;

    const paytrToken = crypto
      .createHmac('sha256', paytr.merchantKey)
      .update(hashStr + paytr.merchantSalt)
      .digest('base64');

    const params = new URLSearchParams({
      merchant_id: paytr.merchantId,
      user_ip: userIp,
      merchant_oid: merchantOid,
      email: customer.email.trim().toLowerCase(),
      payment_amount: paymentAmount,
      paytr_token: paytrToken,
      user_basket: userBasket,
      debug_on: testMode === '1' ? '1' : '0',
      no_installment: noInstallment,
      max_installment: maxInstallment,
      user_name: `${customer.firstName.trim()} ${customer.lastName.trim()}`,
      user_address: `${customer.street.trim()} ${customer.apartment || ''}, ${customer.city.trim()}, ${customer.state || ''} ${postalClean}, ${quote.countryName}`.trim(),
      user_phone: customer.phone.trim(),
      merchant_ok_url: `${baseUrl}/order-confirmation?oid=${encodeURIComponent(merchantOid)}&status=success`,
      merchant_fail_url: `${baseUrl}/checkout?cancelled=1`,
      timeout_limit: '30',
      currency,
      test_mode: testMode,
      lang: lang === 'tr' ? 'tr' : 'en',
    });

    try {
      const paytrRes = await fetch('https://www.paytr.com/odeme/api/get-token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: params.toString(),
      });
      const result = (await paytrRes.json()) as { status?: string; token?: string; reason?: string };

      if (!paytrRes.ok || result.status !== 'success' || !result.token) {
        recordErrorLog('/api/checkout/create-session', result.reason || 'PayTR token initialization failed');
        saveStore(db);
        res.status(502).json({
          error: result.reason || 'Unable to initialize PayTR checkout token.',
        });
        return;
      }

      const pendingOrder: OrderRecord = {
        id: orderId,
        orderNumber: merchantOid,
        createdAt: new Date().toISOString(),
        status: 'pending',
        paymentStatus: 'unpaid',
        stripeSessionId: result.token,
        carrierName: quote.selectedMethod?.carrier,
        customer: {
          ...customer,
          countryCode: quote.countryCode,
          countryName: quote.countryName,
          billingCountryCode,
          email: customer.email.trim().toLowerCase(),
        },
        countryCode: quote.countryCode,
        lang,
        shippingMethod,
        shippingCost: quote.shippingUsd,
        discountCode: foundDiscount?.code,
        discountAmount: quote.discountUsd,
        subtotal: quote.subtotalUsd,
        taxAmount: quote.taxUsd,
        dutyAmount: quote.dutyUsd,
        total: finalUsd,
        settlementCurrency: 'USD',
        displayCurrency: quote.displayCurrency,
        fxRateAtPurchase: quote.fxRate,
        displayTotal: quote.displayTotal,
        items: verifiedItems,
      };
      db.orders.unshift(pendingOrder);
      saveStore(db);

      res.json({
        iframeToken: result.token,
        iframeUrl: `https://www.paytr.com/odeme/guvenli/${result.token}`,
        orderNumber: merchantOid,
        settlementCurrency: 'USD',
        totalUsd: finalUsd,
        displayCurrency: quote.displayCurrency,
        displayTotal: quote.displayTotal,
      });
    } catch (err) {
      recordErrorLog('/api/checkout/create-session', err instanceof Error ? err.message : 'Network error');
      saveStore(db);
      res.status(502).json({ error: 'Failed to connect to PayTR payment gateway.' });
    }
  });

  // PayTR Server-to-Server Callback Notification
  app.post('/api/checkout/paytr-callback', async (req, res) => {
    const paytr = getPaytrConfig();
    if (!paytr.configured) {
      res.status(503).send('PAYTR NOT CONFIGURED');
      return;
    }

    const merchantOid = typeof req.body?.merchant_oid === 'string' ? req.body.merchant_oid : '';
    const status = typeof req.body?.status === 'string' ? req.body.status : '';
    const totalAmount = typeof req.body?.total_amount === 'string' ? req.body.total_amount : '';
    const incomingHash = typeof req.body?.hash === 'string' ? req.body.hash : '';

    if (!merchantOid || !status || !totalAmount || !incomingHash) {
      res.status(400).send('BAD REQUEST');
      return;
    }

    const expectedHash = crypto
      .createHmac('sha256', paytr.merchantKey)
      .update(merchantOid + paytr.merchantSalt + status + totalAmount)
      .digest('base64');

    if (!safeCompareStrings(incomingHash, expectedHash)) {
      res.status(403).send('PAYTR notification failed: bad hash');
      return;
    }

    const order = db.orders.find((o) => o.orderNumber === merchantOid);
    if (order) {
      if (status === 'success' && order.paymentStatus !== 'paid') {
        order.paymentStatus = 'paid';
        order.status = 'processing';
        for (const item of order.items) {
          const product = db.products.find((p) => p.id === item.productId);
          if (product) {
            const current = product.stockBySize[item.size] ?? 0;
            product.stockBySize[item.size] = Math.max(0, current - item.quantity);
            product.totalStock = Object.values(product.stockBySize).reduce((sum, n) => sum + (n || 0), 0);
          }
        }
        // Mark abandoned bag recovered if present
        const abd = db.abandonedCarts.find((c) => c.email === order.customer.email.toLowerCase() && !c.recovered);
        if (abd) abd.recovered = true;

        const log = await dispatchAutomatedEmail({
          templates: db.emailTemplates,
          key: 'order_confirmation',
          to: order.customer.email,
          lang: order.lang || 'en',
          vars: {
            firstName: order.customer.firstName,
            orderNumber: order.orderNumber,
            settlementTotal: `$${order.total.toFixed(2)} USD`,
            displayTotal: `${order.displayTotal ?? order.total} ${order.displayCurrency || 'USD'}`,
          },
        });
        recordEmailLog(log);
        saveStore(db);
      } else if (status !== 'success' && order.paymentStatus === 'unpaid') {
        order.status = 'cancelled';
        saveStore(db);
      }
    }

    res.status(200).type('text/plain').send('OK');
  });

  app.get('/api/checkout/verify-session', (req, res) => {
    const oid = typeof req.query.oid === 'string' ? req.query.oid.trim() : '';
    if (!oid) {
      res.status(400).json({ error: 'Missing order reference ID.' });
      return;
    }
    const order = db.orders.find((o) => o.orderNumber === oid);
    if (!order) {
      res.status(404).json({ error: 'Order record not found.' });
      return;
    }
    if (order.paymentStatus !== 'paid') {
      res.status(202).json({
        pending: true,
        order,
        error: 'Awaiting PayTR callback confirmation. Refresh momentarily if payment just completed.',
      });
      return;
    }
    res.json({ order });
  });

  // Admin Auth & Hardened Security Routes
  app.get('/api/admin/auth/status', (_req, res) => {
    const envPasscode = process.env.ADMIN_PASSCODE?.trim() || '';
    res.json({
      needsSetup: !db.adminCredential && !envPasscode,
      envOverride: Boolean(envPasscode),
      totpEnabled: Boolean(db.adminCredential?.totpEnabled),
    });
  });

  app.post('/api/admin/auth/setup', (req, res) => {
    const envPasscode = process.env.ADMIN_PASSCODE?.trim() || '';
    if (db.adminCredential || envPasscode) {
      res.status(403).json({ error: 'Administration account is already claimed.' });
      return;
    }
    const email = req.body?.email;
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!isValidEmail(email) || !isStrongAdminPassword(password)) {
      res.status(400).json({
        error: 'Provide a valid admin email and a strong password (10+ characters, uppercase, lowercase, and digit).',
      });
      return;
    }
    const { hash, salt } = hashPassword(password);
    db.adminCredential = {
      email: email.trim().toLowerCase(),
      passwordHash: hash,
      salt,
      role: 'super_admin',
      totpEnabled: false,
      createdAt: new Date().toISOString(),
    };
    recordAudit(db.adminCredential.email, 'admin_setup', 'adminCredential', getClientIp(req));
    saveStore(db);
    const token = signToken({ sub: 'admin_primary', email: db.adminCredential.email, role: 'super_admin' });
    res.status(201).json({
      token,
      admin: { email: db.adminCredential.email, role: 'super_admin' },
    });
  });

  app.post('/api/admin/auth/login', (req, res) => {
    const ip = getClientIp(req);
    const rate = adminLoginLimiter.check(`adm_${ip}`);
    if (!rate.allowed) {
      recordAudit('anonymous', 'admin_login_rate_limited', 'auth', ip);
      saveStore(db);
      res.status(429).json({
        error: `Too many failed login attempts. Try again in ${rate.retryAfterSec} seconds.`,
      });
      return;
    }

    const envPasscode = process.env.ADMIN_PASSCODE?.trim() || '';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const totpCode = typeof req.body?.totpCode === 'string' ? req.body.totpCode.trim() : '';

    if (envPasscode) {
      if (!safeCompareStrings(password, envPasscode)) {
        recordAudit(email || 'unknown', 'admin_login_failed', 'env_override', ip);
        saveStore(db);
        res.status(401).json({ error: 'Invalid administration credentials.' });
        return;
      }
      adminLoginLimiter.reset(`adm_${ip}`);
      const adminEmail = email || db.adminCredential?.email || 'admin@guttians.com';
      recordAudit(adminEmail, 'admin_login_success', 'env_override', ip);
      saveStore(db);
      const token = signToken({ sub: 'admin_env', email: adminEmail, role: 'super_admin' });
      res.json({ token, admin: { email: adminEmail, role: 'super_admin' } });
      return;
    }

    if (!db.adminCredential) {
      res.status(403).json({ error: 'Administration account has not been set up yet.' });
      return;
    }

    if (
      !safeCompareStrings(email, db.adminCredential.email) ||
      !verifyPassword(password, db.adminCredential.passwordHash, db.adminCredential.salt)
    ) {
      recordAudit(email || 'unknown', 'admin_login_failed', 'password_mismatch', ip);
      saveStore(db);
      res.status(401).json({ error: 'Invalid administration email or password.' });
      return;
    }

    if (db.adminCredential.totpEnabled && db.adminCredential.totpSecret) {
      if (!totpCode) {
        res.status(200).json({ requires2fa: true });
        return;
      }
      if (!verifyTotpCode(db.adminCredential.totpSecret, totpCode)) {
        recordAudit(email, 'admin_2fa_failed', 'totp', ip);
        saveStore(db);
        res.status(401).json({ error: 'Invalid 2FA verification code.', requires2fa: true });
        return;
      }
    }

    adminLoginLimiter.reset(`adm_${ip}`);
    recordAudit(db.adminCredential.email, 'admin_login_success', 'session', ip);
    saveStore(db);
    const token = signToken({ sub: 'admin_primary', email: db.adminCredential.email, role: 'super_admin' });
    res.json({ token, admin: { email: db.adminCredential.email, role: 'super_admin' } });
  });

  app.post('/api/admin/auth/reset-request', async (req, res) => {
    const ip = getClientIp(req);
    if (!resetLimiter.check(`arst_${ip}`).allowed) {
      res.status(429).json({ error: 'Too many reset requests. Please try again later.' });
      return;
    }
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const lang = typeof req.body?.lang === 'string' ? req.body.lang : 'en';

    if (db.adminCredential && safeCompareStrings(email, db.adminCredential.email)) {
      const code = String(crypto.randomInt(100000, 999999));
      db.adminCredential.resetCodeHash = crypto.createHash('sha256').update(code).digest('hex');
      db.adminCredential.resetExpiresAt = Date.now() + 15 * 60 * 1000;
      const log = await dispatchAutomatedEmail({
        templates: db.emailTemplates,
        key: 'password_reset',
        to: db.adminCredential.email,
        lang,
        vars: { resetToken: code },
      });
      recordEmailLog(log);
      recordAudit(email, 'admin_password_reset_requested', 'auth', ip);
      saveStore(db);
    }
    res.json({ ok: true, message: 'If the email matches an administrator account, a reset verification code has been dispatched.' });
  });

  app.post('/api/admin/auth/reset-confirm', (req, res) => {
    const ip = getClientIp(req);
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

    const codeHash = crypto.createHash('sha256').update(code).digest('hex');
    if (
      !db.adminCredential ||
      !safeCompareStrings(email, db.adminCredential.email) ||
      !db.adminCredential.resetCodeHash ||
      !db.adminCredential.resetExpiresAt ||
      Date.now() > db.adminCredential.resetExpiresAt ||
      !safeCompareStrings(codeHash, db.adminCredential.resetCodeHash) ||
      !isStrongAdminPassword(newPassword)
    ) {
      res.status(400).json({
        error: 'Invalid or expired code, or password too weak (min 10 chars with uppercase, lowercase, and digit).',
      });
      return;
    }
    const { hash, salt } = hashPassword(newPassword);
    db.adminCredential.passwordHash = hash;
    db.adminCredential.salt = salt;
    delete db.adminCredential.resetCodeHash;
    delete db.adminCredential.resetExpiresAt;
    recordAudit(email, 'admin_password_reset_completed', 'auth', ip);
    saveStore(db);
    res.json({ ok: true });
  });

  // Protected Admin 2FA & Password Management
  app.get('/api/admin/security/2fa/status', requireAdmin, (_req, res) => {
    res.json({
      totpEnabled: Boolean(db.adminCredential?.totpEnabled),
      hasCredential: Boolean(db.adminCredential),
    });
  });

  app.post('/api/admin/security/2fa/setup', requireAdmin, (req: AuthedRequest, res) => {
    if (!db.adminCredential) {
      res.status(400).json({ error: 'Local admin credential required to configure 2FA.' });
      return;
    }
    const secret = generateTotpSecret();
    db.adminCredential.pendingTotpSecret = secret;
    recordAudit(req.auth!.email, '2fa_setup_initiated', 'security', getClientIp(req));
    saveStore(db);
    res.json({
      secret,
      otpauthUri: buildOtpAuthUri(db.adminCredential.email, secret),
    });
  });

  app.post('/api/admin/security/2fa/enable', requireAdmin, (req: AuthedRequest, res) => {
    const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
    const secret = db.adminCredential?.pendingTotpSecret;
    if (!db.adminCredential || !secret || !verifyTotpCode(secret, code)) {
      res.status(400).json({ error: 'Invalid 6-digit authenticator code.' });
      return;
    }
    db.adminCredential.totpSecret = secret;
    db.adminCredential.totpEnabled = true;
    delete db.adminCredential.pendingTotpSecret;
    recordAudit(req.auth!.email, '2fa_enabled', 'security', getClientIp(req));
    saveStore(db);
    res.json({ ok: true, totpEnabled: true });
  });

  app.post('/api/admin/security/2fa/disable', requireAdmin, (req: AuthedRequest, res) => {
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!db.adminCredential || !verifyPassword(password, db.adminCredential.passwordHash, db.adminCredential.salt)) {
      res.status(401).json({ error: 'Current password is required to disable 2FA.' });
      return;
    }
    db.adminCredential.totpEnabled = false;
    delete db.adminCredential.totpSecret;
    delete db.adminCredential.pendingTotpSecret;
    recordAudit(req.auth!.email, '2fa_disabled', 'security', getClientIp(req));
    saveStore(db);
    res.json({ ok: true, totpEnabled: false });
  });

  app.post('/api/admin/security/change-password', requireAdmin, (req: AuthedRequest, res) => {
    const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
    if (!db.adminCredential || !verifyPassword(currentPassword, db.adminCredential.passwordHash, db.adminCredential.salt)) {
      res.status(401).json({ error: 'Current password is incorrect.' });
      return;
    }
    if (!isStrongAdminPassword(newPassword)) {
      res.status(400).json({ error: 'New password must be 10+ chars with uppercase, lowercase, and digit.' });
      return;
    }
    const { hash, salt } = hashPassword(newPassword);
    db.adminCredential.passwordHash = hash;
    db.adminCredential.salt = salt;
    recordAudit(req.auth!.email, 'admin_password_changed', 'security', getClientIp(req));
    saveStore(db);
    res.json({ ok: true });
  });

  // Protected Admin Dashboard Payload
  app.get('/api/admin/dashboard', requireAdmin, async (_req, res) => {
    await ensureFreshFx(false).catch(() => {});
    const publicCustomers = db.customers.map(({ passwordHash: _ph, salt: _s, resetCodeHash: _rc, ...rest }) => rest);
    res.json({
      products: db.products,
      categories: db.categories,
      collections: db.collections,
      orders: db.orders,
      customers: publicCustomers,
      discounts: db.discounts,
      homepage: db.homepage,
      pages: db.pages,
      newsletter: db.newsletter,
      inquiries: db.inquiries,
      settings: db.settings,
      countries: db.countries,
      fx: db.fx,
      theme: db.theme,
      themeHistory: db.themeHistory,
      branding: db.branding,
      announcements: db.announcements,
      banners: db.banners,
      marketing: db.marketing,
      emailTemplates: db.emailTemplates,
      emailLogs: db.emailLogs,
      reviews: db.reviews,
      stockAlerts: db.stockAlerts,
      abandonedCarts: db.abandonedCarts,
      auditLogs: db.auditLogs,
      errorLogs: db.errorLogs,
      translations: db.translations,
      analytics: computeAnalyticsSummary(),
      totpEnabled: Boolean(db.adminCredential?.totpEnabled),
      stripeConfigured: getPaytrConfig().configured,
      persistentDatabase: Boolean(pgPool),
    });
  });

  // Admin Countries, Shipping & Tax Rules
  app.post('/api/admin/countries', requireAdmin, (req: AuthedRequest, res) => {
    const c = req.body?.country as CountryRule | undefined;
    const code = c?.code?.trim().toUpperCase();
    const name = c?.name?.trim();
    if (!code || !name) {
      res.status(400).json({ error: 'Country ISO code and name are required.' });
      return;
    }
    if (db.countries.some((x) => x.code.toUpperCase() === code)) {
      res.status(409).json({ error: 'A country with this ISO code already exists.' });
      return;
    }
    const newCountry: CountryRule = {
      ...c!,
      code,
      name,
      salesEnabled: code === 'IL' ? false : Boolean(c?.salesEnabled ?? true),
      restrictedPolicy: code === 'IL',
      defaultLang: c?.defaultLang || 'en',
      supportedLangs: Array.isArray(c?.supportedLangs) && c.supportedLangs.length ? c.supportedLangs : ['en'],
      currency: (c?.currency || 'USD').toUpperCase(),
      roundingRule: c?.roundingRule || 'two_decimals',
      useManualRate: Boolean(c?.useManualRate),
      marginPercent: Number(c?.marginPercent || 0),
    };
    db.countries.push(newCountry);
    db.countries.sort((a, b) => a.name.localeCompare(b.name, 'en'));
    recordAudit(req.auth!.email, 'country_added', code, getClientIp(req), name);
    saveStore(db);
    res.status(201).json({ countries: db.countries });
  });

  app.put('/api/admin/countries/:code', requireAdmin, (req: AuthedRequest, res) => {
    const code = req.params.code.trim().toUpperCase();
    const idx = db.countries.findIndex((c) => c.code.toUpperCase() === code);
    if (idx === -1) {
      res.status(404).json({ error: 'Country not found.' });
      return;
    }
    const incoming = req.body?.country as Partial<CountryRule>;
    const existing = db.countries[idx];
    const updated: CountryRule = {
      ...existing,
      ...incoming,
      code: existing.code,
      // Enforce Israel ethical commercial policy lock
      salesEnabled: existing.code === 'IL' ? false : incoming.salesEnabled ?? existing.salesEnabled,
      restrictedPolicy: existing.code === 'IL' ? true : Boolean(incoming.restrictedPolicy),
      restrictionReason: existing.code === 'IL' ? incoming.restrictionReason || ISRAEL_RESTRICTION_STATEMENT_TR : incoming.restrictionReason,
      shipping: { ...existing.shipping, ...(incoming.shipping || {}) },
      tax: { ...existing.tax, ...(incoming.tax || {}) },
    };
    db.countries[idx] = updated;
    db.countries.sort((a, b) => a.name.localeCompare(b.name, 'en'));
    recordAudit(req.auth!.email, 'country_updated', code, getClientIp(req), `salesEnabled=${updated.salesEnabled}`);
    saveStore(db);
    res.json({ country: updated, countries: db.countries });
  });

  // Live Exchange Rates Management
  app.post('/api/admin/fx/refresh', requireAdmin, async (req: AuthedRequest, res) => {
    const refreshed = await refreshLiveExchangeRates(db.fx, true);
    db.fx = refreshed;
    recordAudit(req.auth!.email, 'fx_refreshed', 'fx', getClientIp(req), `${refreshed.source} (${refreshed.status})`);
    saveStore(db);
    res.json({ fx: db.fx });
  });

  app.put('/api/admin/fx/config', requireAdmin, (req: AuthedRequest, res) => {
    const margin = Number(req.body?.globalMarginPercent);
    if (Number.isFinite(margin) && margin >= -20 && margin <= 50) {
      db.fx.globalMarginPercent = margin;
      db.fx.rates = applyGlobalMarginToRates(db.fx.rawRates, margin);
      recordAudit(req.auth!.email, 'fx_margin_updated', 'fx', getClientIp(req), `${margin}%`);
      saveStore(db);
    }
    res.json({ fx: db.fx });
  });

  // Theme Customizer + Revert
  app.put('/api/admin/theme', requireAdmin, (req: AuthedRequest, res) => {
    const incoming = req.body?.theme as ThemeConfig | undefined;
    if (!incoming?.canvasBg) {
      res.status(400).json({ error: 'Valid theme configuration required.' });
      return;
    }
    db.themeHistory = [db.theme, ...db.themeHistory].slice(0, 8);
    db.theme = incoming;
    recordAudit(req.auth!.email, 'theme_updated', 'theme', getClientIp(req), incoming.presetName);
    saveStore(db);
    res.json({ theme: db.theme, themeHistory: db.themeHistory });
  });

  app.post('/api/admin/theme/revert', requireAdmin, (req: AuthedRequest, res) => {
    if (db.themeHistory.length === 0) {
      res.status(400).json({ error: 'No previous theme snapshot available.' });
      return;
    }
    const [previous, ...rest] = db.themeHistory;
    db.theme = previous;
    db.themeHistory = rest;
    recordAudit(req.auth!.email, 'theme_reverted', 'theme', getClientIp(req), previous.presetName);
    saveStore(db);
    res.json({ theme: db.theme, themeHistory: db.themeHistory });
  });

  app.put('/api/admin/branding', requireAdmin, (req: AuthedRequest, res) => {
    if (!req.body?.branding) {
      res.status(400).json({ error: 'Branding payload required.' });
      return;
    }
    db.branding = { ...db.branding, ...req.body.branding };
    recordAudit(req.auth!.email, 'branding_updated', 'branding', getClientIp(req));
    saveStore(db);
    res.json({ branding: db.branding });
  });

  app.put('/api/admin/announcements', requireAdmin, (req: AuthedRequest, res) => {
    if (!Array.isArray(req.body?.announcements)) {
      res.status(400).json({ error: 'Announcements array required.' });
      return;
    }
    db.announcements = req.body.announcements;
    recordAudit(req.auth!.email, 'announcements_updated', 'announcements', getClientIp(req));
    saveStore(db);
    res.json({ announcements: db.announcements });
  });

  app.put('/api/admin/banners', requireAdmin, (req: AuthedRequest, res) => {
    if (!Array.isArray(req.body?.banners)) {
      res.status(400).json({ error: 'Banners array required.' });
      return;
    }
    db.banners = req.body.banners;
    recordAudit(req.auth!.email, 'banners_updated', 'banners', getClientIp(req));
    saveStore(db);
    res.json({ banners: db.banners });
  });

  app.put('/api/admin/marketing', requireAdmin, (req: AuthedRequest, res) => {
    if (!req.body?.marketing) {
      res.status(400).json({ error: 'Marketing config required.' });
      return;
    }
    db.marketing = { ...db.marketing, ...req.body.marketing };
    recordAudit(req.auth!.email, 'marketing_updated', 'marketing', getClientIp(req));
    saveStore(db);
    res.json({ marketing: db.marketing });
  });

  app.put('/api/admin/translations', requireAdmin, (req: AuthedRequest, res) => {
    if (!req.body?.translations || typeof req.body.translations !== 'object') {
      res.status(400).json({ error: 'Translations object required.' });
      return;
    }
    db.translations = req.body.translations;
    recordAudit(req.auth!.email, 'translations_updated', 'translations', getClientIp(req));
    saveStore(db);
    res.json({ translations: db.translations });
  });

  app.put('/api/admin/email-templates', requireAdmin, (req: AuthedRequest, res) => {
    if (!Array.isArray(req.body?.emailTemplates)) {
      res.status(400).json({ error: 'emailTemplates array required.' });
      return;
    }
    db.emailTemplates = req.body.emailTemplates;
    recordAudit(req.auth!.email, 'email_templates_updated', 'emailTemplates', getClientIp(req));
    saveStore(db);
    res.json({ emailTemplates: db.emailTemplates });
  });

  app.post('/api/admin/abandoned-carts/:id/remind', requireAdmin, async (req: AuthedRequest, res) => {
    const cart = db.abandonedCarts.find((c) => c.id === req.params.id);
    if (!cart) {
      res.status(404).json({ error: 'Abandoned cart not found.' });
      return;
    }
    const log = await dispatchAutomatedEmail({
      templates: db.emailTemplates,
      key: 'abandoned_cart',
      to: cart.email,
      lang: cart.lang || 'en',
      vars: {
        subtotal: `$${cart.subtotalUsd.toFixed(2)} USD`,
      },
    });
    cart.reminderSentAt = new Date().toISOString();
    recordEmailLog(log);
    recordAudit(req.auth!.email, 'abandoned_cart_reminder_sent', cart.email, getClientIp(req));
    saveStore(db);
    res.json({ ok: true, cart, log });
  });

  app.post('/api/admin/campaigns/send', requireAdmin, async (req: AuthedRequest, res) => {
    const subject = typeof req.body?.subject === 'string' ? req.body.subject.trim() : '';
    const body = typeof req.body?.body === 'string' ? req.body.body.trim() : '';
    const target = req.body?.target === 'customers' ? 'customers' : 'newsletter';
    if (!subject || !body) {
      res.status(400).json({ error: 'Campaign subject and body are required.' });
      return;
    }
    const recipients =
      target === 'customers'
        ? Array.from(new Set(db.customers.map((c) => ({ email: c.email, lang: c.preferredLang || 'en' }))))
        : db.newsletter.map((n) => ({ email: n.email, lang: n.lang || 'en' }));

    let sentCount = 0;
    for (const r of recipients) {
      const log = await dispatchAutomatedEmail({
        templates: db.emailTemplates,
        key: 'campaign',
        to: r.email,
        lang: r.lang,
        vars: {},
        customSubject: subject,
        customBody: body,
      });
      recordEmailLog(log);
      sentCount += 1;
    }
    recordAudit(req.auth!.email, 'campaign_dispatched', target, getClientIp(req), `${sentCount} recipients`);
    saveStore(db);
    res.json({ ok: true, count: sentCount });
  });

  app.put('/api/admin/reviews/:id', requireAdmin, (req: AuthedRequest, res) => {
    const rev = db.reviews.find((r) => r.id === req.params.id);
    if (!rev) {
      res.status(404).json({ error: 'Review not found.' });
      return;
    }
    if (typeof req.body?.approved === 'boolean') rev.approved = req.body.approved;
    recordAudit(req.auth!.email, 'review_moderated', rev.id, getClientIp(req), `approved=${rev.approved}`);
    saveStore(db);
    res.json({ review: rev });
  });

  app.delete('/api/admin/reviews/:id', requireAdmin, (req: AuthedRequest, res) => {
    db.reviews = db.reviews.filter((r) => r.id !== req.params.id);
    recordAudit(req.auth!.email, 'review_deleted', req.params.id, getClientIp(req));
    saveStore(db);
    res.json({ ok: true });
  });

  // Full store JSON backup export
  app.get('/api/admin/export-backup', requireAdmin, async (_req, res) => {
    const uploadsMap: Record<string, { mime: string; base64: string }> = {};
    const collectFile = async (imgPath: string) => {
      if (!imgPath.startsWith('/uploads/') && !imgPath.startsWith('/api/uploads/')) return;
      const fname = path.basename(imgPath);
      if (uploadsMap[fname]) return;
      const diskPath = path.resolve(UPLOADS_DIR, fname);
      const ext = path.extname(fname).toLowerCase();
      const mime = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : ext === '.avif' ? 'image/avif' : 'image/jpeg';
      if (fs.existsSync(diskPath)) {
        uploadsMap[fname] = { mime, base64: fs.readFileSync(diskPath).toString('base64') };
        return;
      }
      if (pgPool) {
        try {
          const r = await pgPool.query<{ mime: string; data_base64: string }>(
            `SELECT mime, data_base64 FROM guttians_uploads WHERE filename = $1 LIMIT 1`,
            [fname]
          );
          if (r.rows[0]) {
            uploadsMap[fname] = { mime: r.rows[0].mime, base64: r.rows[0].data_base64 };
          }
        } catch {
          // ignore
        }
      }
    };

    for (const prod of db.products) {
      for (const img of prod.images || []) {
        await collectFile(img);
      }
    }
    for (const val of Object.values(db.branding)) {
      if (typeof val === 'string') await collectFile(val);
    }

    res.json({
      exportedAt: new Date().toISOString(),
      version: 2,
      products: db.products,
      categories: db.categories,
      collections: db.collections,
      discounts: db.discounts,
      homepage: db.homepage,
      pages: db.pages,
      settings: db.settings,
      countries: db.countries,
      theme: db.theme,
      branding: db.branding,
      announcements: db.announcements,
      banners: db.banners,
      marketing: db.marketing,
      emailTemplates: db.emailTemplates,
      translations: db.translations,
      uploads: uploadsMap,
    });
  });

  // Restore store JSON backup
  app.post('/api/admin/import-backup', requireAdmin, async (req: AuthedRequest, res) => {
    const payload = req.body as Partial<StoreDatabase> & {
      uploads?: Record<string, { mime?: string; base64?: string }>;
    };

    if (!payload || !Array.isArray(payload.products)) {
      res.status(400).json({ error: 'Invalid backup file: products array is required.' });
      return;
    }

    ensureDirs();
    if (payload.uploads && typeof payload.uploads === 'object') {
      for (const [rawName, fileObj] of Object.entries(payload.uploads)) {
        const fname = path.basename(rawName);
        if (!fname || !/^[a-zA-Z0-9._-]+$/.test(fname)) continue;
        if (!fileObj?.base64 || typeof fileObj.base64 !== 'string') continue;
        const mime =
          fileObj.mime === 'image/png' || fileObj.mime === 'image/webp' || fileObj.mime === 'image/avif'
            ? fileObj.mime
            : 'image/jpeg';
        const buffer = Buffer.from(fileObj.base64, 'base64');
        await persistUploadBinary(fname, mime, buffer);
      }
    }

    db.products = payload.products;
    if (Array.isArray(payload.categories)) db.categories = payload.categories;
    if (Array.isArray(payload.collections)) db.collections = payload.collections;
    if (Array.isArray(payload.discounts)) db.discounts = payload.discounts;
    if (payload.homepage) db.homepage = payload.homepage;
    if (payload.pages) db.pages = { ...db.pages, ...payload.pages };
    if (payload.settings) db.settings = { ...db.settings, ...payload.settings };
    if (Array.isArray(payload.countries)) db.countries = mergeCountries(payload.countries);
    if (payload.theme) db.theme = payload.theme;
    if (payload.branding) db.branding = { ...db.branding, ...payload.branding };
    if (Array.isArray(payload.announcements)) db.announcements = payload.announcements;
    if (Array.isArray(payload.banners)) db.banners = payload.banners;
    if (payload.marketing) db.marketing = { ...db.marketing, ...payload.marketing };
    if (Array.isArray(payload.emailTemplates)) db.emailTemplates = payload.emailTemplates;
    if (payload.translations) db.translations = payload.translations;

    recordAudit(req.auth!.email, 'backup_imported', 'store', getClientIp(req), `${db.products.length} products`);
    saveStore(db);
    res.json({ ok: true, restoredProducts: db.products.length });
  });

  // Admin Product CRUD
  app.post('/api/admin/products', requireAdmin, (req: AuthedRequest, res) => {
    const body = req.body;
    const name = typeof body?.name === 'string' ? body.name.trim() : '';
    const price = parseUsdAmount(body?.price);
    if (!name || !Number.isFinite(price) || price <= 0) {
      res.status(400).json({ error: 'Product name and positive USD price are required.' });
      return;
    }
    const compareAtParsed = parseUsdAmount(body?.compareAtPrice);
    const sizes: SizeCode[] = Array.isArray(body.sizes) && body.sizes.length > 0 ? body.sizes : ['XS', 'S', 'M', 'L'];
    const stockBySize: Partial<Record<SizeCode, number>> = {};
    let totalStock = 0;
    for (const s of sizes) {
      const qty = Math.max(0, Math.floor(Number(body.stockBySize?.[s] ?? 5)));
      stockBySize[s] = qty;
      totalStock += qty;
    }
    const sanitizedHtml = typeof body.descriptionHtml === 'string' ? sanitizeRichHtml(body.descriptionHtml) : '';
    const plainDesc = typeof body.description === 'string' && body.description.trim()
      ? body.description.trim()
      : stripBasicHtml(sanitizedHtml);

    const product: Product = {
      id: `prod_${crypto.randomBytes(5).toString('hex')}`,
      slug: body.slug ? slugify(String(body.slug)) : `${slugify(name)}-${crypto.randomBytes(2).toString('hex')}`,
      name,
      price,
      ...(Number.isFinite(compareAtParsed) && compareAtParsed > 0 ? { compareAtPrice: compareAtParsed } : {}),
      category: String(body.category || 'Dresses'),
      subcategory: String(body.subcategory || body.category || 'Dresses'),
      collection: String(body.collection || 'Civilization I'),
      style: String(body.style || 'Minimalist'),
      description: plainDesc,
      ...(sanitizedHtml ? { descriptionHtml: sanitizedHtml } : {}),
      composition: String(body.composition || '100% Natural Fibres'),
      careInstructions: String(body.careInstructions || 'Specialist dry clean only.'),
      modelMeasurements: String(body.modelMeasurements || ''),
      garmentMeasurements: String(body.garmentMeasurements || ''),
      sizes,
      colors: Array.isArray(body.colors) && body.colors.length > 0 ? body.colors : [{ name: 'Black', hex: '#0A0A0A' }],
      images:
        Array.isArray(body.images) && body.images.length > 0
          ? body.images.map(sanitizeUrl).filter(Boolean)
          : ['/src/assets/images/lookbook_draped_dress_1796155629943.jpg'],
      ...(body.imageFocalPoints && typeof body.imageFocalPoints === 'object' ? { imageFocalPoints: body.imageFocalPoints } : {}),
      ...(Number.isFinite(Number(body.weightKg)) ? { weightKg: Number(body.weightKg) } : {}),
      ...(typeof body.sku === 'string' && body.sku.trim() ? { sku: body.sku.trim() } : {}),
      ...(typeof body.barcode === 'string' && body.barcode.trim() ? { barcode: body.barcode.trim() } : {}),
      ...(typeof body.seoTitle === 'string' && body.seoTitle.trim() ? { seoTitle: body.seoTitle.trim() } : {}),
      ...(typeof body.seoDescription === 'string' && body.seoDescription.trim() ? { seoDescription: body.seoDescription.trim() } : {}),
      ...(body.translations && typeof body.translations === 'object' ? { translations: body.translations } : {}),
      stockBySize,
      totalStock,
      status: body.status === 'draft' || body.status === 'archived' ? body.status : 'active',
      isNewArrival: Boolean(body.isNewArrival),
      isFeatured: Boolean(body.isFeatured),
      isBestseller: Boolean(body.isBestseller),
      tags: Array.isArray(body.tags) ? body.tags.map(String) : [],
      createdAt: new Date().toISOString(),
    };
    db.products.unshift(product);
    recordAudit(req.auth!.email, 'product_created', product.id, getClientIp(req), product.name);
    saveStore(db);
    res.status(201).json({ product });
  });

  app.put('/api/admin/products/:id', requireAdmin, async (req: AuthedRequest, res) => {
    const idx = db.products.findIndex((p) => p.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    const existing = db.products[idx];
    const previousStock = { ...existing.stockBySize };
    const body = req.body;
    const sizes: SizeCode[] = Array.isArray(body.sizes) && body.sizes.length > 0 ? body.sizes : existing.sizes;
    const stockBySize: Partial<Record<SizeCode, number>> = { ...(body.stockBySize || existing.stockBySize) };
    let totalStock = 0;
    for (const s of sizes) {
      const qty = Math.max(0, Math.floor(Number(stockBySize[s] ?? 0)));
      stockBySize[s] = qty;
      totalStock += qty;
    }
    const parsedPrice = parseUsdAmount(body.price);
    const compareAtParsed = parseUsdAmount(body.compareAtPrice);
    const sanitizedHtml =
      typeof body.descriptionHtml === 'string'
        ? sanitizeRichHtml(body.descriptionHtml)
        : existing.descriptionHtml;
    const plainDesc =
      typeof body.description === 'string' && body.description.trim()
        ? body.description.trim()
        : sanitizedHtml
        ? stripBasicHtml(sanitizedHtml)
        : existing.description;

    const updated: Product = {
      ...existing,
      name: typeof body.name === 'string' && body.name.trim() ? body.name.trim() : existing.name,
      slug: typeof body.slug === 'string' && body.slug.trim() ? slugify(body.slug) : existing.slug,
      price: Number.isFinite(parsedPrice) && parsedPrice > 0 ? parsedPrice : existing.price,
      compareAtPrice: Number.isFinite(compareAtParsed) && compareAtParsed > 0 ? compareAtParsed : body.compareAtPrice === '' ? undefined : existing.compareAtPrice,
      category: typeof body.category === 'string' ? body.category : existing.category,
      subcategory: typeof body.subcategory === 'string' ? body.subcategory : existing.subcategory,
      collection: typeof body.collection === 'string' ? body.collection : existing.collection,
      style: typeof body.style === 'string' ? body.style : existing.style,
      description: plainDesc,
      ...(sanitizedHtml !== undefined ? { descriptionHtml: sanitizedHtml } : {}),
      composition: typeof body.composition === 'string' ? body.composition : existing.composition,
      careInstructions: typeof body.careInstructions === 'string' ? body.careInstructions : existing.careInstructions,
      modelMeasurements: typeof body.modelMeasurements === 'string' ? body.modelMeasurements : existing.modelMeasurements,
      garmentMeasurements: typeof body.garmentMeasurements === 'string' ? body.garmentMeasurements : existing.garmentMeasurements,
      sizes,
      colors: Array.isArray(body.colors) && body.colors.length > 0 ? body.colors : existing.colors,
      images: Array.isArray(body.images) && body.images.length > 0 ? body.images.map(sanitizeUrl).filter(Boolean) : existing.images,
      imageFocalPoints: body.imageFocalPoints ?? existing.imageFocalPoints,
      weightKg: Number.isFinite(Number(body.weightKg)) ? Number(body.weightKg) : existing.weightKg,
      sku: typeof body.sku === 'string' ? body.sku.trim() : existing.sku,
      barcode: typeof body.barcode === 'string' ? body.barcode.trim() : existing.barcode,
      seoTitle: typeof body.seoTitle === 'string' ? body.seoTitle.trim() : existing.seoTitle,
      seoDescription: typeof body.seoDescription === 'string' ? body.seoDescription.trim() : existing.seoDescription,
      translations: body.translations ?? existing.translations,
      stockBySize,
      totalStock,
      status: body.status === 'active' || body.status === 'draft' || body.status === 'archived' ? body.status : existing.status,
      isNewArrival: typeof body.isNewArrival === 'boolean' ? body.isNewArrival : existing.isNewArrival,
      isFeatured: typeof body.isFeatured === 'boolean' ? body.isFeatured : existing.isFeatured,
      isBestseller: typeof body.isBestseller === 'boolean' ? body.isBestseller : existing.isBestseller,
      tags: Array.isArray(body.tags) ? body.tags.map(String) : existing.tags,
    };
    db.products[idx] = updated;
    recordAudit(req.auth!.email, 'product_updated', updated.id, getClientIp(req), updated.name);
    saveStore(db);
    await triggerBackInStockAlerts(updated, previousStock);
    res.json({ product: updated });
  });

  app.delete('/api/admin/products/:id', requireAdmin, (req: AuthedRequest, res) => {
    const before = db.products.length;
    db.products = db.products.filter((p) => p.id !== req.params.id);
    if (db.products.length === before) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    recordAudit(req.auth!.email, 'product_deleted', req.params.id, getClientIp(req));
    saveStore(db);
    res.json({ ok: true });
  });

  app.put('/api/admin/categories', requireAdmin, (req: AuthedRequest, res) => {
    if (!Array.isArray(req.body?.categories)) {
      res.status(400).json({ error: 'Categories array required.' });
      return;
    }
    db.categories = req.body.categories;
    recordAudit(req.auth!.email, 'categories_updated', 'categories', getClientIp(req));
    saveStore(db);
    res.json({ categories: db.categories });
  });

  app.put('/api/admin/collections', requireAdmin, (req: AuthedRequest, res) => {
    if (!Array.isArray(req.body?.collections)) {
      res.status(400).json({ error: 'Collections array required.' });
      return;
    }
    db.collections = req.body.collections;
    recordAudit(req.auth!.email, 'collections_updated', 'collections', getClientIp(req));
    saveStore(db);
    res.json({ collections: db.collections });
  });

  app.put('/api/admin/orders/:id', requireAdmin, async (req: AuthedRequest, res) => {
    const order = db.orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    const prevStatus = order.status;
    const validStatuses: OrderRecord['status'][] = ['pending', 'processing', 'shipped', 'delivered', 'cancelled', 'returned'];
    if (validStatuses.includes(req.body?.status)) {
      order.status = req.body.status;
    }
    if (typeof req.body?.trackingNumber === 'string') {
      order.trackingNumber = req.body.trackingNumber.trim();
    }
    if (typeof req.body?.carrierName === 'string') {
      order.carrierName = req.body.carrierName.trim();
    }

    if (prevStatus !== 'shipped' && order.status === 'shipped') {
      const log = await dispatchAutomatedEmail({
        templates: db.emailTemplates,
        key: 'shipping_update',
        to: order.customer.email,
        lang: order.lang || 'en',
        vars: {
          firstName: order.customer.firstName,
          orderNumber: order.orderNumber,
          carrier: order.carrierName || 'DHL Express',
          trackingNumber: order.trackingNumber || 'Pending Courier Scan',
        },
      });
      recordEmailLog(log);
    } else if (prevStatus !== 'delivered' && order.status === 'delivered') {
      const log = await dispatchAutomatedEmail({
        templates: db.emailTemplates,
        key: 'delivery_confirmation',
        to: order.customer.email,
        lang: order.lang || 'en',
        vars: {
          firstName: order.customer.firstName,
          orderNumber: order.orderNumber,
        },
      });
      recordEmailLog(log);
    }

    recordAudit(req.auth!.email, 'order_updated', order.orderNumber, getClientIp(req), `status=${order.status}`);
    saveStore(db);
    res.json({ order });
  });

  app.post('/api/admin/discounts', requireAdmin, (req: AuthedRequest, res) => {
    const code = typeof req.body?.code === 'string' ? req.body.code.trim().toUpperCase() : '';
    const value = Number(req.body?.value);
    const type = req.body?.type === 'fixed' ? 'fixed' : 'percentage';
    if (!code || !Number.isFinite(value) || value <= 0) {
      res.status(400).json({ error: 'Valid code and positive discount value required.' });
      return;
    }
    const discount: DiscountCode = {
      id: `disc_${crypto.randomBytes(4).toString('hex')}`,
      code,
      type,
      value,
      active: req.body?.active !== false,
      description: String(req.body?.description || ''),
    };
    db.discounts.unshift(discount);
    recordAudit(req.auth!.email, 'discount_created', code, getClientIp(req));
    saveStore(db);
    res.status(201).json({ discount });
  });

  app.put('/api/admin/discounts/:id', requireAdmin, (req: AuthedRequest, res) => {
    const d = db.discounts.find((item) => item.id === req.params.id);
    if (!d) {
      res.status(404).json({ error: 'Discount not found.' });
      return;
    }
    if (typeof req.body?.active === 'boolean') d.active = req.body.active;
    recordAudit(req.auth!.email, 'discount_updated', d.code, getClientIp(req));
    saveStore(db);
    res.json({ discount: d });
  });

  app.delete('/api/admin/discounts/:id', requireAdmin, (req: AuthedRequest, res) => {
    db.discounts = db.discounts.filter((d) => d.id !== req.params.id);
    recordAudit(req.auth!.email, 'discount_deleted', req.params.id, getClientIp(req));
    saveStore(db);
    res.json({ ok: true });
  });

  app.put('/api/admin/homepage', requireAdmin, (req: AuthedRequest, res) => {
    if (!req.body?.homepage) {
      res.status(400).json({ error: 'Homepage CMS payload required.' });
      return;
    }
    db.homepage = req.body.homepage;
    recordAudit(req.auth!.email, 'homepage_updated', 'homepage', getClientIp(req));
    saveStore(db);
    res.json({ homepage: db.homepage });
  });

  app.put('/api/admin/pages/:slug', requireAdmin, (req: AuthedRequest, res) => {
    const slug = req.params.slug;
    if (!db.pages[slug] || !req.body?.page) {
      res.status(404).json({ error: 'Page not found.' });
      return;
    }
    db.pages[slug] = req.body.page;
    recordAudit(req.auth!.email, 'page_cms_updated', slug, getClientIp(req));
    saveStore(db);
    res.json({ page: db.pages[slug] });
  });

  app.put('/api/admin/settings', requireAdmin, (req: AuthedRequest, res) => {
    if (!req.body?.settings) {
      res.status(400).json({ error: 'Settings payload required.' });
      return;
    }
    db.settings = {
      ...db.settings,
      ...req.body.settings,
      currency: 'USD',
      market: 'Global',
      adminRouteSlug: ADMIN_ROUTE_PATH,
    };
    recordAudit(req.auth!.email, 'settings_updated', 'settings', getClientIp(req));
    saveStore(db);
    res.json({ settings: db.settings });
  });

  app.put('/api/admin/inquiries/:id', requireAdmin, (req: AuthedRequest, res) => {
    const inq = db.inquiries.find((i) => i.id === req.params.id);
    if (!inq) {
      res.status(404).json({ error: 'Inquiry not found.' });
      return;
    }
    inq.status = req.body?.status === 'reviewed' ? 'reviewed' : 'new';
    recordAudit(req.auth!.email, 'inquiry_updated', inq.id, getClientIp(req));
    saveStore(db);
    res.json({ inquiry: inq });
  });

  // Admin Image Upload with Sharp WebP + AVIF Optimization (Supports JPEG, PNG, WebP, AVIF, GIF)
  app.post('/api/admin/upload', requireAdmin, async (req: AuthedRequest, res) => {
    const dataUrl = typeof req.body?.dataUrl === 'string' ? req.body.dataUrl : '';
    const match = /^data:(image\/(?:jpeg|png|webp|avif|gif));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
    if (!match) {
      res.status(400).json({ error: 'Only JPEG, PNG, WebP, AVIF, or GIF images are supported.' });
      return;
    }
    const base64Data = match[2];
    const buffer = Buffer.from(base64Data, 'base64');
    if (buffer.length > 10 * 1024 * 1024) {
      res.status(413).json({ error: 'Image must be 10MB or smaller.' });
      return;
    }
    const detected = detectImageType(buffer);
    if (!detected) {
      res.status(400).json({ error: 'Invalid image file bytes.' });
      return;
    }
    const rawName = typeof req.body?.filename === 'string' ? req.body.filename : 'guttians';
    const safeBase =
      path
        .basename(rawName, path.extname(rawName))
        .toLowerCase()
        .replace(/[^a-z0-9_-]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 32) || 'guttians';

    const saved = await saveImageWithOptimizedVariants(safeBase, buffer, detected, '/uploads');
    recordAudit(req.auth!.email, 'image_uploaded', saved.url, getClientIp(req));
    saveStore(db);
    res.status(201).json(saved);
  });

  // Dynamic PWA Web App Manifest
  app.get('/manifest.webmanifest', (_req, res) => {
    const icon192 = db.branding.pwaIcon192 || '/assets/aistudio/guttians_logo_74de7627.png';
    const icon512 = db.branding.pwaIcon512 || '/assets/aistudio/guttians_logo_74de7627.png';
    res.type('application/manifest+json').json({
      name: 'GUTTIANS — Where Civilization Begins',
      short_name: 'GUTTIANS',
      description: 'Global monochrome luxury fashion house. Beyond borders. Beyond ordinary.',
      start_url: '/',
      display: 'standalone',
      background_color: db.theme.canvasBg || '#FFFFFF',
      theme_color: db.theme.accentBg || '#0A0A0A',
      icons: [
        { src: icon192, sizes: '192x192', type: 'image/png', purpose: 'any maskable' },
        { src: icon512, sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
      ],
    });
  });

  // SEO: robots.txt (Strictly hides Admin URLs & Checkout)
  app.get('/robots.txt', (req, res) => {
    const baseUrl = getBaseUrl(req);
    res.type('text/plain').send(
      `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: ${ADMIN_ROUTE_PATH}\nDisallow: /checkout\nDisallow: /api/\n\nSitemap: ${baseUrl}/sitemap.xml\n`
    );
  });

  // Multilingual SEO Sitemap with hreflang alternates
  app.get('/sitemap.xml', (req, res) => {
    const baseUrl = getBaseUrl(req);
    const staticPaths = [
      '/',
      '/collections',
      '/about',
      '/company-info',
      '/contact',
      '/faq',
      '/shipping',
      '/returns',
      '/distance-sales-agreement',
      '/size-guide',
      '/privacy',
      '/terms',
      '/accessibility',
    ];
    const productPaths = db.products.filter((p) => p.status === 'active').map((p) => `/products/${p.slug}`);
    const collectionPaths = db.collections.map((c) => `/collections/${c.slug}`);
    const urls = [...staticPaths, ...collectionPaths, ...productPaths];
    const hreflangs = ['en', 'tr', 'ar', 'de', 'fr', 'es', 'it', 'ja', 'nl', 'pt'];

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:xhtml="http://www.w3.org/1999/xhtml">
${urls
  .map((u) => {
    const loc = baseUrl + u;
    const links = hreflangs
      .map((l) => `    <xhtml:link rel="alternate" hreflang="${l}" href="${escapeXml(loc)}?lang=${l}" />`)
      .join('\n');
    return `  <url>
    <loc>${escapeXml(loc)}</loc>
${links}
    <xhtml:link rel="alternate" hreflang="x-default" href="${escapeXml(loc)}" />
    <changefreq>weekly</changefreq>
  </url>`;
  })
  .join('\n')}
</urlset>`;
    res.type('application/xml').send(xml);
  });

  // Google Merchant Center XML Feed (USD base catalog with multi-country availability)
  app.get('/feeds/merchant.xml', (req, res) => {
    if (!db.marketing.merchantCenterEnabled) {
      res.status(404).send('Feed disabled');
      return;
    }
    const baseUrl = getBaseUrl(req);
    const countryParam = typeof req.query.country === 'string' ? req.query.country.toUpperCase() : 'US';
    const country = db.countries.find((c) => c.code === countryParam && c.salesEnabled);
    const useCurr = country?.currency || 'USD';

    const activeProducts = db.products.filter((p) => p.status === 'active');
    const itemsXml = activeProducts
      .map((p) => {
        const imgUrl = p.images[0]?.startsWith('http') ? p.images[0] : baseUrl + (p.images[0] || '');
        const link = `${baseUrl}/products/${p.slug}`;
        const priceAmount = country
          ? convertUsdAmount(p.price, db.fx.rates[useCurr] || 1, country.roundingRule, useCurr)
          : p.price;
        return `    <item>
      <g:id>${escapeXml(p.sku || p.id)}</g:id>
      <g:title>${escapeXml(p.seoTitle || p.name)}</g:title>
      <g:description>${escapeXml(p.seoDescription || p.description)}</g:description>
      <g:link>${escapeXml(link)}</g:link>
      <g:image_link>${escapeXml(imgUrl)}</g:image_link>
      <g:condition>new</g:condition>
      <g:availability>${p.totalStock > 0 ? 'in_stock' : 'out_of_stock'}</g:availability>
      <g:price>${priceAmount.toFixed(2)} ${escapeXml(useCurr)}</g:price>
      <g:brand>${escapeXml(p.brand || 'GUTTIANS')}</g:brand>
      <g:google_product_category>${escapeXml(p.category)}</g:google_product_category>
    </item>`;
      })
      .join('\n');

    const rss = `<?xml version="1.0" encoding="UTF-8"?>
<rss xmlns:g="http://base.google.com/ns/1.0" version="2.0">
  <channel>
    <title>GUTTIANS Global Product Feed</title>
    <link>${escapeXml(baseUrl)}</link>
    <description>GUTTIANS — Where Civilization Begins.</description>
${itemsXml}
  </channel>
</rss>`;
    res.type('application/xml').send(rss);
  });

  const distDir = path.resolve(__dirname, 'dist');
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(path.join(distDir, 'index.html'));

  if (isProd) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  db = await initStore();
  // Fire initial live FX refresh in background cleanly
  ensureFreshFx(false).catch(() => {});

  app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `GUTTIANS server listening on http://0.0.0.0:${PORT} (storage: ${pgPool ? 'PostgreSQL + local JSON' : 'local JSON'})`
    );
  });
}

createApp();
