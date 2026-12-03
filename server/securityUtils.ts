import crypto from 'node:crypto';
import type {
  CheckoutQuoteResponse,
  CountryRule,
  DiscountCode,
  ExchangeRatesState,
  Product,
  ShippingMethodConfig,
} from '../src/types.ts';
import { ISRAEL_RESTRICTION_STATEMENT_TR } from './countriesSeed.ts';
import { convertUsdAmount, getEffectiveCountryRate } from './fxService.ts';

// --- Password & Rate Limiting ---

export function isStrongAdminPassword(password: string): boolean {
  if (typeof password !== 'string' || password.length < 10) return false;
  const hasUpper = /[A-Z]/.test(password);
  const hasLower = /[a-z]/.test(password);
  const hasDigit = /\d/.test(password);
  return hasUpper && hasLower && hasDigit;
}

interface RateBucket {
  timestamps: number[];
}

export function createRateLimiter(windowMs: number, maxAttempts: number) {
  const buckets = new Map<string, RateBucket>();

  return {
    check(key: string): { allowed: boolean; retryAfterSec: number } {
      const now = Date.now();
      const bucket = buckets.get(key) || { timestamps: [] };
      bucket.timestamps = bucket.timestamps.filter((t) => now - t < windowMs);
      if (bucket.timestamps.length >= maxAttempts) {
        const oldest = bucket.timestamps[0] || now;
        const retryAfterSec = Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000));
        buckets.set(key, bucket);
        return { allowed: false, retryAfterSec };
      }
      bucket.timestamps.push(now);
      buckets.set(key, bucket);
      return { allowed: true, retryAfterSec: 0 };
    },
    reset(key: string) {
      buckets.delete(key);
    },
  };
}

