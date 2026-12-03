import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type {
  AnnouncementMessage,
  BannerItem,
  BrandingAssets,
  CartItem,
  CategoryItem,
  CollectionItem,
  CountryRule,
  CustomerServicePageCMS,
  ExchangeRatesState,
  HomepageCMS,
  MarketingConfig,
  Product,
  ProductReview,
  RoundingRule,
  SizeCode,
  StorePublicPayload,
  StoreSettings,
  ThemeConfig,
} from '../types';
import { getUiText, isRtlLanguage, localizeProduct, type Language } from '../i18n';

export const ISRAEL_POLICY_STATEMENT =
  "GUTTIANS olarak Filistin halkının ve Gazze'de yaşayan sivillerin maruz kaldığı ağır insani yıkıma, can kayıplarına ve hak ihlallerine karşı duruyoruz. Bu nedenle İsrail'e yönelik satış ve teslimat gerçekleştirmeme kararı aldık. Bu karar, markamızın etik ve ticari politikasıdır. İsrail teslimat adreslerine sipariş kabul edilmemektedir. Anlayışınız için teşekkür ederiz.";

export interface AuthUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: 'customer' | 'super_admin';
  preferredCountry?: string;
  preferredLang?: string;
}

interface StoreContextValue {
  loading: boolean;
  products: Product[];
  categories: CategoryItem[];
  collections: CollectionItem[];
  homepage: HomepageCMS | null;
  pages: Record<string, CustomerServicePageCMS>;
  settings: StoreSettings | null;
  countries: CountryRule[];
  fx: ExchangeRatesState | null;
  theme: ThemeConfig | null;
  previewTheme: ThemeConfig | null;
  setPreviewTheme: (t: ThemeConfig | null) => void;
  branding: BrandingAssets | null;
  announcements: AnnouncementMessage[];
  banners: BannerItem[];
  marketing: MarketingConfig | null;
  reviews: ProductReview[];
  translations: Record<string, Record<string, string>>;
  refreshStore: () => Promise<void>;

  // Language & RTL
  lang: Language;
  setLang: (lang: Language) => void;
  dir: 'ltr' | 'rtl';

  // Global Country, Currency & Restriction
  countryCode: string;
  countryRule: CountryRule | null;
  setCountryCode: (code: string, options?: { syncLang?: boolean }) => void;
  suggestedCountryCode: string | null;
  showCountrySuggestion: boolean;
  dismissCountrySuggestion: () => void;
  countrySelectorOpen: boolean;
  setCountrySelectorOpen: (open: boolean) => void;
  israelModalOpen: boolean;
  setIsraelModalOpen: (open: boolean) => void;

  // Currency Conversion & Formatting (Checkout always settles in USD)
  activeCurrency: string;
  fxRate: number;
  convertUsd: (usdAmount: number) => number;
  formatPrice: (usdAmount: number) => string;
  formatUSD: (usdAmount: number) => string;

  // Navigation
  path: string;
  searchParams: URLSearchParams;
  navigate: (to: string) => void;

  // Cart
  cart: CartItem[];
  cartCount: number;
  cartSubtotal: number;
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  addToCart: (product: Product, size: SizeCode, color: string, quantity?: number) => void;
  updateCartQuantity: (productId: string, size: SizeCode, color: string, quantity: number) => void;
  removeFromCart: (productId: string, size: SizeCode, color: string) => void;
  clearCart: () => void;

  // Wishlist, Compare & Recently Viewed
  wishlist: string[];
  toggleWishlist: (productId: string) => void;
  isWishlisted: (productId: string) => boolean;
  compareIds: string[];
  toggleCompare: (productId: string) => void;
  clearCompare: () => void;
  compareOpen: boolean;
  setCompareOpen: (open: boolean) => void;
  recentlyViewed: string[];
  recordRecentlyViewed: (productId: string) => void;

  // Search
  searchOpen: boolean;
  setSearchOpen: (open: boolean) => void;
  recentSearches: string[];
  addRecentSearch: (term: string) => void;

  // Quick View
  quickViewProduct: Product | null;
  setQuickViewProduct: (product: Product | null) => void;

  // Feedback toast
  toastMessage: string | null;
  showToast: (msg: string) => void;

