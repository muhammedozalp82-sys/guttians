import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import { Pool } from 'pg';
import type {
  CategoryItem,
  CollectionItem,
  ContactInquiry,
  CustomerRecord,
  CustomerServicePageCMS,
  DiscountCode,
  HomepageCMS,
  NewsletterSubscriber,
  OrderCustomer,
  OrderItem,
  OrderRecord,
  Product,
  SizeCode,
  StoreSettings,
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

interface AdminCredential {
  email: string;
  passwordHash: string;
  salt: string;
  role: 'super_admin';
  createdAt: string;
}

interface StoredCustomer extends CustomerRecord {
  passwordHash: string;
  salt: string;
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
    settings: initialSettings,
    adminCredential: null,
  };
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
    : { ...defaults.settings, ...parsedSettings };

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

// Crypto helpers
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

function sanitizeUrl(url: unknown): string {
  if (typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/')) return trimmed;
  if (/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed) && trimmed.length <= 7_500_000) {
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
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || `item-${Date.now()}`;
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

async function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '25mb' }));
  app.use(express.urlencoded({ extended: true, limit: '2mb' }));

  // Serve uploaded images safely (disk cache first, fallback to PostgreSQL if configured)
  app.get('/uploads/:filename', async (req, res, next) => {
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
  });
  app.use('/uploads', express.static(UPLOADS_DIR));

  // Healthcheck
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', store: db.settings.storeName });
  });

  // Public Storefront Data
  app.get('/api/store', (_req, res) => {
    const activeProducts = db.products.filter((p) => p.status === 'active');
    res.json({
      products: activeProducts,
      categories: db.categories,
      collections: db.collections,
      homepage: db.homepage,
      pages: db.pages,
      settings: db.settings,
    });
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
      subscribedAt: new Date().toISOString(),
    });
    saveStore(db);
    res.status(201).json({ ok: true, message: 'Welcome to the world of GUTTIANS.' });
  });

  // Contact form inquiry
  app.post('/api/contact', (req, res) => {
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

  // Customer Auth
  app.post('/api/auth/register', (req, res) => {
    const firstName = typeof req.body?.firstName === 'string' ? req.body.firstName.trim() : '';
    const lastName = typeof req.body?.lastName === 'string' ? req.body.lastName.trim() : '';
    const email = req.body?.email;
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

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
      createdAt: new Date().toISOString(),
      passwordHash: hash,
      salt,
    };
    db.customers.unshift(customer);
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

  // Checkout & PayTR Integration (Real payment processing only; never simulated)
  app.get('/api/checkout/config', (_req, res) => {
    const paytr = getPaytrConfig();
    res.json({
      provider: 'paytr',
      configured: paytr.configured,
      market: db.settings.market,
      currency: db.settings.currency,
      standardShippingRate: db.settings.standardShippingRate,
      expressShippingRate: db.settings.expressShippingRate,
    });
  });

  app.post('/api/checkout/create-session', async (req, res) => {
    const paytr = getPaytrConfig();
    const customer = req.body?.customer as OrderCustomer | undefined;
    const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
    const shippingMethod = req.body?.shippingMethod === 'express' ? 'express' : 'standard';
    const discountCodeInput =
      typeof req.body?.discountCode === 'string' ? req.body.discountCode.trim().toUpperCase() : '';

    if (
      !customer ||
      !customer.firstName?.trim() ||
      !customer.lastName?.trim() ||
      !isValidEmail(customer.email) ||
      !customer.phone?.trim() ||
      !customer.street?.trim() ||
      !customer.city?.trim() ||
      !customer.state?.trim() ||
      !/^\d{5}(-\d{4})?$/.test(customer.zip?.trim() || '')
    ) {
      res.status(400).json({ error: 'Please complete all required United States shipping fields and a valid ZIP code.' });
      return;
    }

    if (rawItems.length === 0) {
      res.status(400).json({ error: 'Your shopping bag is empty.' });
      return;
    }

    const verifiedItems: OrderItem[] = [];
    let subtotal = 0;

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
      subtotal += product.price * qty;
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

    subtotal = Math.round(subtotal * 100) / 100;

    let discountAmount = 0;
    let appliedCode: string | undefined;
    if (discountCodeInput) {
      const foundDiscount = db.discounts.find((d) => d.active && d.code.toUpperCase() === discountCodeInput);
      if (foundDiscount) {
        appliedCode = foundDiscount.code;
        discountAmount =
          foundDiscount.type === 'percentage'
            ? Math.round(subtotal * foundDiscount.value) / 100
            : Math.min(subtotal, Math.round(foundDiscount.value * 100) / 100);
      }
    }

    const shippingCost =
      shippingMethod === 'express' ? db.settings.expressShippingRate : db.settings.standardShippingRate;
    const totalUsd = Math.max(0.5, Math.round((subtotal - discountAmount + shippingCost) * 100) / 100);

    if (!paytr.configured) {
      res.status(503).json({
        code: 'PAYMENT_PROVIDER_UNCONFIGURED',
        error:
          'PayTR payment infrastructure is not configured yet. Set PAYTR_MERCHANT_ID, PAYTR_MERCHANT_KEY, and PAYTR_MERCHANT_SALT in environment secrets.',
      });
      return;
    }

    const baseUrl = getBaseUrl(req);
    // PayTR requires strict alphanumeric merchant_oid (no hyphens or special characters)
    const merchantOid = `GUT${Date.now()}${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const orderId = `ord_${crypto.randomBytes(6).toString('hex')}`;

    // Resolve client public IP for PayTR
    const forwardedFor = req.headers['x-forwarded-for'];
    const rawIp = Array.isArray(forwardedFor)
      ? forwardedFor[0]
      : typeof forwardedFor === 'string'
      ? forwardedFor.split(',')[0].trim()
      : req.ip || '127.0.0.1';
    const userIp = rawIp.replace(/^::ffff:/, '') || '127.0.0.1';

    const discountRatio = subtotal > 0 ? Math.max(0, (subtotal - discountAmount) / subtotal) : 1;
    const basketEntries: [string, string, number][] = verifiedItems.map((item) => [
      `${item.name} (${item.color}, ${item.size})`,
      (item.price * discountRatio).toFixed(2),
      item.quantity,
    ]);
    basketEntries.push([
      shippingMethod === 'express' ? 'US Express Shipping' : 'US Standard Shipping',
      shippingCost.toFixed(2),
      1,
    ]);

    const userBasket = Buffer.from(JSON.stringify(basketEntries)).toString('base64');
    const paymentAmount = String(Math.round(totalUsd * 100));
    const noInstallment = '0';
    const maxInstallment = '0';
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
      user_address: `${customer.street.trim()} ${customer.apartment || ''}, ${customer.city.trim()}, ${customer.state} ${customer.zip.trim()}`.trim(),
      user_phone: customer.phone.trim(),
      merchant_ok_url: `${baseUrl}/order-confirmation?oid=${encodeURIComponent(merchantOid)}&status=success`,
      merchant_fail_url: `${baseUrl}/checkout?cancelled=1`,
      timeout_limit: '30',
      currency,
      test_mode: testMode,
      lang: 'en',
    });

    try {
      const paytrRes = await fetch('https://www.paytr.com/odeme/api/get-token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: params.toString(),
      });
      const result = (await paytrRes.json()) as { status?: string; token?: string; reason?: string };

      if (!paytrRes.ok || result.status !== 'success' || !result.token) {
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
        customer: {
          ...customer,
          email: customer.email.trim().toLowerCase(),
        },
        shippingMethod,
        shippingCost,
        discountCode: appliedCode,
        discountAmount,
        subtotal,
        taxAmount: 0,
        total: totalUsd,
        items: verifiedItems,
      };
      db.orders.unshift(pendingOrder);
      saveStore(db);

      res.json({
        iframeToken: result.token,
        iframeUrl: `https://www.paytr.com/odeme/guvenli/${result.token}`,
        orderNumber: merchantOid,
      });
    } catch {
      res.status(502).json({ error: 'Failed to connect to PayTR payment gateway.' });
    }
  });

  // PayTR Server-to-Server Callback Notification (POST /api/checkout/paytr-callback)
  app.post('/api/checkout/paytr-callback', (req, res) => {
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
        saveStore(db);
      } else if (status !== 'success' && order.paymentStatus === 'unpaid') {
        order.status = 'cancelled';
        saveStore(db);
      }
    }

    // PayTR strictly requires plain text "OK" response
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

  // Admin Auth Routes
  app.get('/api/admin/auth/status', (_req, res) => {
    const envPasscode = process.env.ADMIN_PASSCODE?.trim() || '';
    res.json({
      needsSetup: !db.adminCredential && !envPasscode,
      envOverride: Boolean(envPasscode),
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
    if (!isValidEmail(email) || password.length < 8) {
      res.status(400).json({ error: 'Provide a valid admin email and a password of at least 8 characters.' });
      return;
    }
    const { hash, salt } = hashPassword(password);
    db.adminCredential = {
      email: email.trim().toLowerCase(),
      passwordHash: hash,
      salt,
      role: 'super_admin',
      createdAt: new Date().toISOString(),
    };
    saveStore(db);
    const token = signToken({ sub: 'admin_primary', email: db.adminCredential.email, role: 'super_admin' });
    res.status(201).json({
      token,
      admin: { email: db.adminCredential.email, role: 'super_admin' },
    });
  });

  app.post('/api/admin/auth/login', (req, res) => {
    const envPasscode = process.env.ADMIN_PASSCODE?.trim() || '';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (envPasscode) {
      if (!safeCompareStrings(password, envPasscode)) {
        res.status(401).json({ error: 'Invalid administration credentials.' });
        return;
      }
      const adminEmail = email || db.adminCredential?.email || 'admin@guttians.com';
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
      res.status(401).json({ error: 'Invalid administration email or password.' });
      return;
    }

    const token = signToken({ sub: 'admin_primary', email: db.adminCredential.email, role: 'super_admin' });
    res.json({ token, admin: { email: db.adminCredential.email, role: 'super_admin' } });
  });

  // Protected Admin CRUD Routes
  app.get('/api/admin/dashboard', requireAdmin, (_req, res) => {
    const publicCustomers = db.customers.map(({ passwordHash: _ph, salt: _s, ...rest }) => rest);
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
      stripeConfigured: getPaytrConfig().configured,
      persistentDatabase: Boolean(pgPool),
    });
  });

  // Full store JSON backup export (includes uploaded images inline as base64)
  app.get('/api/admin/export-backup', requireAdmin, async (_req, res) => {
    const uploadsMap: Record<string, { mime: string; base64: string }> = {};
    const collectFile = async (imgPath: string) => {
      if (!imgPath.startsWith('/uploads/')) return;
      const fname = path.basename(imgPath);
      if (uploadsMap[fname]) return;
      const diskPath = path.resolve(UPLOADS_DIR, fname);
      const ext = path.extname(fname).toLowerCase();
      const mime = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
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
          // ignore missing upload
        }
      }
    };

    for (const prod of db.products) {
      for (const img of prod.images || []) {
        await collectFile(img);
      }
    }

    res.json({
      exportedAt: new Date().toISOString(),
      version: 1,
      products: db.products,
      categories: db.categories,
      collections: db.collections,
      discounts: db.discounts,
      homepage: db.homepage,
      pages: db.pages,
      settings: db.settings,
      uploads: uploadsMap,
    });
  });

  // Restore store JSON backup (restores uploaded images to disk + PostgreSQL + store state)
  app.post('/api/admin/import-backup', requireAdmin, async (req, res) => {
    const payload = req.body as {
      products?: Product[];
      categories?: CategoryItem[];
      collections?: CollectionItem[];
      discounts?: DiscountCode[];
      homepage?: HomepageCMS;
      pages?: Record<string, CustomerServicePageCMS>;
      settings?: StoreSettings;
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
          fileObj.mime === 'image/png' || fileObj.mime === 'image/webp' ? fileObj.mime : 'image/jpeg';
        const resolved = path.resolve(UPLOADS_DIR, fname);
        if (!resolved.startsWith(UPLOADS_DIR + path.sep)) continue;
        const buffer = Buffer.from(fileObj.base64, 'base64');
        fs.writeFileSync(resolved, buffer);
        if (pgPool) {
          await pgPool
            .query(
              `INSERT INTO guttians_uploads (filename, mime, data_base64)
               VALUES ($1, $2, $3)
               ON CONFLICT (filename) DO UPDATE SET mime = EXCLUDED.mime, data_base64 = EXCLUDED.data_base64`,
              [fname, mime, fileObj.base64]
            )
            .catch(() => {});
        }
      }
    }

    db.products = payload.products;
    if (Array.isArray(payload.categories)) db.categories = payload.categories;
    if (Array.isArray(payload.collections)) db.collections = payload.collections;
    if (Array.isArray(payload.discounts)) db.discounts = payload.discounts;
    if (payload.homepage) db.homepage = payload.homepage;
    if (payload.pages) db.pages = { ...db.pages, ...payload.pages };
    if (payload.settings) db.settings = { ...db.settings, ...payload.settings };

    saveStore(db);
    res.json({ ok: true, restoredProducts: db.products.length });
  });

  app.post('/api/admin/products', requireAdmin, (req, res) => {
    const body = req.body;
    const name = typeof body?.name === 'string' ? body.name.trim() : '';
    const price = parseUsdAmount(body?.price);
    if (!name || !Number.isFinite(price) || price <= 0) {
      res.status(400).json({ error: 'Product name and positive USD price are required.' });
      return;
    }
    const sizes: SizeCode[] = Array.isArray(body.sizes) && body.sizes.length > 0 ? body.sizes : ['XS', 'S', 'M', 'L'];
    const stockBySize: Partial<Record<SizeCode, number>> = {};
    let totalStock = 0;
    for (const s of sizes) {
      const qty = Math.max(0, Math.floor(Number(body.stockBySize?.[s] ?? 5)));
      stockBySize[s] = qty;
      totalStock += qty;
    }
    const product: Product = {
      id: `prod_${crypto.randomBytes(5).toString('hex')}`,
      slug: body.slug ? slugify(String(body.slug)) : `${slugify(name)}-${crypto.randomBytes(2).toString('hex')}`,
      name,
      price,
      category: String(body.category || 'Dresses'),
      subcategory: String(body.subcategory || body.category || 'Dresses'),
      collection: String(body.collection || 'Civilization I'),
      style: String(body.style || 'Minimalist'),
      description: String(body.description || ''),
      composition: String(body.composition || '100% Natural Fibres'),
      careInstructions: String(body.careInstructions || 'Specialist dry clean only.'),
      modelMeasurements: String(body.modelMeasurements || ''),
      garmentMeasurements: String(body.garmentMeasurements || ''),
      sizes,
      colors: Array.isArray(body.colors) && body.colors.length > 0 ? body.colors : [{ name: 'Warm Ivory', hex: '#F5F2EC' }],
      images:
        Array.isArray(body.images) && body.images.length > 0
          ? body.images.map(sanitizeUrl).filter(Boolean)
          : ['/src/assets/images/lookbook_draped_dress_1796155629943.jpg'],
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
    saveStore(db);
    res.status(201).json({ product });
  });

  app.put('/api/admin/products/:id', requireAdmin, (req, res) => {
    const idx = db.products.findIndex((p) => p.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    const existing = db.products[idx];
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
    const updated: Product = {
      ...existing,
      name: typeof body.name === 'string' && body.name.trim() ? body.name.trim() : existing.name,
      slug: typeof body.slug === 'string' && body.slug.trim() ? slugify(body.slug) : existing.slug,
      price: Number.isFinite(parsedPrice) && parsedPrice > 0 ? parsedPrice : existing.price,
      category: typeof body.category === 'string' ? body.category : existing.category,
      subcategory: typeof body.subcategory === 'string' ? body.subcategory : existing.subcategory,
      collection: typeof body.collection === 'string' ? body.collection : existing.collection,
      style: typeof body.style === 'string' ? body.style : existing.style,
      description: typeof body.description === 'string' ? body.description : existing.description,
      composition: typeof body.composition === 'string' ? body.composition : existing.composition,
      careInstructions: typeof body.careInstructions === 'string' ? body.careInstructions : existing.careInstructions,
      modelMeasurements: typeof body.modelMeasurements === 'string' ? body.modelMeasurements : existing.modelMeasurements,
      garmentMeasurements: typeof body.garmentMeasurements === 'string' ? body.garmentMeasurements : existing.garmentMeasurements,
      sizes,
      colors: Array.isArray(body.colors) && body.colors.length > 0 ? body.colors : existing.colors,
      images: Array.isArray(body.images) && body.images.length > 0 ? body.images.map(sanitizeUrl).filter(Boolean) : existing.images,
      stockBySize,
      totalStock,
      status: body.status === 'active' || body.status === 'draft' || body.status === 'archived' ? body.status : existing.status,
      isNewArrival: typeof body.isNewArrival === 'boolean' ? body.isNewArrival : existing.isNewArrival,
      isFeatured: typeof body.isFeatured === 'boolean' ? body.isFeatured : existing.isFeatured,
      isBestseller: typeof body.isBestseller === 'boolean' ? body.isBestseller : existing.isBestseller,
      tags: Array.isArray(body.tags) ? body.tags.map(String) : existing.tags,
    };
    db.products[idx] = updated;
    saveStore(db);
    res.json({ product: updated });
  });

  app.delete('/api/admin/products/:id', requireAdmin, (req, res) => {
    const before = db.products.length;
    db.products = db.products.filter((p) => p.id !== req.params.id);
    if (db.products.length === before) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    saveStore(db);
    res.json({ ok: true });
  });

  app.put('/api/admin/categories', requireAdmin, (req, res) => {
    if (!Array.isArray(req.body?.categories)) {
      res.status(400).json({ error: 'Categories array required.' });
      return;
    }
    db.categories = req.body.categories;
    saveStore(db);
    res.json({ categories: db.categories });
  });

  app.put('/api/admin/collections', requireAdmin, (req, res) => {
    if (!Array.isArray(req.body?.collections)) {
      res.status(400).json({ error: 'Collections array required.' });
      return;
    }
    db.collections = req.body.collections;
    saveStore(db);
    res.json({ collections: db.collections });
  });

  app.put('/api/admin/orders/:id', requireAdmin, (req, res) => {
    const order = db.orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    const validStatuses = ['pending', 'processing', 'shipped', 'delivered', 'cancelled'];
    if (validStatuses.includes(req.body?.status)) {
      order.status = req.body.status;
    }
    if (typeof req.body?.trackingNumber === 'string') {
      order.trackingNumber = req.body.trackingNumber.trim();
    }
    saveStore(db);
    res.json({ order });
  });

  app.post('/api/admin/discounts', requireAdmin, (req, res) => {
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
    saveStore(db);
    res.status(201).json({ discount });
  });

  app.put('/api/admin/discounts/:id', requireAdmin, (req, res) => {
    const d = db.discounts.find((item) => item.id === req.params.id);
    if (!d) {
      res.status(404).json({ error: 'Discount not found.' });
      return;
    }
    if (typeof req.body?.active === 'boolean') d.active = req.body.active;
    saveStore(db);
    res.json({ discount: d });
  });

  app.delete('/api/admin/discounts/:id', requireAdmin, (req, res) => {
    db.discounts = db.discounts.filter((d) => d.id !== req.params.id);
    saveStore(db);
    res.json({ ok: true });
  });

  app.put('/api/admin/homepage', requireAdmin, (req, res) => {
    if (!req.body?.homepage) {
      res.status(400).json({ error: 'Homepage CMS payload required.' });
      return;
    }
    db.homepage = req.body.homepage;
    saveStore(db);
    res.json({ homepage: db.homepage });
  });

  app.put('/api/admin/pages/:slug', requireAdmin, (req, res) => {
    const slug = req.params.slug;
    if (!db.pages[slug] || !req.body?.page) {
      res.status(404).json({ error: 'Page not found.' });
      return;
    }
    db.pages[slug] = req.body.page;
    saveStore(db);
    res.json({ page: db.pages[slug] });
  });

  app.put('/api/admin/settings', requireAdmin, (req, res) => {
    if (!req.body?.settings) {
      res.status(400).json({ error: 'Settings payload required.' });
      return;
    }
    db.settings = { ...db.settings, ...req.body.settings, currency: 'USD', market: 'United States' };
    saveStore(db);
    res.json({ settings: db.settings });
  });

  app.put('/api/admin/inquiries/:id', requireAdmin, (req, res) => {
    const inq = db.inquiries.find((i) => i.id === req.params.id);
    if (!inq) {
      res.status(404).json({ error: 'Inquiry not found.' });
      return;
    }
    inq.status = req.body?.status === 'reviewed' ? 'reviewed' : 'new';
    saveStore(db);
    res.json({ inquiry: inq });
  });

  // Safe image upload inside public/uploads/ (and PostgreSQL if configured)
  app.post('/api/admin/upload', requireAdmin, async (req, res) => {
    const dataUrl = typeof req.body?.dataUrl === 'string' ? req.body.dataUrl : '';
    const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
    if (!match) {
      res.status(400).json({ error: 'Only JPEG, PNG, or WebP images are supported.' });
      return;
    }
    const mime = match[1];
    const base64Data = match[2];
    const buffer = Buffer.from(base64Data, 'base64');
    if (buffer.length > 5 * 1024 * 1024) {
      res.status(413).json({ error: 'Image must be 5MB or smaller.' });
      return;
    }
    const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
    const fileName = `guttians_${Date.now()}_${crypto.randomBytes(4).toString('hex')}.${ext}`;
    const resolved = path.resolve(UPLOADS_DIR, fileName);
    if (!resolved.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid upload path.' });
      return;
    }
    ensureDirs();
    fs.writeFileSync(resolved, buffer);
    if (pgPool) {
      await pgPool
        .query(
          `INSERT INTO guttians_uploads (filename, mime, data_base64)
           VALUES ($1, $2, $3)
           ON CONFLICT (filename) DO UPDATE SET mime = EXCLUDED.mime, data_base64 = EXCLUDED.data_base64`,
          [fileName, mime, base64Data]
        )
        .catch((err) => console.error('Upload DB persist error:', err));
    }
    res.status(201).json({ url: `/uploads/${fileName}` });
  });

  // SEO: robots.txt & sitemap.xml
  app.get('/robots.txt', (req, res) => {
    const baseUrl = getBaseUrl(req);
    res.type('text/plain').send(
      `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /checkout\n\nSitemap: ${baseUrl}/sitemap.xml\n`
    );
  });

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

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    (u) => `  <url>
    <loc>${escapeXml(baseUrl + u)}</loc>
    <changefreq>weekly</changefreq>
  </url>`
  )
  .join('\n')}
</urlset>`;
    res.type('application/xml').send(xml);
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

  app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `GUTTIANS server listening on http://0.0.0.0:${PORT} (storage: ${pgPool ? 'PostgreSQL + local JSON' : 'local JSON'})`
    );
  });
}

createApp();
