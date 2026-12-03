import type { CountryRule, ExchangeRatesState, RoundingRule } from '../src/types.ts';

// Deterministic initial reference baseline used only until first live network fetch succeeds
const BASELINE_USD_RATES: Record<string, number> = {
  USD: 1,
  AED: 3.6725,
  AUD: 1.54,
  BGN: 1.81,
  BRL: 5.75,
  CAD: 1.39,
  CZK: 23.4,
  DKK: 6.91,
  EUR: 0.925,
  GBP: 0.788,
  HUF: 378,
  ILS: 3.72,
  JPY: 152.5,
  MAD: 9.95,
  MXN: 20.1,
  NGN: 1620,
  NZD: 1.67,
  PKR: 278,
  PLN: 4.02,
  RON: 4.61,
  SAR: 3.75,
  SEK: 10.65,
  SGD: 1.34,
};

export function createInitialFxState(): ExchangeRatesState {
  const now = new Date().toISOString();
  return {
    baseCurrency: 'USD',
    source: 'Initial Baseline (Awaiting Live Sync)',
    lastUpdatedAt: now,
    nextRefreshAt: now,
    status: 'cached_fallback',
    globalMarginPercent: 0,
    rawRates: { ...BASELINE_USD_RATES },
    rates: { ...BASELINE_USD_RATES },
  };
}

export function applyGlobalMarginToRates(
  rawRates: Record<string, number>,
  globalMarginPercent: number
): Record<string, number> {
  const factor = 1 + (Number.isFinite(globalMarginPercent) ? globalMarginPercent : 0) / 100;
  const out: Record<string, number> = { USD: 1 };
  for (const [code, val] of Object.entries(rawRates)) {
    const upper = code.toUpperCase();
    if (upper === 'USD') {
      out.USD = 1;
    } else if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
      out[upper] = Number((val * factor).toFixed(6));
    }
  }
  return out;
}

export async function refreshLiveExchangeRates(
  current: ExchangeRatesState,
  force = false
): Promise<ExchangeRatesState> {
  const nowMs = Date.now();
  const nextRefreshMs = current.nextRefreshAt ? Date.parse(current.nextRefreshAt) : 0;
  if (!force && current.status === 'live' && Number.isFinite(nextRefreshMs) && nowMs < nextRefreshMs) {
    return current;
  }

  const apiKey = process.env.EXCHANGE_RATE_API_KEY?.trim() || '';
  const candidateEndpoints: Array<{ url: string; label: string; parser: (json: Record<string, unknown>) => Record<string, number> | null }> = [];

  if (apiKey) {
    candidateEndpoints.push({
      url: `https://v6.exchangerate-api.com/v6/${encodeURIComponent(apiKey)}/latest/USD`,
      label: 'ExchangeRate-API v6 Live',
      parser: (json) => {
        if (json?.result === 'success' && json.conversion_rates && typeof json.conversion_rates === 'object') {
          return json.conversion_rates as Record<string, number>;
        }
        return null;
      },
    });
  }

  candidateEndpoints.push({
    url: 'https://open.er-api.com/v6/latest/USD',
    label: 'Open ExchangeRate-API (ECB/Global Live)',
    parser: (json) => {
      if (json?.result === 'success' && json.rates && typeof json.rates === 'object') {
        return json.rates as Record<string, number>;
      }
      return null;
    },
  });

  candidateEndpoints.push({
    url: 'https://api.frankfurter.app/latest?from=USD',
    label: 'Frankfurter ECB Live Feed',
    parser: (json) => {
      if (json?.rates && typeof json.rates === 'object') {
        return { USD: 1, ...(json.rates as Record<string, number>) };
      }
      return null;
    },
  });

  let lastError = 'All live exchange rate providers unreachable.';

  for (const endpoint of candidateEndpoints) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 7000);
      const res = await fetch(endpoint.url, { signal: controller.signal });
      clearTimeout(timeout);
      if (!res.ok) {
        lastError = `${endpoint.label} returned HTTP ${res.status}`;
        continue;
      }
      const json = (await res.json()) as Record<string, unknown>;
      const parsedRates = endpoint.parser(json);
      if (!parsedRates) {
        lastError = `${endpoint.label} returned unexpected payload`;
        continue;
      }

      const mergedRaw: Record<string, number> = { ...current.rawRates, ...BASELINE_USD_RATES };
      for (const [k, v] of Object.entries(parsedRates)) {
        if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
          mergedRaw[k.toUpperCase()] = v;
        }
      }
      mergedRaw.USD = 1;

      const updatedAt = new Date().toISOString();
      const refreshHours = apiKey ? 6 : 12;
      const nextRefreshAt = new Date(Date.now() + refreshHours * 60 * 60 * 1000).toISOString();

      return {
        baseCurrency: 'USD',
        source: endpoint.label,
        lastUpdatedAt: updatedAt,
        nextRefreshAt,
        status: 'live',
        globalMarginPercent: current.globalMarginPercent || 0,
        rawRates: mergedRaw,
        rates: applyGlobalMarginToRates(mergedRaw, current.globalMarginPercent || 0),
      };
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
    }
  }

  // Fallback safely to cached valid rates without inventing random figures
  return {
    ...current,
    status: 'cached_fallback',
    lastError,
    rates: applyGlobalMarginToRates(current.rawRates, current.globalMarginPercent || 0),
  };
}

export function getEffectiveCountryRate(country: CountryRule, fx: ExchangeRatesState): number {
  if (country.currency.toUpperCase() === 'USD') return 1;
  if (country.useManualRate && typeof country.manualRate === 'number' && country.manualRate > 0) {
    return country.manualRate;
  }
  const baseRaw =
    fx.rawRates[country.currency.toUpperCase()] ??
    fx.rates[country.currency.toUpperCase()] ??
    BASELINE_USD_RATES[country.currency.toUpperCase()] ??
    1;
  const totalMargin = (fx.globalMarginPercent || 0) + (country.marginPercent || 0);
  return Number((baseRaw * (1 + totalMargin / 100)).toFixed(6));
}

export function roundCurrencyAmount(value: number, rule: RoundingRule): number {
  if (!Number.isFinite(value)) return 0;
  switch (rule) {
    case 'nearest_int':
      return Math.round(value);
    case 'point_99': {
      const whole = Math.floor(value);
      return whole <= 0 ? Math.round(value * 100) / 100 : Number((whole + 0.99).toFixed(2));
    }
    case 'nearest_5':
      return Math.max(0, Math.round(value / 5) * 5);
    case 'two_decimals':
    default:
      return Math.round(value * 100) / 100;
  }
}

export function convertUsdAmount(
  usd: number,
  rate: number,
  rule: RoundingRule,
  currencyCode: string
): number {
  if (currencyCode.toUpperCase() === 'USD') {
    return Math.round(usd * 100) / 100;
  }
  return roundCurrencyAmount(usd * rate, rule);
}