  // In-memory auth tokens
  customerToken: string | null;
  customerUser: AuthUser | null;
  setCustomerAuth: (token: string | null, user: AuthUser | null) => void;
  adminToken: string | null;
  adminEmail: string | null;
  setAdminAuth: (token: string | null, email: string | null) => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

const CART_KEY = 'guttians_cart_v1';
const WISHLIST_KEY = 'guttians_wishlist_v1';
const COMPARE_KEY = 'guttians_compare_v1';
const RECENT_KEY = 'guttians_recent_v1';
const SEARCH_KEY = 'guttians_searches_v1';
const LANG_KEY = 'guttians_lang_v1';
const COUNTRY_KEY = 'guttians_country_v1';
const SUGGEST_DISMISSED_KEY = 'guttians_country_suggest_dismissed_v1';

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function roundCurrencyClient(value: number, rule: RoundingRule): number {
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

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [storeData, setStoreData] = useState<StorePublicPayload | null>(null);
  const [previewTheme, setPreviewTheme] = useState<ThemeConfig | null>(null);

  const [currentUrl, setCurrentUrl] = useState<string>(
    () => window.location.pathname + window.location.search
  );

  const [countryCode, setCountryCodeState] = useState<string>(() => {
    try {
      const raw = window.localStorage.getItem(COUNTRY_KEY);
      if (raw) {
        const parsed = raw.startsWith('"') ? JSON.parse(raw) : raw;
        if (typeof parsed === 'string' && parsed.trim()) {
          const code = parsed.trim().toUpperCase();
          return code === 'IL' ? 'US' : code;
        }
      }
    } catch {
      // ignore
    }
    return 'US';
  });

  const [lang, setLangState] = useState<Language>(() => {
    let resolved: Language = 'en';
    try {
      const urlLang = new URLSearchParams(window.location.search).get('lang');
      if (urlLang && /^[a-z]{2,3}$/i.test(urlLang)) {
        resolved = urlLang.toLowerCase();
      } else {
        const raw = window.localStorage.getItem(LANG_KEY);
        if (raw) {
          const parsed = raw.startsWith('"') ? JSON.parse(raw) : raw;
          if (typeof parsed === 'string' && parsed.trim()) {
            resolved = parsed.trim().toLowerCase();
          }
        }
      }
    } catch {
      resolved = 'en';
    }
    if (typeof document !== 'undefined') {
      document.documentElement.lang = resolved;
      document.documentElement.dir = isRtlLanguage(resolved) ? 'rtl' : 'ltr';
    }
    return resolved;
  });

  const dir: 'ltr' | 'rtl' = useMemo(() => (isRtlLanguage(lang) ? 'rtl' : 'ltr'), [lang]);

  const setLang = useCallback((next: Language) => {
    const clean = (next || 'en').trim().toLowerCase();
    setLangState(clean);
    if (typeof document !== 'undefined') {
      document.documentElement.lang = clean;
      document.documentElement.dir = isRtlLanguage(clean) ? 'rtl' : 'ltr';
    }
    try {
      window.localStorage.setItem(LANG_KEY, JSON.stringify(clean));
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = dir;
  }, [lang, dir]);

  const [suggestionDismissed, setSuggestionDismissed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(SUGGEST_DISMISSED_KEY) === '1';
    } catch {
      return false;
    }
  });

  const [countrySelectorOpen, setCountrySelectorOpen] = useState(false);
  const [israelModalOpen, setIsraelModalOpen] = useState(false);

  const [cart, setCart] = useState<CartItem[]>(() => readStorage<CartItem[]>(CART_KEY, []));
  const [wishlist, setWishlist] = useState<string[]>(() => readStorage<string[]>(WISHLIST_KEY, []));
  const [compareIds, setCompareIds] = useState<string[]>(() => readStorage<string[]>(COMPARE_KEY, []));
  const [compareOpen, setCompareOpen] = useState(false);
  const [recentlyViewed, setRecentlyViewed] = useState<string[]>(() =>
    readStorage<string[]>(RECENT_KEY, [])
  );
  const [recentSearches, setRecentSearches] = useState<string[]>(() =>
    readStorage<string[]>(SEARCH_KEY, [])
  );

