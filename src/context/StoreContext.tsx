import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type {
  CartItem,
  CategoryItem,
  CollectionItem,
  CustomerServicePageCMS,
  HomepageCMS,
  Product,
  SizeCode,
  StorePublicPayload,
  StoreSettings,
} from '../types';
import type { Language } from '../i18n';

export interface AuthUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: 'customer' | 'super_admin';
}

interface StoreContextValue {
  loading: boolean;
  products: Product[];
  categories: CategoryItem[];
  collections: CollectionItem[];
  homepage: HomepageCMS | null;
  pages: Record<string, CustomerServicePageCMS>;
  settings: StoreSettings | null;
  refreshStore: () => Promise<void>;

  // Language (EN / TR)
  lang: Language;
  setLang: (lang: Language) => void;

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

  // Wishlist & Recently Viewed
  wishlist: string[];
  toggleWishlist: (productId: string) => void;
  isWishlisted: (productId: string) => boolean;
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

  // In-memory auth tokens (never persisted in web storage)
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
const RECENT_KEY = 'guttians_recent_v1';
const SEARCH_KEY = 'guttians_searches_v1';
const LANG_KEY = 'guttians_lang_v1';

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [storeData, setStoreData] = useState<StorePublicPayload | null>(null);

  const [currentUrl, setCurrentUrl] = useState<string>(
    () => window.location.pathname + window.location.search
  );

  const [lang, setLangState] = useState<Language>(() => {
    const saved = readStorage<string>(LANG_KEY, 'en');
    return saved === 'tr' ? 'tr' : 'en';
  });

  const setLang = useCallback((next: Language) => {
    setLangState(next);
    try {
      window.localStorage.setItem(LANG_KEY, next);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const [cart, setCart] = useState<CartItem[]>(() => readStorage<CartItem[]>(CART_KEY, []));
  const [wishlist, setWishlist] = useState<string[]>(() => readStorage<string[]>(WISHLIST_KEY, []));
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

  // Auth held strictly in React state memory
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
      // ignore storage quota errors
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
    }, 2800);
  }, []);

  const addToCart = useCallback(
    (product: Product, size: SizeCode, color: string, quantity = 1) => {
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
            name: product.name,
            price: product.price,
            image: product.images[0] || '',
            size,
            color,
            quantity,
          },
        ];
      });
      setCartOpen(true);
      showToast(`Added ${product.name} (${size}) to bag`);
    },
    [showToast]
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
          showToast('Removed from wishlist');
          return prev.filter((id) => id !== productId);
        }
        showToast('Saved to wishlist');
        return [productId, ...prev];
      });
    },
    [showToast]
  );

  const isWishlisted = useCallback((productId: string) => wishlist.includes(productId), [wishlist]);

  const recordRecentlyViewed = useCallback((productId: string) => {
    setRecentlyViewed((prev) => [productId, ...prev.filter((id) => id !== productId)].slice(0, 8));
  }, []);

  const addRecentSearch = useCallback((term: string) => {
    const clean = term.trim();
    if (!clean) return;
    setRecentSearches((prev) => [clean, ...prev.filter((t) => t.toLowerCase() !== clean.toLowerCase())].slice(0, 6));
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

  // SEO dynamic title & canonical updates
  useEffect(() => {
    const p = parsedUrl.path;
    let title = 'GUTTIANS | Contemporary Luxury Womenswear — Where Civilization Begins';
    let desc =
      'Discover GUTTIANS contemporary luxury womenswear. Architectural silhouettes, timeless tailoring, and refined quiet luxury designed for modern femininity.';

    if (p.startsWith('/collections')) {
      title = 'Collections | GUTTIANS Luxury Womenswear';
      desc = 'Explore GUTTIANS dresses, coats, knitwear, tailored sets, and eveningwear.';
    } else if (p.startsWith('/products/') && storeData) {
      const slug = p.replace('/products/', '');
      const prod = storeData.products.find((item) => item.slug === slug);
      if (prod) {
        title = `${prod.name} | GUTTIANS`;
        desc = prod.description.slice(0, 155);
      }
    } else if (p === '/about') {
      title = 'The World of GUTTIANS | Where Civilization Begins';
    } else if (p === '/checkout') {
      title = 'Checkout | GUTTIANS';
    } else if (p === '/wishlist') {
      title = 'Wishlist | GUTTIANS';
    } else if (p === '/admin') {
      title = 'Administration Studio | GUTTIANS';
    } else if (p !== '/') {
      const cleanName = p.replace('/', '').replace(/-/g, ' ');
      title = `${cleanName.charAt(0).toUpperCase() + cleanName.slice(1)} | GUTTIANS`;
    }

    document.title = title;
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) metaDesc.setAttribute('content', desc);

    let canonical = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    canonical.href = window.location.origin + parsedUrl.path;
  }, [parsedUrl.path, storeData]);

  const value: StoreContextValue = {
    loading,
    products: storeData?.products ?? [],
    categories: storeData?.categories ?? [],
    collections: storeData?.collections ?? [],
    homepage: storeData?.homepage ?? null,
    pages: storeData?.pages ?? {},
    settings: storeData?.settings ?? null,
    refreshStore,
    lang,
    setLang,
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