// --- RFC 6238 TOTP (Google Authenticator / 1Password / Authy compatible) ---

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function base32Encode(buffer: Buffer): string {
  let bits = 0;
  let value = 0;
  let output = '';
  for (const byte of buffer) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

export function base32Decode(input: string): Buffer {
  const clean = input.toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];
  for (const ch of clean) {
    const idx = BASE32_ALPHABET.indexOf(ch);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

export function generateTotpSecret(): string {
  return base32Encode(crypto.randomBytes(20));
}

export function buildOtpAuthUri(email: string, secret: string, issuer = 'GUTTIANS Studio'): string {
  const label = encodeURIComponent(`${issuer}:${email}`);
  return `otpauth://totp/${label}?secret=${encodeURIComponent(secret)}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=30`;
}

function hotp(secretBuffer: Buffer, counter: number): string {
  const counterBuf = Buffer.alloc(8);
  let tmp = counter;
  for (let i = 7; i >= 0; i--) {
    counterBuf[i] = tmp & 0xff;
    tmp = Math.floor(tmp / 256);
  }
  const hmac = crypto.createHmac('sha1', secretBuffer).update(counterBuf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const codeInt =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  return String(codeInt % 1_000_000).padStart(6, '0');
}

export function verifyTotpCode(secret: string, token: string): boolean {
  const cleanToken = String(token || '').replace(/\s+/g, '');
  if (!/^\d{6}$/.test(cleanToken)) return false;
  const key = base32Decode(secret);
  if (key.length === 0) return false;
  const step = Math.floor(Date.now() / 30_000);
  for (let drift = -1; drift <= 1; drift++) {
    const expected = hotp(key, step + drift);
    if (
      crypto.timingSafeEqual(Buffer.from(expected, 'utf8'), Buffer.from(cleanToken, 'utf8'))
    ) {
      return true;
    }
  }
  return false;
}

// --- Rich Product HTML Sanitizer (XSS protection without stripping editorial markup) ---

const ALLOWED_TAGS = new Set([
  'h1', 'h2', 'h3', 'h4', 'p', 'br', 'hr',
  'strong', 'b', 'em', 'i', 'u', 's',
  'ul', 'ol', 'li', 'blockquote',
  'table', 'thead', 'tbody', 'tr', 'th', 'td',
  'a', 'img', 'figure', 'figcaption',
  'video', 'source', 'iframe', 'div', 'span',
]);

function isSafeMediaOrLinkUrl(raw: string, allowEmbed = false): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/')) return true;
  if (trimmed.startsWith('mailto:')) return true;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    if (allowEmbed) {
      const h = parsed.hostname.toLowerCase();
      return (
        h === 'www.youtube.com' ||
        h === 'youtube.com' ||
        h === 'player.vimeo.com' ||
        h === 'www.youtube-nocookie.com'
      );
    }
    return true;
  } catch {
    return false;
  }
}

export function sanitizeRichHtml(input: unknown): string {
  if (typeof input !== 'string') return '';
  // Remove dangerous tags and their contents first
  let clean = input
    .replace(/<(script|style|object|embed|form|input|button|textarea|select|meta|link|base)[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<(script|style|object|embed|form|input|button|textarea|select|meta|link|base)[^>]*\/?>/gi, '');

  // Strip event handlers & javascript: / vbscript: payloads
  clean = clean.replace(/<(\/?)([a-zA-Z0-9-]+)([^>]*)>/g, (_match, slash: string, rawTag: string, rawAttrs: string) => {
    const tag = rawTag.toLowerCase();
    if (!ALLOWED_TAGS.has(tag)) return '';
    if (slash === '/') return `</${tag}>`;

    const safeAttrs: string[] = [];
    const attrRegex = /([a-zA-Z0-9-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g;
    let m: RegExpExecArray | null;
    while ((m = attrRegex.exec(rawAttrs)) !== null) {
      const attrName = m[1].toLowerCase();
      const attrVal = (m[2] ?? m[3] ?? m[4] ?? '').trim();

      if (attrName.startsWith('on')) continue;

      if (tag === 'a' && attrName === 'href' && isSafeMediaOrLinkUrl(attrVal)) {
        safeAttrs.push(`href="${attrVal.replace(/"/g, '&quot;')}" rel="noopener noreferrer" target="_blank"`);
      } else if (tag === 'img' && attrName === 'src' && isSafeMediaOrLinkUrl(attrVal)) {
        safeAttrs.push(`src="${attrVal.replace(/"/g, '&quot;')}"`);
      } else if ((tag === 'video' || tag === 'source') && attrName === 'src' && isSafeMediaOrLinkUrl(attrVal)) {
        safeAttrs.push(`src="${attrVal.replace(/"/g, '&quot;')}"`);
      } else if (tag === 'iframe' && attrName === 'src' && isSafeMediaOrLinkUrl(attrVal, true)) {
        safeAttrs.push(`src="${attrVal.replace(/"/g, '&quot;')}" allowfullscreen`);
      } else if (
        (attrName === 'alt' || attrName === 'title' || attrName === 'width' || attrName === 'height' || attrName === 'controls' || attrName === 'type') &&
        !/javascript:|expression\(/i.test(attrVal)
      ) {
        safeAttrs.push(`${attrName}="${attrVal.replace(/"/g, '&quot;')}"`);
      } else if (attrName === 'class' && /^[a-zA-Z0-9 _-]+$/.test(attrVal)) {
        safeAttrs.push(`class="${attrVal}"`);
      }
    }

    if (tag === 'video' && !safeAttrs.some((a) => a.startsWith('controls='))) {
      safeAttrs.push('controls="controls"');
    }

    return `<${tag}${safeAttrs.length ? ' ' + safeAttrs.join(' ') : ''}>`;
  });

  return clean.trim();
}

// --- Global Checkout Quote, Shipping, Tax & Israel Restriction Engine ---

export interface QuoteItemInput {
  product: Product;
  quantity: number;
}

export async function calculateCheckoutQuote(params: {
  countryCode: string;
  shippingCountryCode?: string;
  billingCountryCode?: string;
  regionState?: string;
  postalCode?: string;
  shippingMethod?: 'standard' | 'express';
  items: QuoteItemInput[];
  discount?: DiscountCode | null;
  countries: CountryRule[];
  fx: ExchangeRatesState;
}): Promise<CheckoutQuoteResponse> {
  const {
    countryCode,
    shippingCountryCode,
    billingCountryCode,
    regionState = '',
    items,
    discount,
    countries,
    fx,
  } = params;

  const normalizeCode = (c?: string) => (c || '').trim().toUpperCase();
  const primaryCode = normalizeCode(shippingCountryCode || countryCode || 'US');
  const billCode = normalizeCode(billingCountryCode || primaryCode);

  const primaryCountry =
    countries.find((c) => c.code.toUpperCase() === primaryCode) ||
    countries.find((c) => c.code === 'US')!;

  const billingCountry = countries.find((c) => c.code.toUpperCase() === billCode);

  const fxRate = getEffectiveCountryRate(primaryCountry, fx);
  const warnings: string[] = [];

  // Hard policy check on selected, delivery, OR billing country
  const isBlockedIsrael =
    primaryCode === 'IL' ||
    billCode === 'IL' ||
    normalizeCode(countryCode) === 'IL' ||
    primaryCountry.restrictedPolicy ||
    billingCountry?.restrictedPolicy;

  if (isBlockedIsrael || !primaryCountry.salesEnabled) {
    const msg =
      isBlockedIsrael
        ? primaryCountry.restrictionReason || ISRAEL_RESTRICTION_STATEMENT_TR
        : `Orders are currently not open for ${primaryCountry.name}.`;

    return {
      allowed: false,
      restrictedPolicy: Boolean(isBlockedIsrael),
      restrictionMessage: msg,
      countryCode: primaryCountry.code,
      countryName: primaryCountry.name,
      displayCurrency: primaryCountry.currency,
      fxRate,
      roundingRule: primaryCountry.roundingRule,
      settlementCurrency: 'USD',
      subtotalUsd: 0,
      discountUsd: 0,
      shippingUsd: 0,
      taxUsd: 0,
      dutyUsd: 0,
      totalUsd: 0,
      displaySubtotal: 0,
      displayDiscount: 0,
      displayShipping: 0,
      displayTax: 0,
      displayDuty: 0,
      displayTotal: 0,
      taxName: primaryCountry.tax.taxName,
      taxIncludedInPrice: primaryCountry.tax.includedInPrice,
      minOrderUsd: primaryCountry.shipping.minOrderUsd,
      freeShippingThresholdUsd: primaryCountry.shipping.freeShippingThresholdUsd,
      freeShippingEnabled: primaryCountry.shipping.freeShippingEnabled,
      availableMethods: [],
      warnings: [msg],
    };
  }

  let subtotalUsd = 0;
  let totalWeightKg = 0;

  for (const entry of items) {
    subtotalUsd += entry.product.price * entry.quantity;
    const itemWeight = typeof entry.product.weightKg === 'number' && entry.product.weightKg > 0 ? entry.product.weightKg : 0.65;
    totalWeightKg += itemWeight * entry.quantity;
  }
  subtotalUsd = Math.round(subtotalUsd * 100) / 100;

  // Check excluded products or excluded regions
  const excludedProduct = items.find((i) =>
    primaryCountry.shipping.excludedProductIds.includes(i.product.id)
  );
  if (excludedProduct) {
    warnings.push(`${excludedProduct.product.name} cannot be shipped to ${primaryCountry.name}.`);
  }

  const cleanRegion = regionState.trim().toUpperCase();
  if (
    cleanRegion &&
    primaryCountry.shipping.excludedRegions.some((r) => r.trim().toUpperCase() === cleanRegion)
  ) {
    warnings.push(`Delivery is excluded for region/state "${cleanRegion}" in ${primaryCountry.name}.`);
  }

  // Min order check
  if (primaryCountry.shipping.minOrderUsd > 0 && subtotalUsd < primaryCountry.shipping.minOrderUsd) {
    warnings.push(
      `Minimum order amount for ${primaryCountry.name} is $${primaryCountry.shipping.minOrderUsd} USD.`
    );
  }

  // Discount
  let discountUsd = 0;
  if (discount && discount.active) {
    discountUsd =
      discount.type === 'percentage'
        ? Math.round(subtotalUsd * discount.value) / 100
        : Math.min(subtotalUsd, Math.round(discount.value * 100) / 100);
  }
  const discountedSubtotal = Math.max(0, Math.round((subtotalUsd - discountUsd) * 100) / 100);

  // Shipping Method Resolution
  const activeMethods: ShippingMethodConfig[] = primaryCountry.shipping.methods.filter((m) => m.active);
  const requestedMethod = params.shippingMethod === 'express' ? 'express' : 'standard';
  const chosenMethod =
    activeMethods.find((m) => m.code === requestedMethod) ||
    activeMethods[0] || {
      id: 'fallback_std',
      code: 'standard',
      label: 'Standard International Courier',
      carrier: 'DHL Express',
      estimatedDays: '4–7 business days',
      rateUsd: primaryCountry.shipping.flatRateUsd,
      active: true,
    };

  let shippingUsd = chosenMethod.rateUsd;

  // Tiered order-value shipping override (if configured)
  if (primaryCountry.shipping.orderValueTiers.length > 0 && chosenMethod.code === 'standard') {
    const matchedTier = primaryCountry.shipping.orderValueTiers.find(
      (t) =>
        discountedSubtotal >= t.minSubtotalUsd &&
        (t.maxSubtotalUsd === null || discountedSubtotal <= t.maxSubtotalUsd)
    );
    if (matchedTier) {
      shippingUsd = matchedTier.rateUsd;
    }
  }

  // Weight-based increment
  if (primaryCountry.shipping.weightRatePerKgUsd > 0) {
    shippingUsd += totalWeightKg * primaryCountry.shipping.weightRatePerKgUsd;
  }

  // Free shipping threshold
  if (
    chosenMethod.code === 'standard' &&
    primaryCountry.shipping.freeShippingEnabled &&
    primaryCountry.shipping.freeShippingThresholdUsd > 0 &&
    discountedSubtotal >= primaryCountry.shipping.freeShippingThresholdUsd
  ) {
    shippingUsd = 0;
  }

  // Shipping campaign discount
  const camp = primaryCountry.shipping.campaign;
  if (camp?.active) {
    const now = Date.now();
    const startsOk = !camp.startsAt || Date.parse(camp.startsAt) <= now;
    const endsOk = !camp.endsAt || Date.parse(camp.endsAt) >= now;
    if (startsOk && endsOk) {
      if (camp.freeShipping && chosenMethod.code === 'standard') {
        shippingUsd = 0;
      } else if (camp.discountPercent > 0) {
        shippingUsd = shippingUsd * (1 - Math.min(100, camp.discountPercent) / 100);
      }
    }
  }

  if (!primaryCountry.shipping.enabled) {
    shippingUsd = 0;
    warnings.push(`Shipping is currently paused for ${primaryCountry.name}.`);
  }

  shippingUsd = Math.max(0, Math.round(shippingUsd * 100) / 100);

  // Tax & Duty Calculation
  let taxUsd = 0;
  let dutyUsd = 0;
  const taxCfg = primaryCountry.tax;

  if (taxCfg.enabled && subtotalUsd > 0) {
    const aboveExempt = taxCfg.exemptThresholdUsd <= 0 || discountedSubtotal >= taxCfg.exemptThresholdUsd;
    if (aboveExempt) {
      const regionRate = cleanRegion && typeof taxCfg.regionRates[cleanRegion] === 'number'
        ? taxCfg.regionRates[cleanRegion]
        : null;

      // Optional live TaxJar external lookup if TAX_API_KEY configured for US
      let externalTaxTotal: number | null = null;
      const taxApiKey = process.env.TAX_API_KEY?.trim() || '';
      if (taxApiKey && primaryCountry.code === 'US' && cleanRegion && params.postalCode) {
        try {
          const controller = new AbortController();
          const tOut = setTimeout(() => controller.abort(), 3500);
          const tjRes = await fetch('https://api.taxjar.com/v2/taxes', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${taxApiKey}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              to_country: 'US',
              to_state: cleanRegion,
              to_zip: params.postalCode.trim(),
              amount: discountedSubtotal,
              shipping: taxCfg.taxShipping ? shippingUsd : 0,
            }),
            signal: controller.signal,
          });
          clearTimeout(tOut);
          if (tjRes.ok) {
            const tjJson = (await tjRes.json()) as { tax?: { amount_to_collect?: number } };
            if (typeof tjJson?.tax?.amount_to_collect === 'number') {
              externalTaxTotal = tjJson.tax.amount_to_collect;
            }
          }
        } catch {
          // Fall back gracefully to configured region/country rate
        }
      }

      if (externalTaxTotal !== null) {
        taxUsd = Math.round(externalTaxTotal * 100) / 100;
      } else {
        let computedTax = 0;
        const discountFactor = subtotalUsd > 0 ? discountedSubtotal / subtotalUsd : 1;
        for (const item of items) {
          const catRate = taxCfg.categoryRates[item.product.category];
          const effectiveRate =
            typeof catRate === 'number'
              ? catRate
              : regionRate !== null
              ? regionRate
              : taxCfg.ratePercent;
          const lineNet = item.product.price * item.quantity * discountFactor;
          if (taxCfg.includedInPrice) {
            computedTax += lineNet - lineNet / (1 + effectiveRate / 100);
          } else {
            computedTax += (lineNet * effectiveRate) / 100;
          }
        }
        if (taxCfg.taxShipping && shippingUsd > 0) {
          const shipRate = regionRate !== null ? regionRate : taxCfg.ratePercent;
          if (taxCfg.includedInPrice) {
            computedTax += shippingUsd - shippingUsd / (1 + shipRate / 100);
          } else {
            computedTax += (shippingUsd * shipRate) / 100;
          }
        }
        taxUsd = Math.round(computedTax * 100) / 100;
      }
    }

    if (taxCfg.collectDutiesAtCheckout && taxCfg.dutyRatePercent > 0) {
      dutyUsd = Math.round((discountedSubtotal * taxCfg.dutyRatePercent) / 100 * 100) / 100;
    }
  }

  const taxAddedToTotal = taxCfg.includedInPrice ? 0 : taxUsd;
  const totalUsd = Math.max(
    0,
    Math.round((discountedSubtotal + shippingUsd + taxAddedToTotal + dutyUsd) * 100) / 100
  );

  const curr = primaryCountry.currency;
  const rule = primaryCountry.roundingRule;

  return {
    allowed: warnings.length === 0,
    restrictedPolicy: false,
    countryCode: primaryCountry.code,
    countryName: primaryCountry.name,
    displayCurrency: curr,
    fxRate,
    roundingRule: rule,
    settlementCurrency: 'USD',
    subtotalUsd,
    discountUsd,
    shippingUsd,
    taxUsd,
    dutyUsd,
    totalUsd,
    displaySubtotal: convertUsdAmount(subtotalUsd, fxRate, rule, curr),
    displayDiscount: convertUsdAmount(discountUsd, fxRate, rule, curr),
    displayShipping: convertUsdAmount(shippingUsd, fxRate, rule, curr),
    displayTax: convertUsdAmount(taxUsd, fxRate, rule, curr),
    displayDuty: convertUsdAmount(dutyUsd, fxRate, rule, curr),
    displayTotal: convertUsdAmount(totalUsd, fxRate, rule, curr),
    taxName: taxCfg.taxName,
    taxIncludedInPrice: taxCfg.includedInPrice,
    minOrderUsd: primaryCountry.shipping.minOrderUsd,
    freeShippingThresholdUsd: primaryCountry.shipping.freeShippingThresholdUsd,
    freeShippingEnabled: primaryCountry.shipping.freeShippingEnabled,
    availableMethods: activeMethods,
    selectedMethod: chosenMethod,
    warnings,
  };
}