  const [cartOpen, setCartOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [customerToken, setCustomerToken] = useState<string | null>(null);
  const [customerUser, setCustomerUser] = useState<AuthUser | null>(null);
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminEmail, setAdminEmail] = useState<string | null>(null);

  const refreshStore = useCallback(async () => {
    try {
      const res = await fetch('/api/store');
      if (res.ok) {
        const payload = (await res.json()) as StorePublicPayload;
        setStoreData(payload);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshStore();
  }, [refreshStore]);

  useEffect(() => {
    const onPopState = () => {
      setCurrentUrl(window.location.pathname + window.location.search);
      window.scrollTo({ top: 0, behavior: 'auto' });
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(CART_KEY, JSON.stringify(cart));
    } catch {
      // ignore
    }
  }, [cart]);

  useEffect(() => {
    try {
      window.localStorage.setItem(WISHLIST_KEY, JSON.stringify(wishlist));
    } catch {
      // ignore
    }
  }, [wishlist]);

  useEffect(() => {
    try {
      window.localStorage.setItem(COMPARE_KEY, JSON.stringify(compareIds));
    } catch {
      // ignore
    }
  }, [compareIds]);

  useEffect(() => {
    try {
      window.localStorage.setItem(RECENT_KEY, JSON.stringify(recentlyViewed));
    } catch {
      // ignore
    }
  }, [recentlyViewed]);

  useEffect(() => {
    try {
      window.localStorage.setItem(SEARCH_KEY, JSON.stringify(recentSearches));
    } catch {
      // ignore
    }
  }, [recentSearches]);

  const countries = useMemo(() => storeData?.countries ?? [], [storeData]);

  const countryRule = useMemo(() => {
    if (countries.length === 0) return null;
    return (
      countries.find((c) => c.code.toUpperCase() === countryCode.toUpperCase()) ||
      countries.find((c) => c.code === 'US') ||
      countries[0]
    );
  }, [countries, countryCode]);

  const setCountryCode = useCallback(
    (rawCode: string, options?: { syncLang?: boolean }) => {
      const code = (rawCode || 'US').trim().toUpperCase();
      if (code === 'IL') {
        setIsraelModalOpen(true);
        setCountrySelectorOpen(false);
        return;
      }

      const found = countries.find((c) => c.code.toUpperCase() === code);
      if (found && (!found.salesEnabled || found.restrictedPolicy)) {
        if (found.restrictedPolicy) {
          setIsraelModalOpen(true);
        }
        return;
      }

      setCountryCodeState(code);
      try {
        window.localStorage.setItem(COUNTRY_KEY, JSON.stringify(code));
        window.localStorage.setItem(SUGGEST_DISMISSED_KEY, '1');
        setSuggestionDismissed(true);
      } catch {
        // ignore
      }

      if (found && options?.syncLang !== false) {
        const supportsCurrent = found.supportedLangs.includes(lang);
        if (!supportsCurrent && found.defaultLang) {
          setLang(found.defaultLang);
        }
      }
    },
    [countries, lang, setLang]
  );

  const dismissCountrySuggestion = useCallback(() => {
    setSuggestionDismissed(true);
    try {
      window.localStorage.setItem(SUGGEST_DISMISSED_KEY, '1');
    } catch {
      // ignore
    }
  }, []);

  const hasSavedCountryChoice = useMemo(() => {
    try {
      return Boolean(window.localStorage.getItem(COUNTRY_KEY));
    } catch {
      return false;
    }
  }, []);

  const suggestedCountryCode = useMemo(() => {
    const s = storeData?.suggestedCountryCode?.toUpperCase();
    if (!s || s === 'IL') return null;
    const match = countries.find((c) => c.code === s && c.salesEnabled);
    return match ? match.code : null;
  }, [storeData, countries]);

  const showCountrySuggestion = useMemo(() => {
    return (
      !suggestionDismissed &&
      !hasSavedCountryChoice &&
      Boolean(suggestedCountryCode) &&
      suggestedCountryCode !== countryCode
    );
  }, [suggestionDismissed, hasSavedCountryChoice, suggestedCountryCode, countryCode]);

  // FX Rate & Currency Helpers
  const activeCurrency = countryRule?.currency || 'USD';
  const fxRate = useMemo(() => {
    const fx = storeData?.fx;
    if (!countryRule || activeCurrency.toUpperCase() === 'USD') return 1;
    if (
      countryRule.useManualRate &&
      typeof countryRule.manualRate === 'number' &&
      countryRule.manualRate > 0
    ) {
      return countryRule.manualRate;
    }
    const baseRaw =
      fx?.rawRates?.[activeCurrency.toUpperCase()] ??
      fx?.rates?.[activeCurrency.toUpperCase()] ??
      1;
    const totalMargin = (fx?.globalMarginPercent || 0) + (countryRule.marginPercent || 0);
    return Number((baseRaw * (1 + totalMargin / 100)).toFixed(6));
  }, [countryRule, activeCurrency, storeData?.fx]);

  const convertUsd = useCallback(
    (usdAmount: number): number => {
      if (activeCurrency.toUpperCase() === 'USD') {
        return Math.round(usdAmount * 100) / 100;
      }
      const rule = countryRule?.roundingRule || 'two_decimals';
      return roundCurrencyClient(usdAmount * fxRate, rule);
    },
    [activeCurrency, countryRule?.roundingRule, fxRate]
  );

  const formatPrice = useCallback(
    (usdAmount: number): string => {
      const converted = convertUsd(usdAmount);
      const zeroDecimal = activeCurrency === 'JPY' || activeCurrency === 'HUF' || countryRule?.roundingRule === 'nearest_int' || countryRule?.roundingRule === 'nearest_5';
      try {
        return new Intl.NumberFormat(lang === 'en' ? 'en-US' : lang, {
          style: 'currency',
          currency: activeCurrency,
          minimumFractionDigits: zeroDecimal && Number.isInteger(converted) ? 0 : 2,
          maximumFractionDigits: zeroDecimal && Number.isInteger(converted) ? 0 : 2,
        }).format(converted);
      } catch {
        return `${converted.toFixed(2)} ${activeCurrency}`;
      }
    },
    [convertUsd, activeCurrency, countryRule?.roundingRule, lang]
  );

  const formatUSD = useCallback((usdAmount: number): string => {
    try {
      return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD',
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }).format(usdAmount);
    } catch {
      return `$${usdAmount.toFixed(2)}`;
    }
  }, []);

  // Theme Application (Live Preview overrides Stored Theme)
  const effectiveTheme = previewTheme || storeData?.theme || null;
  useEffect(() => {
    if (!effectiveTheme) return;
    const root = document.documentElement;
    root.style.setProperty('--g-canvas', effectiveTheme.canvasBg);
    root.style.setProperty('--g-surface', effectiveTheme.surfaceBg);
    root.style.setProperty('--g-surface-alt', effectiveTheme.surfaceAltBg);
    root.style.setProperty('--g-text', effectiveTheme.textPrimary);
    root.style.setProperty('--g-text-secondary', effectiveTheme.textSecondary);
    root.style.setProperty('--g-text-muted', effectiveTheme.textMuted);
    root.style.setProperty('--g-border', effectiveTheme.borderColor);
    root.style.setProperty('--g-accent', effectiveTheme.accentBg);
    root.style.setProperty('--g-accent-text', effectiveTheme.accentText);
    root.style.setProperty('--g-btn-radius', `${effectiveTheme.buttonRadiusPx ?? 0}px`);
    root.style.setProperty('--g-card-radius', `${effectiveTheme.cardRadiusPx ?? 0}px`);
    root.style.setProperty('--g-heading-scale', String(effectiveTheme.headingScale ?? 1));
    root.style.setProperty('--g-body-size', `${effectiveTheme.bodySizePx ?? 15}px`);

    if (effectiveTheme.editorialFont) {
      root.style.setProperty('--font-serif', `"${effectiveTheme.editorialFont}", Georgia, serif`);
    }
    if (effectiveTheme.bodyFont) {
      root.style.setProperty(
        '--font-sans',
        `"${effectiveTheme.bodyFont}", "Noto Sans Arabic", "Noto Sans Hebrew", "Noto Sans JP", sans-serif`
      );
    }

    if (effectiveTheme.mode === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [effectiveTheme]);

  // Dynamic Branding Icons (Favicon & Apple Touch Icon)
  useEffect(() => {
    const b = storeData?.branding;
    if (!b) return;
    if (b.favicon) {
      let link = document.querySelector("link[rel='icon']") as HTMLLinkElement | null;
      if (!link) {
        link = document.createElement('link');
        link.rel = 'icon';
        document.head.appendChild(link);
      }
      link.href = b.favicon;
    }
    if (b.appleTouchIcon) {
      let apple = document.querySelector("link[rel='apple-touch-icon']") as HTMLLinkElement | null;
      if (!apple) {
        apple = document.createElement('link');
        apple.rel = 'apple-touch-icon';
        document.head.appendChild(apple);
      }
      apple.href = b.appleTouchIcon;
    }
  }, [storeData?.branding]);

  // Marketing Integrations (GSC Verification, GA4, Meta Pixel, Organization JSON-LD)
  useEffect(() => {
    const m = storeData?.marketing;
    if (!m) return;

    if (m.gscVerificationCode) {
      let meta = document.querySelector('meta[name="google-site-verification"]') as HTMLMetaElement | null;
      if (!meta) {
        meta = document.createElement('meta');
        meta.name = 'google-site-verification';
        document.head.appendChild(meta);
      }
      meta.content = m.gscVerificationCode;
    }

    if (m.ga4MeasurementId && !document.getElementById('guttians-ga4')) {
      const s1 = document.createElement('script');
      s1.id = 'guttians-ga4';
      s1.async = true;
      s1.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(m.ga4MeasurementId)}`;
      document.head.appendChild(s1);

      const s2 = document.createElement('script');
      s2.id = 'guttians-ga4-init';
      s2.textContent = `window.dataLayer = window.dataLayer || []; function gtag(){dataLayer.push(arguments);} gtag('js', new Date()); gtag('config', '${m.ga4MeasurementId.replace(/'/g, '')}');`;
      document.head.appendChild(s2);
    }

    if (m.metaPixelId && !document.getElementById('guttians-meta-pixel')) {
      const s = document.createElement('script');
      s.id = 'guttians-meta-pixel';
      s.textContent = `!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window, document,'script','https://connect.facebook.net/en_US/fbevents.js'); fbq('init', '${m.metaPixelId.replace(/'/g, '')}'); fbq('track', 'PageView');`;
      document.head.appendChild(s);
    }
  }, [storeData?.marketing]);

  const navigate = useCallback((to: string) => {
    const normalized = to.startsWith('/') ? to : `/${to}`;
    if (normalized !== window.location.pathname + window.location.search) {
      window.history.pushState({}, '', normalized);
      setCurrentUrl(normalized);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const parsedUrl = useMemo(() => {
    const [pathname, query = ''] = currentUrl.split('?');
    return {
      path: pathname || '/',
      searchParams: new URLSearchParams(query),
    };
  }, [currentUrl]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3000);
  }, []);

  const addToCart = useCallback(
    (product: Product, size: SizeCode, color: string, quantity = 1) => {
      const localized = localizeProduct(product, lang);
      setCart((prev) => {
        const idx = prev.findIndex(
          (i) => i.productId === product.id && i.size === size && i.color === color
        );
        if (idx >= 0) {
          const updated = [...prev];
          updated[idx] = { ...updated[idx], quantity: updated[idx].quantity + quantity };
          return updated;
        }
        return [
          ...prev,
          {
            productId: product.id,
            slug: product.slug,
            name: localized.name,
            price: product.price,
            image: product.images[0] || '',
            size,
            color,
            quantity,
          },
        ];
      });
      setCartOpen(true);
      const t = getUiText(lang);
      showToast(
        lang === 'tr'
          ? `${localized.name} (${size}) sepete eklendi`
          : `${t.product.addToBag}: ${localized.name} (${size})`
      );
    },
    [showToast, lang]
  );

  const updateCartQuantity = useCallback(
    (productId: string, size: SizeCode, color: string, quantity: number) => {
      if (quantity <= 0) {
        setCart((prev) =>
          prev.filter((i) => !(i.productId === productId && i.size === size && i.color === color))
        );
        return;
      }
      setCart((prev) =>
        prev.map((i) =>
          i.productId === productId && i.size === size && i.color === color
            ? { ...i, quantity: Math.min(20, quantity) }
            : i
        )
      );
    },
    []
  );

  const removeFromCart = useCallback((productId: string, size: SizeCode, color: string) => {
    setCart((prev) =>
      prev.filter((i) => !(i.productId === productId && i.size === size && i.color === color))
    );
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
  }, []);

  const toggleWishlist = useCallback(
    (productId: string) => {
      setWishlist((prev) => {
        const exists = prev.includes(productId);
        if (exists) {
          showToast(lang === 'tr' ? 'Favorilerden çıkarıldı' : 'Removed from wishlist');
          return prev.filter((id) => id !== productId);
        }
        showToast(lang === 'tr' ? 'Favorilere kaydedildi' : 'Saved to wishlist');
        return [productId, ...prev];
      });
    },
    [showToast, lang]
  );

  const isWishlisted = useCallback((productId: string) => wishlist.includes(productId), [wishlist]);

  const toggleCompare = useCallback(
    (productId: string) => {
      setCompareIds((prev) => {
        if (prev.includes(productId)) {
          return prev.filter((id) => id !== productId);
        }
        if (prev.length >= 4) {
          showToast(
            lang === 'tr'
              ? 'En fazla 4 ürün karşılaştırabilirsiniz.'
              : 'You can compare up to 4 pieces at once.'
          );
          return prev;
        }
        showToast(lang === 'tr' ? 'Karşılaştırmaya eklendi' : 'Added to comparison');
        return [...prev, productId];
      });
    },
    [showToast, lang]
  );

  const clearCompare = useCallback(() => setCompareIds([]), []);

  const recordRecentlyViewed = useCallback((productId: string) => {
    setRecentlyViewed((prev) => [productId, ...prev.filter((id) => id !== productId)].slice(0, 8));
  }, []);

  const addRecentSearch = useCallback((term: string) => {
    const clean = term.trim();
    if (!clean) return;
    setRecentSearches((prev) =>
      [clean, ...prev.filter((t) => t.toLowerCase() !== clean.toLowerCase())].slice(0, 6)
    );
  }, []);

  const setCustomerAuth = useCallback((token: string | null, user: AuthUser | null) => {
    setCustomerToken(token);
    setCustomerUser(user);
  }, []);

  const setAdminAuth = useCallback((token: string | null, email: string | null) => {
    setAdminToken(token);
    setAdminEmail(email);
  }, []);

  const cartCount = useMemo(() => cart.reduce((sum, item) => sum + item.quantity, 0), [cart]);
  const cartSubtotal = useMemo(
    () => cart.reduce((sum, item) => sum + item.price * item.quantity, 0),
    [cart]
  );

  // SEO dynamic title, meta description, canonical & hreflang alternates
  useEffect(() => {
    const p = parsedUrl.path;
    const isTr = lang === 'tr';
    let title = isTr
      ? 'GUTTIANS | Global Lüks Kadın Giyim — Where Civilization Begins.'
      : 'GUTTIANS | Global Contemporary Luxury Womenswear — Where Civilization Begins.';
    let desc = isTr
      ? 'GUTTIANS uluslararası lüks kadın giyim koleksiyonlarını keşfedin. Siyah ve beyazın mimari zarafeti, zamansız terzilik.'
      : 'Discover GUTTIANS international luxury womenswear. Architectural silhouettes, timeless tailoring, and modern presence shipped worldwide.';

    if (p.startsWith('/collections')) {
      title = isTr
        ? 'Koleksiyonlar | GUTTIANS'
        : 'Collections | GUTTIANS';
      desc = isTr
        ? 'GUTTIANS elbiseleri, kabanları, kaşmir trikoları ve takımlarını keşfedin.'
        : 'Explore GUTTIANS dresses, coats, knitwear, tailored sets, and eveningwear.';
    } else if (p.startsWith('/products/') && storeData) {
      const slug = p.replace('/products/', '');
      const prod = storeData.products.find((item) => item.slug === slug);
      if (prod) {
        const loc = localizeProduct(prod, lang);
        title = loc.seoTitle || `${loc.name} | GUTTIANS`;
        desc = loc.seoDescription || loc.description.slice(0, 155);
      }
    } else if (p === '/about') {
      title = isTr ? 'GUTTIANS Dünyası | Where Civilization Begins.' : 'The World of GUTTIANS | Where Civilization Begins.';
    } else if (p === '/checkout') {
      title = isTr ? 'Güvenli Ödeme | GUTTIANS' : 'Checkout | GUTTIANS';
    } else if (p === '/wishlist') {
      title = isTr ? 'Favorilerim | GUTTIANS' : 'Wishlist | GUTTIANS';
    } else if (p === '/account') {
      title = isTr ? 'Hesabım | GUTTIANS' : 'Account | GUTTIANS';
    } else if (p === '/admin' || p === '/studio-manage') {
      title = 'GUTTIANS Studio';
    } else if (p !== '/') {
      const cleanName = p.replace('/', '').replace(/-/g, ' ');
      const cap =
        cleanName.charAt(0).toLocaleUpperCase(isTr ? 'tr-TR' : 'en-US') + cleanName.slice(1);
      title = `${cap} | GUTTIANS`;
    }

    document.title = title;
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) metaDesc.setAttribute('content', desc);

    const origin = window.location.origin;
    let canonical = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    canonical.href = origin + parsedUrl.path;

    // Synchronize hreflang alternates for public routes
    if (!p.startsWith('/admin') && !p.startsWith('/studio-manage') && !p.startsWith('/checkout')) {
      const existing = document.querySelectorAll('link[data-guttians-hreflang="1"]');
      existing.forEach((n) => n.remove());
      const langs = ['x-default', 'en', 'tr', 'de', 'fr', 'es', 'it', 'ar', 'nl', 'pt', 'ja', 'pl'];
      for (const hl of langs) {
        const alt = document.createElement('link');
        alt.rel = 'alternate';
        alt.hreflang = hl;
        alt.setAttribute('data-guttians-hreflang', '1');
        alt.href = hl === 'x-default' ? `${origin}${p}` : `${origin}${p}?lang=${hl}`;
        document.head.appendChild(alt);
      }
    }
  }, [parsedUrl.path, storeData, lang]);

  const value: StoreContextValue = {
    loading,
    products: storeData?.products ?? [],
    categories: storeData?.categories ?? [],
    collections: storeData?.collections ?? [],
    homepage: storeData?.homepage ?? null,
    pages: storeData?.pages ?? {},
    settings: storeData?.settings ?? null,
    countries,
    fx: storeData?.fx ?? null,
    theme: effectiveTheme,
    previewTheme,
    setPreviewTheme,
    branding: storeData?.branding ?? null,
    announcements: storeData?.announcements ?? [],
    banners: storeData?.banners ?? [],
    marketing: storeData?.marketing ?? null,
    reviews: storeData?.reviews ?? [],
    translations: storeData?.translations ?? {},
    refreshStore,
    lang,
    setLang,
    dir,
    countryCode,
    countryRule,
    setCountryCode,
    suggestedCountryCode,
    showCountrySuggestion,
    dismissCountrySuggestion,
    countrySelectorOpen,
    setCountrySelectorOpen,
    israelModalOpen,
    setIsraelModalOpen,
    activeCurrency,
    fxRate,
    convertUsd,
    formatPrice,
    formatUSD,
    path: parsedUrl.path,
    searchParams: parsedUrl.searchParams,
    navigate,
    cart,
    cartCount,
    cartSubtotal,
    cartOpen,
    setCartOpen,
    addToCart,
    updateCartQuantity,
    removeFromCart,
    clearCart,
    wishlist,
    toggleWishlist,
    isWishlisted,
    compareIds,
    toggleCompare,
    clearCompare,
    compareOpen,
    setCompareOpen,
    recentlyViewed,
    recordRecentlyViewed,
    searchOpen,
    setSearchOpen,
    recentSearches,
    addRecentSearch,
    quickViewProduct,
    setQuickViewProduct,
    toastMessage,
    showToast,
    customerToken,
    customerUser,
    setCustomerAuth,
    adminToken,
    adminEmail,
    setAdminAuth,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
