import { useCallback, useEffect, useState } from 'react';
import {
  LayoutDashboard,
  Globe,
  Package,
  Layers,
  ShoppingCart,
  Users,
  Boxes,
  Percent,
  FileEdit,
  Palette,
  Megaphone,
  ShieldCheck,
  Mail,
  Settings,
  Plus,
  Trash2,
  Upload,
  Download,
  Database,
  LogOut,
  Check,
  Bell,
} from 'lucide-react';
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
  OrderRecord,
  Product,
  ProductReview,
  SizeCode,
  StockAlertRequest,
  StoreSettings,
  ThemeConfig,
} from '../types';
import { useStore } from '../context/StoreContext';
import { formatUSD } from '../components/EditorialImage';
import { getAdminText, localizeCategory } from '../i18n';
import { RichProductEditor } from '../components/RichProductEditor';
import { AdminCountriesTab } from '../components/admin/AdminCountriesTab';
import { AdminDesignBrandingTab } from '../components/admin/AdminDesignBrandingTab';
import { AdminMarketingEmailsTab } from '../components/admin/AdminMarketingEmailsTab';
import { AdminSecurityTab } from '../components/admin/AdminSecurityTab';

type AdminTab =
  | 'overview'
  | 'countries'
  | 'products'
  | 'catalog'
  | 'orders'
  | 'customers'
  | 'inventory'
  | 'discounts'
  | 'cms'
  | 'design'
  | 'marketing'
  | 'newsletter'
  | 'security'
  | 'settings';

interface AnalyticsSummary {
  totalSalesUsd: number;
  paidOrdersCount: number;
  totalOrdersCount: number;
  totalShippingUsd: number;
  totalTaxUsd: number;
  conversionRate: number;
  returnRate: number;
  salesByCountry: { countryCode: string; countryName: string; orders: number; salesUsd: number }[];
  salesByCurrency: { currency: string; orders: number; displayVolume: number; usdVolume: number }[];
  topProducts: { productId: string; name: string; units: number; salesUsd: number }[];
}

interface AdminDashboardPayload {
  products: Product[];
  categories: CategoryItem[];
  collections: CollectionItem[];
  orders: OrderRecord[];
  customers: CustomerRecord[];
  discounts: DiscountCode[];
  homepage: HomepageCMS;
  pages: Record<string, CustomerServicePageCMS>;
  newsletter: NewsletterSubscriber[];
  inquiries: ContactInquiry[];
  settings: StoreSettings;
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
  analytics: AnalyticsSummary;
  totpEnabled: boolean;
  stripeConfigured: boolean;
  persistentDatabase?: boolean;
}

const ALL_SIZES: SizeCode[] = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
const TRANSLATION_LANGS = ['tr', 'de', 'fr', 'es', 'it', 'ar', 'nl', 'pt', 'ja'];

export function AdminPage() {
  const { adminToken, adminEmail, setAdminAuth, refreshStore, showToast, lang, setLang } = useStore();
  const a = getAdminText(lang);
  const isTr = lang === 'tr';

  const [authStatus, setAuthStatus] = useState<{ needsSetup: boolean; envOverride: boolean; totpEnabled?: boolean } | null>(null);
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [requires2fa, setRequires2fa] = useState(false);
  const [authError, setAuthError] = useState('');
  const [resetMode, setResetMode] = useState<'none' | 'request' | 'confirm'>('none');
  const [resetEmail, setResetEmail] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [resetNewPw, setResetNewPw] = useState('');
  const [resetFeedback, setResetFeedback] = useState('');

  const [tab, setTab] = useState<AdminTab>('overview');
  const [data, setData] = useState<AdminDashboardPayload | null>(null);
  const [loading, setLoading] = useState(false);

  // Product Editor State
  const [editingProduct, setEditingProduct] = useState<Partial<Product> | null>(null);
  const [priceInput, setPriceInput] = useState('650');
  const [comparePriceInput, setComparePriceInput] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [productTransLang, setProductTransLang] = useState('tr');

  const parseDecimalPrice = (raw: string): number => {
    const normalized = raw.trim().replace(/\s+/g, '').replace(',', '.');
    if (!normalized) return NaN;
    const parsed = Number(normalized);
    return Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed * 100) / 100 : NaN;
  };

  // Discount Form State
  const [newDiscount, setNewDiscount] = useState({
    code: '',
    type: 'percentage' as 'percentage' | 'fixed',
    value: 15,
    description: '',
  });

  // CMS Page Selector
  const [selectedCmsPage, setSelectedCmsPage] = useState('about');

  const fetchAuthStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/auth/status');
      if (res.ok) {
        setAuthStatus((await res.json()) as { needsSetup: boolean; envOverride: boolean; totpEnabled?: boolean });
      }
    } catch {
      // ignore
    }
  }, []);

  const fetchDashboard = useCallback(async () => {
    if (!adminToken) return;
    setLoading(true);
    try {
      const res = await fetch('/api/admin/dashboard', {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      if (res.status === 401) {
        setAdminAuth(null, null);
        return;
      }
      if (res.ok) {
        setData((await res.json()) as AdminDashboardPayload);
      }
    } finally {
      setLoading(false);
    }
  }, [adminToken, setAdminAuth]);

  useEffect(() => {
    fetchAuthStatus();
  }, [fetchAuthStatus]);

  useEffect(() => {
    if (adminToken) {
      fetchDashboard();
    }
  }, [adminToken, fetchDashboard]);

  const handleAdminAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    const endpoint = authStatus?.needsSetup ? '/api/admin/auth/setup' : '/api/admin/auth/login';
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: authEmail,
          password: authPassword,
          ...(requires2fa && totpCode ? { totpCode } : {}),
        }),
      });
      const payload = (await res.json()) as {
        token?: string;
        requires2fa?: boolean;
        admin?: { email: string };
        error?: string;
      };
      if (payload.requires2fa && !payload.token) {
        setRequires2fa(true);
        if (payload.error) setAuthError(payload.error);
        return;
      }
      if (!res.ok || !payload.token) {
        setAuthError(payload.error || a.auth.authFailed);
        return;
      }
      setAdminAuth(payload.token, payload.admin?.email || authEmail);
      setAuthPassword('');
      setTotpCode('');
      setRequires2fa(false);
      fetchAuthStatus();
    } catch {
      setAuthError(a.auth.authNetwork);
    }
  };

  const handleResetRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetFeedback('');
    const res = await fetch('/api/admin/auth/reset-request', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: resetEmail, lang }),
    });
    const out = (await res.json()) as { message?: string; error?: string };
    if (res.ok) {
      setResetFeedback(out.message || (isTr ? 'Kod gönderildi.' : 'Code sent.'));
      setResetMode('confirm');
    } else {
      setResetFeedback(out.error || 'Error');
    }
  };

  const handleResetConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetFeedback('');
    const res = await fetch('/api/admin/auth/reset-confirm', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: resetEmail, code: resetCode, newPassword: resetNewPw }),
    });
    const out = (await res.json()) as { ok?: boolean; error?: string };
    if (res.ok) {
      setResetMode('none');
      setResetCode('');
      setResetNewPw('');
      setAuthError('');
      showToast(isTr ? 'Yönetici şifreniz güncellendi.' : 'Password updated.');
    } else {
      setResetFeedback(out.error || 'Reset failed');
    }
  };

  const authedFetch = async (url: string, options: RequestInit = {}) => {
    const res = await fetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
        ...(options.headers || {}),
      },
    });
    if (res.status === 401) {
      setAdminAuth(null, null);
      throw new Error('Session expired');
    }
    return res;
  };

  const handleUploadImage = async (file: File) => {
    if (!editingProduct) return;
    setUploadingImage(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      const res = await authedFetch('/api/admin/upload', {
        method: 'POST',
        body: JSON.stringify({ dataUrl, filename: file.name }),
      });
      const out = (await res.json()) as { url?: string; error?: string };
      if (res.ok && out.url) {
        setEditingProduct((prev) =>
          prev ? { ...prev, images: [...(prev.images || []), out.url!] } : prev
        );
        showToast(a.toasts.imageUploaded);
      } else {
        showToast(out.error || a.toasts.uploadFailed);
      }
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;
    const parsedPrice = parseDecimalPrice(priceInput);
    if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
      showToast(a.toasts.invalidPrice);
      return;
    }
    const parsedCompare = comparePriceInput.trim() ? parseDecimalPrice(comparePriceInput) : undefined;
    const isNew = !editingProduct.id;
    const url = isNew ? '/api/admin/products' : `/api/admin/products/${editingProduct.id}`;
    const method = isNew ? 'POST' : 'PUT';
    const res = await authedFetch(url, {
      method,
      body: JSON.stringify({
        ...editingProduct,
        price: parsedPrice,
        compareAtPrice: Number.isFinite(parsedCompare as number) ? parsedCompare : '',
      }),
    });
    if (res.ok) {
      setEditingProduct(null);
      await fetchDashboard();
      await refreshStore();
      showToast(isNew ? a.toasts.productCreated : a.toasts.productUpdated);
    } else {
      const err = (await res.json()) as { error?: string };
      showToast(err.error || a.toasts.saveProductError);
    }
  };

  const handleDeleteProduct = async (id: string) => {
    const res = await authedFetch(`/api/admin/products/${id}`, { method: 'DELETE' });
    if (res.ok) {
      await fetchDashboard();
      await refreshStore();
      showToast(a.toasts.productRemoved);
    }
  };

  const handleOrderUpdate = async (
    id: string,
    status: OrderRecord['status'],
    trackingNumber?: string,
    carrierName?: string
  ) => {
    const res = await authedFetch(`/api/admin/orders/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ status, trackingNumber, carrierName }),
    });
    if (res.ok) {
      await fetchDashboard();
      showToast(a.toasts.orderUpdated);
    }
  };

  const handleCreateDiscount = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await authedFetch('/api/admin/discounts', {
      method: 'POST',
      body: JSON.stringify(newDiscount),
    });
    if (res.ok) {
      setNewDiscount({ code: '', type: 'percentage', value: 15, description: '' });
      await fetchDashboard();
      showToast(a.toasts.discountCreated);
    }
  };

  const handleSaveHomepage = async () => {
    if (!data?.homepage) return;
    const res = await authedFetch('/api/admin/homepage', {
      method: 'PUT',
      body: JSON.stringify({ homepage: data.homepage }),
    });
    if (res.ok) {
      await refreshStore();
      showToast(a.toasts.homepageUpdated);
    }
  };

  const handleSaveAnnouncements = async () => {
    if (!data?.announcements) return;
    const res = await authedFetch('/api/admin/announcements', {
      method: 'PUT',
      body: JSON.stringify({ announcements: data.announcements }),
    });
    if (res.ok) {
      await refreshStore();
      showToast(isTr ? 'Duyurular kaydedildi.' : 'Announcements saved.');
    }
  };

  const handleSaveBanners = async () => {
    if (!data?.banners) return;
    const res = await authedFetch('/api/admin/banners', {
      method: 'PUT',
      body: JSON.stringify({ banners: data.banners }),
    });
    if (res.ok) {
      await refreshStore();
      showToast(isTr ? 'Zamanlı bannerlar kaydedildi.' : 'Scheduled banners saved.');
    }
  };

  const handleSaveCmsPage = async (slug: string) => {
    if (!data?.pages[slug]) return;
    const res = await authedFetch(`/api/admin/pages/${slug}`, {
      method: 'PUT',
      body: JSON.stringify({ page: data.pages[slug] }),
    });
    if (res.ok) {
      await refreshStore();
      showToast(a.toasts.pageSaved);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data?.settings) return;
    const res = await authedFetch('/api/admin/settings', {
      method: 'PUT',
      body: JSON.stringify({ settings: data.settings }),
    });
    if (res.ok) {
      await refreshStore();
      showToast(a.toasts.settingsSaved);
    }
  };

  const exportSubscribersCSV = () => {
    if (!data?.newsletter) return;
    const csv = ['Email,Country,Language,Subscribed At', ...data.newsletter.map((n) => `${n.email},${n.countryCode || ''},${n.lang || ''},${n.subscribedAt}`)].join(
      '\n'
    );
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'guttians-newsletter.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleExportBackup = async () => {
    try {
      const res = await authedFetch('/api/admin/export-backup');
      if (!res.ok) {
        showToast(a.toasts.exportFailed);
        return;
      }
      const payload = await res.json();
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `guttians-backup-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      URL.revokeObjectURL(url);
      showToast(a.toasts.exportSuccess);
    } catch {
      showToast(a.toasts.exportNetwork);
    }
  };

  const handleImportBackup = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const res = await authedFetch('/api/admin/import-backup', {
        method: 'POST',
        body: JSON.stringify(parsed),
      });
      const out = (await res.json()) as { restoredProducts?: number; error?: string };
      if (!res.ok) {
        showToast(out.error || a.toasts.restoreFailed);
        return;
      }
      await fetchDashboard();
      await refreshStore();
      showToast(a.toasts.restoreSuccess(out.restoredProducts ?? 0));
    } catch {
      showToast(a.toasts.invalidJson);
    }
  };

  const strongPasswordHint =
    authPassword.length >= 10 && /[A-Z]/.test(authPassword) && /[a-z]/.test(authPassword) && /\d/.test(authPassword);

  // Unauthenticated Private Studio Gate
  if (!adminToken) {
    return (
      <div className="pt-16 pb-24 px-6 bg-[var(--g-canvas)] text-[var(--g-text)] min-h-screen flex items-center justify-center">
        <div className="w-full max-w-md border border-[var(--g-border)] bg-[var(--g-surface)] p-8 md:p-10">
          <div className="flex items-center justify-between mb-2">
            <p className="text-[11px] uppercase tracking-[0.24em] text-[var(--g-muted)]">{a.auth.portal}</p>
            <div className="flex border border-[var(--g-border)] text-[10px] uppercase tracking-[0.16em]">
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`px-2 py-0.5 cursor-pointer ${lang === 'en' ? 'bg-[var(--g-accent)] text-[var(--g-accent-text)]' : ''}`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLang('tr')}
                className={`px-2 py-0.5 cursor-pointer ${lang === 'tr' ? 'bg-[var(--g-accent)] text-[var(--g-accent-text)]' : ''}`}
              >
                TR
              </button>
            </div>
          </div>

          <h1 className="font-editorial text-3xl md:text-4xl mb-3">
            {resetMode !== 'none'
              ? (isTr ? 'Yönetici Parolası Sıfırlama' : 'Reset Studio Password')
              : authStatus?.needsSetup
              ? a.auth.setupTitle
              : a.auth.loginTitle}
          </h1>

          {resetMode === 'none' ? (
            <>
              <p className="text-xs text-[var(--g-text-sec)] mb-6 leading-relaxed">
                {authStatus?.needsSetup
                  ? a.auth.setupDesc
                  : authStatus?.envOverride
                  ? a.auth.envDesc
                  : a.auth.loginDesc}
              </p>

              <form onSubmit={handleAdminAuth} className="space-y-4">
                <div>
                  <label className="block text-[11px] uppercase tracking-[0.16em] mb-1.5">
                    {a.auth.emailLabel}
                  </label>
                  <input
                    type="email"
                    required={!authStatus?.envOverride}
                    value={authEmail}
                    onChange={(e) => setAuthEmail(e.target.value)}
                    placeholder="director@guttians.com"
                    className="w-full px-3.5 py-3 bg-[var(--g-canvas)] border border-[var(--g-border)] text-sm focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] uppercase tracking-[0.16em] mb-1.5">
                    {authStatus?.envOverride ? a.auth.passcodeLabel : a.auth.passwordLabel}
                  </label>
                  <input
                    type="password"
                    required
                    minLength={authStatus?.envOverride ? 1 : authStatus?.needsSetup ? 10 : 8}
                    value={authPassword}
                    onChange={(e) => setAuthPassword(e.target.value)}
                    className="w-full px-3.5 py-3 bg-[var(--g-canvas)] border border-[var(--g-border)] text-sm focus:outline-none"
                  />
                  {authStatus?.needsSetup && (
                    <p className="mt-1.5 text-[11px] text-[var(--g-muted)]">
                      {strongPasswordHint
                        ? (isTr ? 'Parola gücü: Uygun (10+ karakter, büyük/küçük harf ve rakam)' : 'Strength: Valid (10+ chars, upper/lower/digit)')
                        : (isTr ? 'En az 10 karakter, büyük harf, küçük harf ve rakam kullanın.' : 'Minimum 10 characters with uppercase, lowercase, and digit.')}
                    </p>
                  )}
                </div>

                {requires2fa && (
                  <div>
                    <label className="block text-[11px] uppercase tracking-[0.16em] mb-1.5">
                      {isTr ? '2FA Doğrulama Kodu (6 Hane)' : '2FA Authenticator Code (6 Digits)'}
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={6}
                      value={totpCode}
                      onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ''))}
                      placeholder="000000"
                      className="w-full px-3.5 py-3 bg-[var(--g-canvas)] border border-[var(--g-border)] text-sm tabular-nums focus:outline-none"
                    />
                  </div>
                )}

                {authError && <p className="text-xs border border-[var(--g-border)] p-2.5 bg-[var(--g-canvas)]">{authError}</p>}

                <button
                  type="submit"
                  className="w-full py-3.5 bg-[var(--g-accent)] text-[var(--g-accent-text)] text-xs uppercase tracking-[0.2em] cursor-pointer"
                >
                  {authStatus?.needsSetup ? a.auth.initBtn : a.auth.enterBtn}
                </button>
              </form>

              {!authStatus?.needsSetup && !authStatus?.envOverride && (
                <button
                  type="button"
                  onClick={() => setResetMode('request')}
                  className="mt-4 text-[11px] uppercase tracking-[0.14em] underline text-[var(--g-muted)] cursor-pointer"
                >
                  {isTr ? 'Parolamı Unuttum' : 'Forgot Studio Password?'}
                </button>
              )}
            </>
          ) : resetMode === 'request' ? (
            <form onSubmit={handleResetRequest} className="space-y-4">
              <p className="text-xs text-[var(--g-text-sec)]">
                {isTr
                  ? 'Yönetici e-posta adresinize tek kullanımlık 6 haneli doğrulama kodu gönderilecektir.'
                  : 'We will dispatch a 6-digit verification code to your administrator email.'}
              </p>
              <input
                required
                type="email"
                value={resetEmail}
                onChange={(e) => setResetEmail(e.target.value)}
                placeholder="director@guttians.com"
                className="w-full px-3.5 py-3 bg-[var(--g-canvas)] border border-[var(--g-border)] text-sm"
              />
              {resetFeedback && <p className="text-xs text-[var(--g-text-sec)]">{resetFeedback}</p>}
              <div className="flex gap-2">
                <button type="submit" className="flex-1 py-3 bg-[var(--g-accent)] text-[var(--g-accent-text)] text-xs uppercase tracking-[0.16em] cursor-pointer">
                  {isTr ? 'Kod Gönder' : 'Send Code'}
                </button>
                <button type="button" onClick={() => setResetMode('none')} className="px-4 py-3 border border-[var(--g-border)] text-xs uppercase cursor-pointer">
                  {a.products.cancel}
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleResetConfirm} className="space-y-4">
              <input
                required
                maxLength={6}
                value={resetCode}
                onChange={(e) => setResetCode(e.target.value.replace(/\D/g, ''))}
                placeholder={isTr ? '6 haneli sıfırlama kodu' : '6-digit reset code'}
                className="w-full px-3.5 py-3 bg-[var(--g-canvas)] border border-[var(--g-border)] text-sm tabular-nums"
              />
              <input
                required
                minLength={10}
                type="password"
                value={resetNewPw}
                onChange={(e) => setResetNewPw(e.target.value)}
                placeholder={isTr ? 'Yeni güçlü parola (10+ karakter)' : 'New strong password (10+ chars)'}
                className="w-full px-3.5 py-3 bg-[var(--g-canvas)] border border-[var(--g-border)] text-sm"
              />
              {resetFeedback && <p className="text-xs text-[var(--g-text-sec)]">{resetFeedback}</p>}
              <div className="flex gap-2">
                <button type="submit" className="flex-1 py-3 bg-[var(--g-accent)] text-[var(--g-accent-text)] text-xs uppercase tracking-[0.16em] cursor-pointer">
                  {isTr ? 'Parolayı Sıfırla' : 'Confirm Reset'}
                </button>
                <button type="button" onClick={() => setResetMode('none')} className="px-4 py-3 border border-[var(--g-border)] text-xs uppercase cursor-pointer">
                  {a.products.cancel}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    );
  }

  const analytics = data?.analytics;
  const lowStockProducts = (data?.products ?? []).filter((p) => p.totalStock <= 10);

  const navItems: { id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'overview', label: a.tabs.overview, icon: LayoutDashboard },
    { id: 'countries', label: isTr ? 'Ülkeler, FX & Vergi' : 'Countries, FX & Tax', icon: Globe },
    { id: 'products', label: a.tabs.products, icon: Package },
    { id: 'catalog', label: a.tabs.catalog, icon: Layers },
    { id: 'orders', label: a.tabs.orders, icon: ShoppingCart },
    { id: 'customers', label: a.tabs.customers, icon: Users },
    { id: 'inventory', label: a.tabs.inventory, icon: Boxes },
    { id: 'discounts', label: a.tabs.discounts, icon: Percent },
    { id: 'cms', label: a.tabs.cms, icon: FileEdit },
    { id: 'design', label: isTr ? 'Tema & Marka' : 'Theme & Branding', icon: Palette },
    { id: 'marketing', label: isTr ? 'Pazarlama & E-Posta' : 'Marketing & Email', icon: Megaphone },
    { id: 'newsletter', label: a.tabs.newsletter, icon: Mail },
    { id: 'security', label: isTr ? 'Güvenlik & 2FA' : 'Security & 2FA', icon: ShieldCheck },
    { id: 'settings', label: a.tabs.settings, icon: Settings },
  ];

  return (
    <div className="pt-8 bg-[var(--g-canvas)] text-[var(--g-text)] min-h-screen">
      <div className="max-w-[1440px] mx-auto px-5 md:px-10 py-6">
        {/* Top Bar */}
        <div className="pb-6 mb-8 border-b border-[var(--g-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-[11px] uppercase tracking-[0.22em] text-[var(--g-muted)]">{a.header.eyebrow}</p>
            <h1 className="font-editorial text-3xl md:text-4xl">{a.header.title}</h1>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <a
              href="/"
              className="px-3 py-1.5 border border-[var(--g-border)] hover:bg-[var(--g-accent)] hover:text-[var(--g-accent-text)] transition-colors uppercase tracking-[0.14em]"
            >
              {isTr ? 'Mağazayı Gör' : 'View Storefront'}
            </a>
            <div className="flex border border-[var(--g-border)] text-[10px] uppercase tracking-[0.16em]">
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`px-2.5 py-1.5 cursor-pointer ${lang === 'en' ? 'bg-[var(--g-accent)] text-[var(--g-accent-text)]' : ''}`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLang('tr')}
                className={`px-2.5 py-1.5 cursor-pointer ${lang === 'tr' ? 'bg-[var(--g-accent)] text-[var(--g-accent-text)]' : ''}`}
              >
                TR
              </button>
            </div>
            <span className="text-[var(--g-text-sec)]">{adminEmail}</span>
            <button
              type="button"
              onClick={() => setAdminAuth(null, null)}
              className="inline-flex items-center gap-1.5 px-4 py-2 border border-[var(--g-border)] hover:bg-[var(--g-accent)] hover:text-[var(--g-accent-text)] transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{a.header.signOut}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Sidebar */}
          <aside className="lg:col-span-3">
            <nav className="flex lg:flex-col gap-1 overflow-x-auto pb-2 lg:pb-0">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id)}
                    className={`flex items-center gap-3 px-4 py-3 text-xs uppercase tracking-[0.14em] whitespace-nowrap transition-colors cursor-pointer text-left ${
                      active
                        ? 'bg-[var(--g-accent)] text-[var(--g-accent-text)]'
                        : 'text-[var(--g-text)] hover:bg-[var(--g-surface)]'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>

          {/* Main Workspace */}
          <main className="lg:col-span-9 min-w-0">
            {loading || !data ? (
              <div className="py-20 text-center text-sm text-[var(--g-muted)]">{a.header.loading}</div>
            ) : (
              <>
                {/* OVERVIEW & REAL ANALYTICS */}
                {tab === 'overview' && (
                  <div className="space-y-8">
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      {[
                        [a.overview.revenue, formatUSD(analytics?.totalSalesUsd ?? 0)],
                        [a.overview.orders, String(analytics?.paidOrdersCount ?? 0)],
                        [isTr ? 'Dönüşüm / İade' : 'Conv. / Return', `${analytics?.conversionRate ?? 0}% / ${analytics?.returnRate ?? 0}%`],
                        [isTr ? 'Vergi + Kargo (USD)' : 'Tax + Shipping', formatUSD((analytics?.totalTaxUsd ?? 0) + (analytics?.totalShippingUsd ?? 0))],
                      ].map(([label, val]) => (
                        <div key={label} className="border border-[var(--g-border)] bg-[var(--g-surface)] p-5">
                          <p className="text-[11px] uppercase tracking-[0.16em] text-[var(--g-muted)]">{label}</p>
                          <p className="mt-2 font-editorial text-2xl sm:text-3xl tabular-nums">{val}</p>
                        </div>
                      ))}
                    </div>

                    <div className="border border-[var(--g-border)] p-6 bg-[var(--g-surface)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div>
                        <p className="text-xs uppercase tracking-[0.16em] font-medium">{a.overview.paytrTitle}</p>
                        <p className="text-xs text-[var(--g-text-sec)] mt-1">
                          {data.stripeConfigured ? a.overview.paytrActiveDesc : a.overview.paytrMissingDesc}
                        </p>
                      </div>
                      <span className="text-xs uppercase tracking-[0.16em] px-3 py-1.5 border border-[var(--g-border)] whitespace-nowrap">
                        {data.stripeConfigured ? a.overview.paytrActiveBadge : a.overview.paytrMissingBadge}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      {/* Sales by Country */}
                      <div className="border border-[var(--g-border)] p-6">
                        <h2 className="font-editorial text-2xl mb-4">{isTr ? 'Ülkeye Göre Satışlar' : 'Sales by Country'}</h2>
                        {!analytics?.salesByCountry?.length ? (
                          <p className="text-xs text-[var(--g-muted)]">{a.overview.noOrders}</p>
                        ) : (
                          <div className="space-y-2 text-xs">
                            {analytics.salesByCountry.slice(0, 8).map((row) => (
                              <div key={row.countryCode} className="flex justify-between py-2 border-b border-[var(--g-border)]">
                                <span>{row.countryName} ({row.countryCode}) · {row.orders}</span>
                                <span className="tabular-nums font-medium">{formatUSD(row.salesUsd)}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Sales by Currency */}
                      <div className="border border-[var(--g-border)] p-6">
                        <h2 className="font-editorial text-2xl mb-4">{isTr ? 'Para Birimi Hacmi' : 'Currency Volume Breakdown'}</h2>
                        {!analytics?.salesByCurrency?.length ? (
                          <p className="text-xs text-[var(--g-muted)]">{a.overview.noOrders}</p>
                        ) : (
                          <div className="space-y-2 text-xs">
                            {analytics.salesByCurrency.map((row) => (
                              <div key={row.currency} className="flex justify-between py-2 border-b border-[var(--g-border)]">
                                <span>{row.currency} · {row.orders} {isTr ? 'sipariş' : 'orders'}</span>
                                <span className="tabular-nums font-medium">
                                  {row.displayVolume.toFixed(2)} {row.currency} ({formatUSD(row.usdVolume)})
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className="border border-[var(--g-border)] p-6">
                        <h2 className="font-editorial text-2xl mb-4">{a.overview.recentOrders}</h2>
                        {data.orders.length === 0 ? (
                          <p className="text-xs text-[var(--g-muted)]">{a.overview.noOrders}</p>
                        ) : (
                          <div className="space-y-3 text-xs">
                            {data.orders.slice(0, 5).map((ord) => (
                              <div key={ord.id} className="flex justify-between py-2 border-b border-[var(--g-border)]">
                                <span>
                                  {ord.orderNumber} · {ord.customer.firstName} {ord.customer.lastName}
                                </span>
                                <span className="tabular-nums font-medium">{formatUSD(ord.total)}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="border border-[var(--g-border)] p-6">
                        <h2 className="font-editorial text-2xl mb-4">{a.overview.lowStock}</h2>
                        {lowStockProducts.length === 0 ? (
                          <p className="text-xs text-[var(--g-muted)]">{a.overview.healthyStock}</p>
                        ) : (
                          <div className="space-y-3 text-xs">
                            {lowStockProducts.map((p) => (
                              <div key={p.id} className="flex justify-between py-2 border-b border-[var(--g-border)]">
                                <span>{p.name}</span>
                                <span className="tabular-nums">
                                  {p.totalStock} {a.overview.units}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {/* COUNTRIES, FX, SHIPPING & TAXES */}
                {tab === 'countries' && (
                  <AdminCountriesTab
                    countries={data.countries}
                    fx={data.fx}
                    products={data.products}
                    lang={lang}
                    authedFetch={authedFetch}
                    onRefreshDashboard={fetchDashboard}
                    onRefreshStore={refreshStore}
                    showToast={showToast}
                  />
                )}

                {/* PRODUCTS */}
                {tab === 'products' && (
                  <div className="space-y-6">
                    <div className="flex items-center justify-between">
                      <h2 className="font-editorial text-3xl">
                        {a.products.title} ({data.products.length})
                      </h2>
                      <button
                        type="button"
                        onClick={() => {
                          setPriceInput('650');
                          setComparePriceInput('');
                          setEditingProduct({
                            name: '',
                            price: 650,
                            category: 'Dresses',
                            subcategory: 'Dresses',
                            collection: 'Civilization I',
                            style: 'Minimalist',
                            description: '',
                            descriptionHtml: '',
                            composition: '100% Mulberry Silk',
                            careInstructions: 'Specialist dry clean only.',
                            modelMeasurements: '',
                            garmentMeasurements: '',
                            sizes: ['XS', 'S', 'M', 'L', 'XL'],
                            colors: [{ name: 'Obsidian Black', hex: '#0A0A0A' }],
                            images: ['/src/assets/images/lookbook_draped_dress_1796155629943.jpg'],
                            imageFocalPoints: {},
                            weightKg: 0.7,
                            sku: '',
                            barcode: '',
                            seoTitle: '',
                            seoDescription: '',
                            translations: {},
                            stockBySize: { XS: 5, S: 5, M: 5, L: 5, XL: 5 },
                            status: 'active',
                            isNewArrival: true,
                            isFeatured: false,
                            isBestseller: false,
                            tags: [],
                          });
                        }}
                        className="inline-flex items-center gap-2 px-5 py-2.5 bg-[var(--g-accent)] text-[var(--g-accent-text)] text-xs uppercase tracking-[0.16em] cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                        <span>{a.products.addProduct}</span>
                      </button>
                    </div>

                    <div className="border border-[var(--g-border)] bg-[var(--g-surface)] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-xs">
                      <div className="flex items-start gap-2.5">
                        <Database className="w-4 h-4 mt-0.5 shrink-0" />
                        <div>
                          <p className="font-medium">
                            {data.persistentDatabase ? a.products.dbActiveTitle : a.products.dbTempTitle}
                          </p>
                          <p className="text-[var(--g-text-sec)] mt-0.5">
                            {data.persistentDatabase ? a.products.dbActiveDesc : a.products.dbTempDesc}
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={handleExportBackup}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[var(--g-border)] bg-[var(--g-canvas)] hover:bg-[var(--g-accent)] hover:text-[var(--g-accent-text)] transition-colors uppercase tracking-[0.12em] cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>{a.products.downloadBackup}</span>
                        </button>
                        <label className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[var(--g-border)] bg-[var(--g-canvas)] hover:bg-[var(--g-accent)] hover:text-[var(--g-accent-text)] transition-colors uppercase tracking-[0.12em] cursor-pointer">
                          <Upload className="w-3.5 h-3.5" />
                          <span>{a.products.restoreBackup}</span>
                          <input
                            type="file"
                            accept="application/json,.json"
                            className="hidden"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f) handleImportBackup(f);
                              e.target.value = '';
                            }}
                          />
                        </label>
                      </div>
                    </div>

                    {editingProduct && (
                      <form onSubmit={handleSaveProduct} className="border border-[var(--g-border)] bg-[var(--g-surface)] p-6 space-y-5">
                        <div className="flex items-center justify-between border-b border-[var(--g-border)] pb-3">
                          <h3 className="font-editorial text-2xl">
                            {editingProduct.id ? a.products.editHeading(editingProduct.name) : a.products.newHeading}
                          </h3>
                          <button
                            type="button"
                            onClick={() => setEditingProduct(null)}
                            className="text-xs uppercase tracking-[0.16em] underline cursor-pointer"
                          >
                            {a.products.cancel}
                          </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 text-xs">
                          <div className="sm:col-span-2">
                            <label className="block text-[10px] uppercase tracking-[0.14em] mb-1">{a.products.nameLabel}</label>
                            <input
                              required
                              type="text"
                              value={editingProduct.name || ''}
                              onChange={(e) => setEditingProduct({ ...editingProduct, name: e.target.value })}
                              className="w-full px-3 py-2 bg-[var(--g-canvas)] border border-[var(--g-border)] text-sm"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] uppercase tracking-[0.14em] mb-1">{a.products.priceLabel}</label>
                            <input
                              required
                              type="text"
                              inputMode="decimal"
                              placeholder={a.products.pricePlaceholder}
                              value={priceInput}
                              onChange={(e) => {
                                const cleaned = e.target.value.replace(/[^0-9.,]/g, '');
                                setPriceInput(cleaned);
                              }}
                              className="w-full px-3 py-2 bg-[var(--g-canvas)] border border-[var(--g-border)] text-sm tabular-nums"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] uppercase tracking-[0.14em] mb-1">
                              {isTr ? 'Eski Fiyat (USD)' : 'Compare-At Price'}
                            </label>
                            <input
                              type="text"
                              inputMode="decimal"
                              value={comparePriceInput}
                              onChange={(e) => setComparePriceInput(e.target.value.replace(/[^0-9.,]/g, ''))}
                              placeholder="Optional"
                              className="w-full px-3 py-2 bg-[var(--g-canvas)] border border-[var(--g-border)] text-sm tabular-nums"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 text-xs">
                          <div>
                            <label className="block text-[10px] uppercase tracking-[0.14em] mb-1">{a.products.statusLabel}</label>
                            <select
                              value={editingProduct.status || 'active'}
                              onChange={(e) =>
                                setEditingProduct({ ...editingProduct, status: e.target.value as Product['status'] })
                              }
                              className="w-full px-3 py-2 bg-[var(--g-canvas)] border border-[var(--g-border)]"
                            >
                              <option value="active">{a.products.statusActive}</option>
                              <option value="draft">{a.products.statusDraft}</option>
                              <option value="archived">{a.products.statusArchived}</option>
                            </select>
                          </div>
                          <div>
                            <label className="block text-[10px] uppercase tracking-[0.14em] mb-1">{a.products.categoryLabel}</label>
                            <select
                              value={editingProduct.category || 'Dresses'}
                              onChange={(e) => setEditingProduct({ ...editingProduct, category: e.target.value })}
                              className="w-full px-3 py-2 bg-[var(--g-canvas)] border border-[var(--g-border)]"
                            >
                              {data.categories.map((c) => (
                                <option key={c.id} value={c.name}>
                                  {localizeCategory(c.name, lang)}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="block text-[10px] uppercase tracking-[0.14em] mb-1">{a.products.collectionLabel}</label>
                            <select
                              value={editingProduct.collection || 'Civilization I'}
                              onChange={(e) => setEditingProduct({ ...editingProduct, collection: e.target.value })}
                              className="w-full px-3 py-2 bg-[var(--g-canvas)] border border-[var(--g-border)]"
                            >
                              {data.collections.map((c) => (
                                <option key={c.id} value={c.name}>
                                  {c.name}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="block text-[10px] uppercase tracking-[0.14em] mb-1">SKU</label>
                            <input
                              type="text"
                              value={editingProduct.sku || ''}
                              onChange={(e) => setEditingProduct({ ...editingProduct, sku: e.target.value })}
                              className="w-full px-3 py-2 bg-[var(--g-canvas)] border border-[var(--g-border)]"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] uppercase tracking-[0.14em] mb-1">
                              {isTr ? 'Ağırlık (kg)' : 'Weight (kg)'}
                            </label>
                            <input
                              type="number"
                              step="0.1"
                              min={0}
                              value={editingProduct.weightKg ?? 0.7}
                              onChange={(e) => setEditingProduct({ ...editingProduct, weightKg: Number(e.target.value) })}
                              className="w-full px-3 py-2 bg-[var(--g-canvas)] border border-[var(--g-border)] tabular-nums"
                            />
                          </div>
                        </div>

                        {/* Rich Product Description Editor */}
                        <div>
                          <label className="block text-[10px] uppercase tracking-[0.14em] mb-1.5">
                            {isTr ? 'Gelişmiş Ürün Açıklaması (Rich HTML)' : 'Rich HTML Product Description'}
                          </label>
                          <RichProductEditor
                            value={editingProduct.descriptionHtml || editingProduct.description || ''}
                            onChange={(html) => setEditingProduct({ ...editingProduct, descriptionHtml: html })}
                            adminToken={adminToken}
                            lang={lang}
                          />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                          <div>
                            <label className="block text-[10px] uppercase tracking-[0.14em] mb-1">{a.products.compositionLabel}</label>
                            <input
                              type="text"
                              value={editingProduct.composition || ''}
                              onChange={(e) => setEditingProduct({ ...editingProduct, composition: e.target.value })}
                              className="w-full px-3 py-2 bg-[var(--g-canvas)] border border-[var(--g-border)]"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] uppercase tracking-[0.14em] mb-1">{a.products.careLabel}</label>
                            <input
                              type="text"
                              value={editingProduct.careInstructions || ''}
                              onChange={(e) => setEditingProduct({ ...editingProduct, careInstructions: e.target.value })}
                              className="w-full px-3 py-2 bg-[var(--g-canvas)] border border-[var(--g-border)]"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] uppercase tracking-[0.14em] mb-1">SEO Title</label>
                            <input
                              type="text"
                              value={editingProduct.seoTitle || ''}
                              onChange={(e) => setEditingProduct({ ...editingProduct, seoTitle: e.target.value })}
                              className="w-full px-3 py-2 bg-[var(--g-canvas)] border border-[var(--g-border)]"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] uppercase tracking-[0.14em] mb-1">SEO Meta Description</label>
                            <input
                              type="text"
                              value={editingProduct.seoDescription || ''}
                              onChange={(e) => setEditingProduct({ ...editingProduct, seoDescription: e.target.value })}
                              className="w-full px-3 py-2 bg-[var(--g-canvas)] border border-[var(--g-border)]"
                            />
                          </div>
                        </div>

                        {/* Multilingual Product Translation */}
                        <div className="border border-[var(--g-border)] bg-[var(--g-canvas)] p-4 space-y-3 text-xs">
                          <div className="flex items-center justify-between">
                            <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--g-muted)]">
                              {isTr ? 'Çok Dilli Ürün Çevirisi' : 'Product Language Translation'}
                            </p>
                            <select
                              value={productTransLang}
                              onChange={(e) => setProductTransLang(e.target.value)}
                              className="px-2.5 py-1 bg-[var(--g-surface)] border border-[var(--g-border)] uppercase"
                            >
                              {TRANSLATION_LANGS.map((l) => (
                                <option key={l} value={l}>
                                  {l.toUpperCase()}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <input
                              type="text"
                              value={editingProduct.translations?.[productTransLang]?.name || ''}
                              onChange={(e) =>
                                setEditingProduct({
                                  ...editingProduct,
                                  translations: {
                                    ...(editingProduct.translations || {}),
                                    [productTransLang]: {
                                      ...(editingProduct.translations?.[productTransLang] || {}),
                                      name: e.target.value,
                                    },
                                  },
                                })
                              }
                              placeholder={isTr ? `Ürün Adı (${productTransLang.toUpperCase()})` : `Translated Name (${productTransLang.toUpperCase()})`}
                              className="px-3 py-2 bg-[var(--g-surface)] border border-[var(--g-border)]"
                            />
                            <input
                              type="text"
                              value={editingProduct.translations?.[productTransLang]?.composition || ''}
                              onChange={(e) =>
                                setEditingProduct({
                                  ...editingProduct,
                                  translations: {
                                    ...(editingProduct.translations || {}),
                                    [productTransLang]: {
                                      ...(editingProduct.translations?.[productTransLang] || {}),
                                      composition: e.target.value,
                                    },
                                  },
                                })
                              }
                              placeholder={isTr ? `Materyal (${productTransLang.toUpperCase()})` : `Composition (${productTransLang.toUpperCase()})`}
                              className="px-3 py-2 bg-[var(--g-surface)] border border-[var(--g-border)]"
                            />
                          </div>
                          <textarea
                            rows={2}
                            value={editingProduct.translations?.[productTransLang]?.description || ''}
                            onChange={(e) =>
                              setEditingProduct({
                                ...editingProduct,
                                translations: {
                                  ...(editingProduct.translations || {}),
                                  [productTransLang]: {
                                    ...(editingProduct.translations?.[productTransLang] || {}),
                                    description: e.target.value,
                                  },
                                },
                              })
                            }
                            placeholder={isTr ? `Açıklama (${productTransLang.toUpperCase()})` : `Description (${productTransLang.toUpperCase()})`}
                            className="w-full px-3 py-2 bg-[var(--g-surface)] border border-[var(--g-border)]"
                          />
                        </div>

                        {/* Sizes & Stock */}
                        <div>
                          <p className="text-[11px] uppercase tracking-[0.14em] mb-2">{a.products.sizesStockLabel}</p>
                          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                            {ALL_SIZES.map((s) => {
                              const enabled = editingProduct.sizes?.includes(s);
                              const qty = editingProduct.stockBySize?.[s] ?? 0;
                              return (
                                <div key={s} className="border border-[var(--g-border)] p-2 bg-[var(--g-canvas)]">
                                  <label className="flex items-center gap-1.5 text-xs font-medium cursor-pointer mb-1">
                                    <input
                                      type="checkbox"
                                      checked={Boolean(enabled)}
                                      onChange={(e) => {
                                        const curr = editingProduct.sizes || [];
                                        const next = e.target.checked ? [...curr, s] : curr.filter((x) => x !== s);
                                        setEditingProduct({ ...editingProduct, sizes: next });
                                      }}
                                    />
                                    <span>{s}</span>
                                  </label>
                                  <input
                                    type="number"
                                    min={0}
                                    disabled={!enabled}
                                    value={qty}
                                    onChange={(e) =>
                                      setEditingProduct({
                                        ...editingProduct,
                                        stockBySize: {
                                          ...(editingProduct.stockBySize || {}),
                                          [s]: Number(e.target.value),
                                        },
                                      })
                                    }
                                    className="w-full px-1.5 py-1 border border-[var(--g-border)] text-xs tabular-nums"
                                  />
                                </div>
                              );
                            })}
                          </div>
                        </div>

                        {/* Images + Focal Point */}
                        <div>
                          <div className="flex items-center justify-between mb-2">
                            <p className="text-[11px] uppercase tracking-[0.14em]">{a.products.imagesLabel}</p>
                            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[var(--g-border)] text-xs cursor-pointer hover:bg-[var(--g-accent)] hover:text-[var(--g-accent-text)] transition-colors">
                              <Upload className="w-3.5 h-3.5" />
                              <span>{uploadingImage ? a.products.uploading : a.products.uploadImage}</span>
                              <input
                                type="file"
                                accept="image/jpeg,image/png,image/webp,image/avif"
                                className="hidden"
                                onChange={(e) => {
                                  const f = e.target.files?.[0];
                                  if (f) handleUploadImage(f);
                                  e.target.value = '';
                                }}
                              />
                            </label>
                          </div>
                          <div className="flex flex-wrap gap-3">
                            {(editingProduct.images || []).map((img, i) => (
                              <div key={`${img}_${i}`} className="relative w-24 space-y-1">
                                <img
                                  src={img}
                                  alt="Product preview"
                                  className="w-24 h-28 object-cover border border-[var(--g-border)]"
                                />
                                <select
                                  value={editingProduct.imageFocalPoints?.[img] || 'center'}
                                  onChange={(e) =>
                                    setEditingProduct({
                                      ...editingProduct,
                                      imageFocalPoints: {
                                        ...(editingProduct.imageFocalPoints || {}),
                                        [img]: e.target.value,
                                      },
                                    })
                                  }
                                  className="w-full px-1 py-0.5 text-[10px] bg-[var(--g-canvas)] border border-[var(--g-border)]"
                                >
                                  <option value="center">Center</option>
                                  <option value="top">Top</option>
                                  <option value="bottom">Bottom</option>
                                  <option value="left">Left</option>
                                  <option value="right">Right</option>
                                </select>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setEditingProduct({
                                      ...editingProduct,
                                      images: (editingProduct.images || []).filter((_, idx) => idx !== i),
                                    })
                                  }
                                  className="absolute -top-2 -right-2 w-5 h-5 bg-[var(--g-accent)] text-[var(--g-accent-text)] text-[10px] flex items-center justify-center cursor-pointer"
                                >
                                  ×
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-6 text-xs">
                          <label className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={Boolean(editingProduct.isNewArrival)}
                              onChange={(e) => setEditingProduct({ ...editingProduct, isNewArrival: e.target.checked })}
                            />
                            <span>{a.products.newArrival}</span>
                          </label>
                          <label className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={Boolean(editingProduct.isFeatured)}
                              onChange={(e) => setEditingProduct({ ...editingProduct, isFeatured: e.target.checked })}
                            />
                            <span>{a.products.featured}</span>
                          </label>
                          <label className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={Boolean(editingProduct.isBestseller)}
                              onChange={(e) => setEditingProduct({ ...editingProduct, isBestseller: e.target.checked })}
                            />
                            <span>{a.products.bestseller}</span>
                          </label>
                        </div>

                        <button
                          type="submit"
                          className="px-7 py-3 bg-[var(--g-accent)] text-[var(--g-accent-text)] text-xs uppercase tracking-[0.2em] cursor-pointer"
                        >
                          {a.products.saveProduct}
                        </button>
                      </form>
                    )}

                    <div className="overflow-x-auto border border-[var(--g-border)]">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="bg-[var(--g-surface)] border-b border-[var(--g-border)] uppercase tracking-[0.12em]">
                            <th className="py-3 px-4">{a.products.colPiece}</th>
                            <th className="py-3 px-4">{a.products.colCategory}</th>
                            <th className="py-3 px-4">{a.products.colPrice}</th>
                            <th className="py-3 px-4">{a.products.colStock}</th>
                            <th className="py-3 px-4">{a.products.colStatus}</th>
                            <th className="py-3 px-4 text-right">{a.products.colActions}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--g-border)]">
                          {data.products.map((p) => {
                            const statusLabel =
                              p.status === 'active'
                                ? a.products.statusActive
                                : p.status === 'draft'
                                ? a.products.statusDraft
                                : a.products.statusArchived;
                            return (
                              <tr key={p.id}>
                                <td className="py-3 px-4 font-medium">{p.name}</td>
                                <td className="py-3 px-4">{localizeCategory(p.category, lang)}</td>
                                <td className="py-3 px-4 tabular-nums">{formatUSD(p.price)}</td>
                                <td className="py-3 px-4 tabular-nums">{p.totalStock}</td>
                                <td className="py-3 px-4 uppercase tracking-wider">{statusLabel}</td>
                                <td className="py-3 px-4 text-right space-x-3">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setPriceInput(String(p.price).replace('.', ','));
                                      setComparePriceInput(p.compareAtPrice ? String(p.compareAtPrice).replace('.', ',') : '');
                                      setEditingProduct(p);
                                    }}
                                    className="underline cursor-pointer"
                                  >
                                    {a.products.editBtn}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteProduct(p.id)}
                                    className="text-[var(--g-muted)] hover:underline cursor-pointer"
                                  >
                                    {a.products.deleteBtn}
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* CATEGORIES & COLLECTIONS */}
                {tab === 'catalog' && (
                  <div className="space-y-8">
                    <div className="border border-[var(--g-border)] p-6 space-y-4">
                      <div className="flex items-center justify-between">
                        <h2 className="font-editorial text-2xl">{a.catalog.categories}</h2>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              const nextCat: CategoryItem = {
                                id: `cat_${Date.now()}`,
                                slug: `category-${data.categories.length + 1}`,
                                name: 'New Category',
                                description: '',
                                image: '/src/assets/images/lookbook_draped_dress_1796155629943.jpg',
                                featuredOnHome: true,
                              };
                              setData({ ...data, categories: [...data.categories, nextCat] });
                            }}
                            className="px-4 py-2 border border-[var(--g-border)] text-xs uppercase tracking-[0.14em] cursor-pointer"
                          >
                            + {isTr ? 'Kategori' : 'Category'}
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await authedFetch('/api/admin/categories', {
                                method: 'PUT',
                                body: JSON.stringify({ categories: data.categories }),
                              });
                              await refreshStore();
                              showToast(a.toasts.categoriesSaved);
                            }}
                            className="px-5 py-2 bg-[var(--g-accent)] text-[var(--g-accent-text)] text-xs uppercase tracking-[0.16em] cursor-pointer"
                          >
                            {a.catalog.saveCategories}
                          </button>
                        </div>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {data.categories.map((cat, idx) => (
                          <div key={cat.id} className="border border-[var(--g-border)] p-4 space-y-2 bg-[var(--g-surface)]">
                            <input
                              type="text"
                              value={cat.name}
                              onChange={(e) => {
                                const next = [...data.categories];
                                next[idx] = { ...cat, name: e.target.value };
                                setData({ ...data, categories: next });
                              }}
                              className="w-full px-2.5 py-1.5 bg-[var(--g-canvas)] border border-[var(--g-border)] text-sm font-medium"
                            />
                            <input
                              type="text"
                              value={cat.description}
                              onChange={(e) => {
                                const next = [...data.categories];
                                next[idx] = { ...cat, description: e.target.value };
                                setData({ ...data, categories: next });
                              }}
                              className="w-full px-2.5 py-1.5 bg-[var(--g-canvas)] border border-[var(--g-border)] text-xs"
                            />
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="border border-[var(--g-border)] p-6 space-y-4">
                      <div className="flex items-center justify-between">
                        <h2 className="font-editorial text-2xl">{a.catalog.collections}</h2>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              const nextCol: CollectionItem = {
                                id: `col_${Date.now()}`,
                                slug: `collection-${data.collections.length + 1}`,
                                name: 'New Capsule',
                                subtitle: 'Seasonless Edition',
                                description: '',
                                bannerImage: '/src/assets/images/lookbook_draped_dress_1796155629943.jpg',
                              };
                              setData({ ...data, collections: [...data.collections, nextCol] });
                            }}
                            className="px-4 py-2 border border-[var(--g-border)] text-xs uppercase tracking-[0.14em] cursor-pointer"
                          >
                            + {isTr ? 'Koleksiyon' : 'Collection'}
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await authedFetch('/api/admin/collections', {
                                method: 'PUT',
                                body: JSON.stringify({ collections: data.collections }),
                              });
                              await refreshStore();
                              showToast(a.toasts.collectionsSaved);
                            }}
                            className="px-5 py-2 bg-[var(--g-accent)] text-[var(--g-accent-text)] text-xs uppercase tracking-[0.16em] cursor-pointer"
                          >
                            {a.catalog.saveCollections}
                          </button>
                        </div>
                      </div>
                      <div className="space-y-4">
                        {data.collections.map((col, idx) => (
                          <div key={col.id} className="border border-[var(--g-border)] p-4 space-y-2 bg-[var(--g-surface)]">
                            <input
                              type="text"
                              value={col.name}
                              onChange={(e) => {
                                const next = [...data.collections];
                                next[idx] = { ...col, name: e.target.value };
                                setData({ ...data, collections: next });
                              }}
                              className="w-full px-3 py-2 bg-[var(--g-canvas)] border border-[var(--g-border)] text-sm font-medium"
                            />
                            <textarea
                              rows={2}
                              value={col.description}
                              onChange={(e) => {
                                const next = [...data.collections];
                                next[idx] = { ...col, description: e.target.value };
                                setData({ ...data, collections: next });
                              }}
                              className="w-full px-3 py-2 bg-[var(--g-canvas)] border border-[var(--g-border)] text-xs"
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* ORDERS */}
                {tab === 'orders' && (
                  <div className="space-y-4">
                    <h2 className="font-editorial text-3xl">
                      {a.orders.title} ({data.orders.length})
                    </h2>
                    {data.orders.length === 0 ? (
                      <div className="border border-[var(--g-border)] p-10 text-center text-sm text-[var(--g-muted)]">
                        {a.orders.empty}
                      </div>
                    ) : (
                      <div className="space-y-4">
                        {data.orders.map((ord, idx) => (
                          <div key={ord.id} className="border border-[var(--g-border)] p-5 space-y-3 bg-[var(--g-surface)]">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                              <div>
                                <p className="font-medium text-sm tabular-nums">
                                  {ord.orderNumber} · {formatUSD(ord.total)} {ord.displayCurrency && ord.displayCurrency !== 'USD' ? `(${ord.displayTotal?.toFixed(2)} ${ord.displayCurrency})` : ''}
                                </p>
                                <p className="text-xs text-[var(--g-text-sec)]">
                                  {ord.customer.firstName} {ord.customer.lastName} ({ord.customer.email}) ·{' '}
                                  {ord.customer.city}, {ord.customer.state} {ord.customer.zip} · {ord.countryCode || ord.customer.countryCode}
                                </p>
                              </div>
                              <div className="flex flex-wrap items-center gap-2 text-xs">
                                <span className="uppercase tracking-wider px-2 py-1 border border-[var(--g-border)]">
                                  {a.orders.paymentPrefix}{' '}
                                  {a.orders.paymentStatuses[ord.paymentStatus] || ord.paymentStatus}
                                </span>
                                <input
                                  type="text"
                                  value={ord.carrierName || ''}
                                  onChange={(e) => {
                                    const next = [...data.orders];
                                    next[idx] = { ...ord, carrierName: e.target.value };
                                    setData({ ...data, orders: next });
                                  }}
                                  placeholder={isTr ? 'Kargo Firması' : 'Carrier'}
                                  className="w-28 px-2 py-1 bg-[var(--g-canvas)] border border-[var(--g-border)]"
                                />
                                <input
                                  type="text"
                                  value={ord.trackingNumber || ''}
                                  onChange={(e) => {
                                    const next = [...data.orders];
                                    next[idx] = { ...ord, trackingNumber: e.target.value };
                                    setData({ ...data, orders: next });
                                  }}
                                  placeholder={isTr ? 'Takip No' : 'Tracking #'}
                                  className="w-32 px-2 py-1 bg-[var(--g-canvas)] border border-[var(--g-border)]"
                                />
                                <select
                                  value={ord.status}
                                  onChange={(e) =>
                                    handleOrderUpdate(
                                      ord.id,
                                      e.target.value as OrderRecord['status'],
                                      ord.trackingNumber,
                                      ord.carrierName
                                    )
                                  }
                                  className="px-2.5 py-1 bg-[var(--g-canvas)] border border-[var(--g-border)]"
                                >
                                  <option value="pending">{a.orders.statuses.pending}</option>
                                  <option value="processing">{a.orders.statuses.processing}</option>
                                  <option value="shipped">{a.orders.statuses.shipped}</option>
                                  <option value="delivered">{a.orders.statuses.delivered}</option>
                                  <option value="returned">{isTr ? 'İade Edildi' : 'Returned'}</option>
                                  <option value="cancelled">{a.orders.statuses.cancelled}</option>
                                </select>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* CUSTOMERS & STOCK ALERTS */}
                {tab === 'customers' && (
                  <div className="space-y-8">
                    <div className="space-y-4">
                      <h2 className="font-editorial text-3xl">
                        {a.customers.title} ({data.customers.length})
                      </h2>
                      {data.customers.length === 0 ? (
                        <div className="border border-[var(--g-border)] p-10 text-center text-sm text-[var(--g-muted)]">
                          {a.customers.empty}
                        </div>
                      ) : (
                        <div className="border border-[var(--g-border)] overflow-x-auto">
                          <table className="w-full text-left text-xs">
                            <thead>
                              <tr className="bg-[var(--g-surface)] border-b border-[var(--g-border)] uppercase tracking-[0.12em]">
                                <th className="py-3 px-4">{a.customers.colName}</th>
                                <th className="py-3 px-4">{a.customers.colEmail}</th>
                                <th className="py-3 px-4">{isTr ? 'Ülke / Dil' : 'Country / Lang'}</th>
                                <th className="py-3 px-4">{a.customers.colJoined}</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[var(--g-border)]">
                              {data.customers.map((c) => (
                                <tr key={c.id}>
                                  <td className="py-3 px-4 font-medium">{c.firstName} {c.lastName}</td>
                                  <td className="py-3 px-4">{c.email}</td>
                                  <td className="py-3 px-4 uppercase">{c.preferredCountry || 'US'} / {c.preferredLang || 'en'}</td>
                                  <td className="py-3 px-4 tabular-nums">
                                    {new Date(c.createdAt).toLocaleDateString(isTr ? 'tr-TR' : 'en-US')}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>

                    <div className="border border-[var(--g-border)] p-6 space-y-3">
                      <h3 className="font-editorial text-2xl flex items-center gap-2">
                        <Bell className="w-4 h-4" />
                        <span>{isTr ? `Stok Bildirimi Talepleri (${data.stockAlerts.length})` : `Back-in-Stock Alerts (${data.stockAlerts.length})`}</span>
                      </h3>
                      {data.stockAlerts.length === 0 ? (
                        <p className="text-xs text-[var(--g-muted)]">{isTr ? 'Henüz stok alarmı talebi yok.' : 'No stock alert requests yet.'}</p>
                      ) : (
                        <div className="divide-y divide-[var(--g-border)] text-xs">
                          {data.stockAlerts.map((sa) => (
                            <div key={sa.id} className="py-2 flex justify-between">
                              <span>
                                <strong>{sa.productName}</strong> ({sa.size}) → {sa.email}
                              </span>
                              <span className="uppercase text-[var(--g-muted)]">
                                {sa.notified ? (isTr ? 'Bildirildi' : 'Notified') : (isTr ? 'Bekliyor' : 'Waiting')}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* INVENTORY */}
                {tab === 'inventory' && (
                  <div className="space-y-4">
                    <h2 className="font-editorial text-3xl">{a.inventory.title}</h2>
                    <div className="overflow-x-auto border border-[var(--g-border)]">
                      <table className="w-full text-left text-xs tabular-nums">
                        <thead>
                          <tr className="bg-[var(--g-surface)] border-b border-[var(--g-border)] uppercase tracking-[0.12em]">
                            <th className="py-3 px-4">{a.inventory.colProduct}</th>
                            {ALL_SIZES.map((s) => (
                              <th key={s} className="py-3 px-2 text-center">{s}</th>
                            ))}
                            <th className="py-3 px-4 text-right">{a.inventory.colAction}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--g-border)]">
                          {data.products.map((p, idx) => (
                            <tr key={p.id}>
                              <td className="py-3 px-4 font-medium">{p.name}</td>
                              {ALL_SIZES.map((s) => (
                                <td key={s} className="py-2 px-2 text-center">
                                  {p.sizes.includes(s) ? (
                                    <input
                                      type="number"
                                      min={0}
                                      value={p.stockBySize[s] ?? 0}
                                      onChange={(e) => {
                                        const next = [...data.products];
                                        next[idx] = {
                                          ...p,
                                          stockBySize: { ...p.stockBySize, [s]: Number(e.target.value) },
                                        };
                                        setData({ ...data, products: next });
                                      }}
                                      className="w-12 px-1.5 py-1 border border-[var(--g-border)] text-center bg-[var(--g-surface)]"
                                    />
                                  ) : (
                                    <span className="text-[var(--g-muted)]">—</span>
                                  )}
                                </td>
                              ))}
                              <td className="py-3 px-4 text-right">
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await authedFetch(`/api/admin/products/${p.id}`, {
                                      method: 'PUT',
                                      body: JSON.stringify({ stockBySize: p.stockBySize }),
                                    });
                                    await fetchDashboard();
                                    await refreshStore();
                                    showToast(a.toasts.stockUpdated(p.name));
                                  }}
                                  className="inline-flex items-center gap-1 px-3 py-1 bg-[var(--g-accent)] text-[var(--g-accent-text)] cursor-pointer"
                                >
                                  <Check className="w-3 h-3" />
                                  <span>{a.inventory.save}</span>
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* DISCOUNTS */}
                {tab === 'discounts' && (
                  <div className="space-y-6">
                    <h2 className="font-editorial text-3xl">{a.discounts.title}</h2>
                    <form
                      onSubmit={handleCreateDiscount}
                      className="border border-[var(--g-border)] bg-[var(--g-surface)] p-5 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end"
                    >
                      <div>
                        <label className="block text-[11px] uppercase tracking-[0.14em] mb-1">{a.discounts.code}</label>
                        <input
                          required
                          type="text"
                          value={newDiscount.code}
                          onChange={(e) => setNewDiscount({ ...newDiscount, code: e.target.value.toUpperCase() })}
                          placeholder="GUTTIANS10"
                          className="w-full px-3 py-2 bg-[var(--g-canvas)] border border-[var(--g-border)] text-xs uppercase"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] uppercase tracking-[0.14em] mb-1">{a.discounts.type}</label>
                        <select
                          value={newDiscount.type}
                          onChange={(e) =>
                            setNewDiscount({ ...newDiscount, type: e.target.value as 'percentage' | 'fixed' })
                          }
                          className="w-full px-3 py-2 bg-[var(--g-canvas)] border border-[var(--g-border)] text-xs"
                        >
                          <option value="percentage">{a.discounts.typePercent}</option>
                          <option value="fixed">{a.discounts.typeFixed}</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] uppercase tracking-[0.14em] mb-1">{a.discounts.value}</label>
                        <input
                          required
                          type="number"
                          min={1}
                          value={newDiscount.value}
                          onChange={(e) => setNewDiscount({ ...newDiscount, value: Number(e.target.value) })}
                          className="w-full px-3 py-2 bg-[var(--g-canvas)] border border-[var(--g-border)] text-xs tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] uppercase tracking-[0.14em] mb-1">{a.discounts.note}</label>
                        <input
                          type="text"
                          value={newDiscount.description}
                          onChange={(e) => setNewDiscount({ ...newDiscount, description: e.target.value })}
                          placeholder={a.discounts.notePlaceholder}
                          className="w-full px-3 py-2 bg-[var(--g-canvas)] border border-[var(--g-border)] text-xs"
                        />
                      </div>
                      <button
                        type="submit"
                        className="py-2.5 bg-[var(--g-accent)] text-[var(--g-accent-text)] text-xs uppercase tracking-[0.16em] cursor-pointer"
                      >
                        {a.discounts.create}
                      </button>
                    </form>

                    <div className="space-y-2">
                      {data.discounts.length === 0 ? (
                        <p className="text-xs text-[var(--g-muted)]">{a.discounts.empty}</p>
                      ) : (
                        data.discounts.map((d) => (
                          <div key={d.id} className="border border-[var(--g-border)] p-4 flex items-center justify-between text-xs">
                            <div>
                              <strong className="tracking-widest">{d.code}</strong> ·{' '}
                              {d.type === 'percentage'
                                ? `${d.value}% ${a.discounts.offSuffix}`
                                : `${formatUSD(d.value)} ${a.discounts.offSuffix}`}{' '}
                              {d.description && `· ${d.description}`}
                            </div>
                            <div className="flex items-center gap-3">
                              <button
                                type="button"
                                onClick={async () => {
                                  await authedFetch(`/api/admin/discounts/${d.id}`, {
                                    method: 'PUT',
                                    body: JSON.stringify({ active: !d.active }),
                                  });
                                  await fetchDashboard();
                                }}
                                className="underline cursor-pointer"
                              >
                                {d.active ? a.discounts.active : a.discounts.paused}
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  await authedFetch(`/api/admin/discounts/${d.id}`, { method: 'DELETE' });
                                  await fetchDashboard();
                                }}
                                aria-label={a.products.deleteBtn}
                                className="cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}

                {/* HOMEPAGE, ANNOUNCEMENTS, BANNERS & CMS */}
                {tab === 'cms' && (
                  <div className="space-y-8">
                    {/* Announcements Manager */}
                    <div className="border border-[var(--g-border)] p-6 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <h2 className="font-editorial text-2xl">{isTr ? 'Üst Duyuru Bandı (Sloganlar)' : 'Announcement Ticker Strip'}</h2>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              const nextItem: AnnouncementMessage = {
                                id: `ann_${Date.now()}`,
                                text: 'WHERE CIVILIZATION BEGINS.',
                                translations: { tr: 'WHERE CIVILIZATION BEGINS.' },
                                order: data.announcements.length + 1,
                                active: true,
                              };
                              setData({ ...data, announcements: [...data.announcements, nextItem] });
                            }}
                            className="px-3.5 py-2 border border-[var(--g-border)] text-xs uppercase cursor-pointer"
                          >
                            + {isTr ? 'Ekle' : 'Add'}
                          </button>
                          <button
                            type="button"
                            onClick={handleSaveAnnouncements}
                            className="px-5 py-2 bg-[var(--g-accent)] text-[var(--g-accent-text)] text-xs uppercase tracking-[0.16em] cursor-pointer"
                          >
                            {isTr ? 'Duyuruları Kaydet' : 'Save Announcements'}
                          </button>
                        </div>
                      </div>
                      <div className="space-y-3 text-xs">
                        {data.announcements.map((ann, idx) => (
                          <div key={ann.id} className="border border-[var(--g-border)] p-3 bg-[var(--g-surface)] grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                            <label className="sm:col-span-2 flex items-center gap-1.5 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={ann.active}
                                onChange={(e) => {
                                  const next = [...data.announcements];
                                  next[idx] = { ...ann, active: e.target.checked };
                                  setData({ ...data, announcements: next });
                                }}
                              />
                              <span>{isTr ? 'Aktif' : 'Active'}</span>
                            </label>
                            <input
                              type="text"
                              value={ann.text}
                              onChange={(e) => {
                                const next = [...data.announcements];
                                next[idx] = { ...ann, text: e.target.value };
                                setData({ ...data, announcements: next });
                              }}
                              placeholder="English text"
                              className="sm:col-span-4 px-2.5 py-1.5 bg-[var(--g-canvas)] border border-[var(--g-border)]"
                            />
                            <input
                              type="text"
                              value={ann.translations?.tr || ''}
                              onChange={(e) => {
                                const next = [...data.announcements];
                                next[idx] = { ...ann, translations: { ...(ann.translations || {}), tr: e.target.value } };
                                setData({ ...data, announcements: next });
                              }}
                              placeholder="Türkçe metin"
                              className="sm:col-span-4 px-2.5 py-1.5 bg-[var(--g-canvas)] border border-[var(--g-border)]"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setData({
                                  ...data,
                                  announcements: data.announcements.filter((_, i) => i !== idx),
                                })
                              }
                              className="sm:col-span-2 underline text-right cursor-pointer"
                            >
                              {isTr ? 'Sil' : 'Delete'}
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Scheduled Responsive Banners */}
                    <div className="border border-[var(--g-border)] p-6 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <h2 className="font-editorial text-2xl">{isTr ? 'Zamanlı & Duyarlı Banner Yönetimi' : 'Scheduled Responsive Banners'}</h2>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              const nextBanner: BannerItem = {
                                id: `ban_${Date.now()}`,
                                placement: 'campaign',
                                title: 'BEYOND ORDINARY.',
                                subtitle: 'Monochrome Edition',
                                ctaLabel: 'Explore',
                                ctaHref: '/collections',
                                desktopImage: '/src/assets/images/lookbook_draped_dress_1796155629943.jpg',
                                order: data.banners.length + 1,
                                animation: 'fade',
                                active: true,
                              };
                              setData({ ...data, banners: [...data.banners, nextBanner] });
                            }}
                            className="px-3.5 py-2 border border-[var(--g-border)] text-xs uppercase cursor-pointer"
                          >
                            + {isTr ? 'Banner Ekle' : 'Add Banner'}
                          </button>
                          <button
                            type="button"
                            onClick={handleSaveBanners}
                            className="px-5 py-2 bg-[var(--g-accent)] text-[var(--g-accent-text)] text-xs uppercase tracking-[0.16em] cursor-pointer"
                          >
                            {isTr ? 'Bannerları Kaydet' : 'Save Banners'}
                          </button>
                        </div>
                      </div>
                      <div className="space-y-3 text-xs">
                        {data.banners.map((ban, idx) => (
                          <div key={ban.id} className="border border-[var(--g-border)] p-4 bg-[var(--g-surface)] space-y-2.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <label className="flex items-center gap-2 cursor-pointer font-medium">
                                <input
                                  type="checkbox"
                                  checked={ban.active}
                                  onChange={(e) => {
                                    const next = [...data.banners];
                                    next[idx] = { ...ban, active: e.target.checked };
                                    setData({ ...data, banners: next });
                                  }}
                                />
                                <span>{ban.placement.toUpperCase()} · {ban.title}</span>
                              </label>
                              <button
                                type="button"
                                onClick={() => setData({ ...data, banners: data.banners.filter((_, i) => i !== idx) })}
                                className="underline cursor-pointer"
                              >
                                {isTr ? 'Kaldır' : 'Remove'}
                              </button>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                              <input
                                type="text"
                                value={ban.title}
                                onChange={(e) => {
                                  const next = [...data.banners];
                                  next[idx] = { ...ban, title: e.target.value };
                                  setData({ ...data, banners: next });
                                }}
                                placeholder="Title"
                                className="px-2.5 py-1.5 bg-[var(--g-canvas)] border border-[var(--g-border)]"
                              />
                              <input
                                type="text"
                                value={ban.subtitle}
                                onChange={(e) => {
                                  const next = [...data.banners];
                                  next[idx] = { ...ban, subtitle: e.target.value };
                                  setData({ ...data, banners: next });
                                }}
                                placeholder="Subtitle"
                                className="px-2.5 py-1.5 bg-[var(--g-canvas)] border border-[var(--g-border)]"
                              />
                              <select
                                value={ban.animation}
                                onChange={(e) => {
                                  const next = [...data.banners];
                                  next[idx] = { ...ban, animation: e.target.value as BannerItem['animation'] };
                                  setData({ ...data, banners: next });
                                }}
                                className="px-2.5 py-1.5 bg-[var(--g-canvas)] border border-[var(--g-border)]"
                              >
                                <option value="fade">Fade</option>
                                <option value="slide">Slide</option>
                                <option value="none">None</option>
                              </select>
                              <input
                                type="text"
                                value={ban.desktopImage}
                                onChange={(e) => {
                                  const next = [...data.banners];
                                  next[idx] = { ...ban, desktopImage: e.target.value };
                                  setData({ ...data, banners: next });
                                }}
                                placeholder="Desktop Image URL"
                                className="px-2.5 py-1.5 bg-[var(--g-canvas)] border border-[var(--g-border)]"
                              />
                              <input
                                type="text"
                                value={ban.tabletImage || ''}
                                onChange={(e) => {
                                  const next = [...data.banners];
                                  next[idx] = { ...ban, tabletImage: e.target.value };
                                  setData({ ...data, banners: next });
                                }}
                                placeholder="Tablet Image URL (opt)"
                                className="px-2.5 py-1.5 bg-[var(--g-canvas)] border border-[var(--g-border)]"
                              />
                              <input
                                type="text"
                                value={ban.mobileImage || ''}
                                onChange={(e) => {
                                  const next = [...data.banners];
                                  next[idx] = { ...ban, mobileImage: e.target.value };
                                  setData({ ...data, banners: next });
                                }}
                                placeholder="Mobile Image URL (opt)"
                                className="px-2.5 py-1.5 bg-[var(--g-canvas)] border border-[var(--g-border)]"
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Homepage Hero & Campaign */}
                    <div className="border border-[var(--g-border)] p-6 space-y-5">
                      <div className="flex items-center justify-between">
                        <h2 className="font-editorial text-2xl">{a.cms.homepageTitle}</h2>
                        <button
                          type="button"
                          onClick={handleSaveHomepage}
                          className="px-6 py-2 bg-[var(--g-accent)] text-[var(--g-accent-text)] text-xs uppercase tracking-[0.16em] cursor-pointer"
                        >
                          {a.cms.publishHomepage}
                        </button>
                      </div>

                      {data.homepage.heroSlides.map((slide, idx) => (
                        <div key={slide.id} className="border border-[var(--g-border)] p-4 space-y-3 bg-[var(--g-surface)]">
                          <p className="text-xs uppercase tracking-[0.16em] text-[var(--g-muted)]">
                            {a.cms.heroSlide} 0{idx + 1}
                          </p>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <input
                              type="text"
                              value={slide.headline}
                              onChange={(e) => {
                                const slides = [...data.homepage.heroSlides];
                                slides[idx] = { ...slide, headline: e.target.value };
                                setData({ ...data, homepage: { ...data.homepage, heroSlides: slides } });
                              }}
                              placeholder={a.cms.headlinePlaceholder}
                              className="px-3 py-2 bg-[var(--g-canvas)] border border-[var(--g-border)] text-sm"
                            />
                            <input
                              type="text"
                              value={slide.subheading}
                              onChange={(e) => {
                                const slides = [...data.homepage.heroSlides];
                                slides[idx] = { ...slide, subheading: e.target.value };
                                setData({ ...data, homepage: { ...data.homepage, heroSlides: slides } });
                              }}
                              placeholder={a.cms.subheadingPlaceholder}
                              className="px-3 py-2 bg-[var(--g-canvas)] border border-[var(--g-border)] text-sm"
                            />
                          </div>
                          <input
                            type="text"
                            value={slide.image}
                            onChange={(e) => {
                              const slides = [...data.homepage.heroSlides];
                              slides[idx] = { ...slide, image: e.target.value };
                              setData({ ...data, homepage: { ...data.homepage, heroSlides: slides } });
                            }}
                            placeholder={a.cms.imagePlaceholder}
                            className="w-full px-3 py-2 bg-[var(--g-canvas)] border border-[var(--g-border)] text-xs"
                          />
                        </div>
                      ))}
                    </div>

                    {/* Editable Pages (About & Customer Service) */}
                    <div className="border border-[var(--g-border)] p-6 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <h2 className="font-editorial text-2xl">{a.cms.pagesTitle}</h2>
                        <div className="flex items-center gap-3">
                          <select
                            value={selectedCmsPage}
                            onChange={(e) => setSelectedCmsPage(e.target.value)}
                            className="px-3 py-2 bg-[var(--g-surface)] border border-[var(--g-border)] text-xs"
                          >
                            {Object.keys(data.pages).map((slug) => (
                              <option key={slug} value={slug}>
                                {data.pages[slug].title}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => handleSaveCmsPage(selectedCmsPage)}
                            className="px-5 py-2 bg-[var(--g-accent)] text-[var(--g-accent-text)] text-xs uppercase tracking-[0.16em] cursor-pointer"
                          >
                            {a.cms.savePage}
                          </button>
                        </div>
                      </div>

                      {data.pages[selectedCmsPage] && (
                        <div className="space-y-4">
                          <input
                            type="text"
                            value={data.pages[selectedCmsPage].title}
                            onChange={(e) =>
                              setData({
                                ...data,
                                pages: {
                                  ...data.pages,
                                  [selectedCmsPage]: { ...data.pages[selectedCmsPage], title: e.target.value },
                                },
                              })
                            }
                            className="w-full px-3 py-2 bg-[var(--g-surface)] border border-[var(--g-border)] text-sm font-medium"
                          />
                          {data.pages[selectedCmsPage].sections.map((sec, idx) => (
                            <div key={idx} className="space-y-2 border border-[var(--g-border)] p-3">
                              <input
                                type="text"
                                value={sec.heading}
                                onChange={(e) => {
                                  const nextSections = [...data.pages[selectedCmsPage].sections];
                                  nextSections[idx] = { ...sec, heading: e.target.value };
                                  setData({
                                    ...data,
                                    pages: {
                                      ...data.pages,
                                      [selectedCmsPage]: { ...data.pages[selectedCmsPage], sections: nextSections },
                                    },
                                  });
                                }}
                                className="w-full px-2.5 py-1.5 bg-[var(--g-surface)] border border-[var(--g-border)] text-xs font-medium"
                              />
                              <textarea
                                rows={3}
                                value={sec.body}
                                onChange={(e) => {
                                  const nextSections = [...data.pages[selectedCmsPage].sections];
                                  nextSections[idx] = { ...sec, body: e.target.value };
                                  setData({
                                    ...data,
                                    pages: {
                                      ...data.pages,
                                      [selectedCmsPage]: { ...data.pages[selectedCmsPage], sections: nextSections },
                                    },
                                  });
                                }}
                                className="w-full px-2.5 py-1.5 bg-[var(--g-surface)] border border-[var(--g-border)] text-xs"
                              />
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* THEME & BRANDING */}
                {tab === 'design' && (
                  <AdminDesignBrandingTab
                    theme={data.theme}
                    themeHistory={data.themeHistory}
                    branding={data.branding}
                    lang={lang}
                    adminToken={adminToken}
                    authedFetch={authedFetch}
                    onRefreshDashboard={fetchDashboard}
                    onRefreshStore={refreshStore}
                    showToast={showToast}
                  />
                )}

                {/* MARKETING, EMAIL AUTOMATION, ABANDONED CARTS, REVIEWS, TRANSLATIONS */}
                {tab === 'marketing' && (
                  <AdminMarketingEmailsTab
                    marketing={data.marketing}
                    emailTemplates={data.emailTemplates}
                    emailLogs={data.emailLogs}
                    abandonedCarts={data.abandonedCarts}
                    reviews={data.reviews}
                    products={data.products}
                    translations={data.translations}
                    lang={lang}
                    authedFetch={authedFetch}
                    onRefreshDashboard={fetchDashboard}
                    onRefreshStore={refreshStore}
                    showToast={showToast}
                  />
                )}

                {/* NEWSLETTER & INQUIRIES */}
                {tab === 'newsletter' && (
                  <div className="space-y-8">
                    <div className="border border-[var(--g-border)] p-6 space-y-4">
                      <div className="flex items-center justify-between">
                        <h2 className="font-editorial text-2xl">
                          {a.newsletter.subscribersTitle} ({data.newsletter.length})
                        </h2>
                        <button
                          type="button"
                          onClick={exportSubscribersCSV}
                          className="px-4 py-2 border border-[var(--g-border)] text-xs uppercase tracking-[0.14em] cursor-pointer"
                        >
                          {a.newsletter.downloadCsv}
                        </button>
                      </div>
                      {data.newsletter.length === 0 ? (
                        <p className="text-xs text-[var(--g-muted)]">{a.newsletter.noSubscribers}</p>
                      ) : (
                        <ul className="divide-y divide-[var(--g-border)] text-xs">
                          {data.newsletter.map((sub) => (
                            <li key={sub.id} className="py-2.5 flex justify-between">
                              <span>{sub.email} {sub.countryCode ? `(${sub.countryCode})` : ''}</span>
                              <span className="tabular-nums text-[var(--g-muted)]">
                                {new Date(sub.subscribedAt).toLocaleDateString(isTr ? 'tr-TR' : 'en-US')}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    <div className="border border-[var(--g-border)] p-6 space-y-4">
                      <h2 className="font-editorial text-2xl">
                        {a.newsletter.inquiriesTitle} ({data.inquiries.length})
                      </h2>
                      {data.inquiries.length === 0 ? (
                        <p className="text-xs text-[var(--g-muted)]">{a.newsletter.noInquiries}</p>
                      ) : (
                        <div className="space-y-3">
                          {data.inquiries.map((inq) => (
                            <div key={inq.id} className="border border-[var(--g-border)] p-4 text-xs space-y-1.5">
                              <div className="flex justify-between">
                                <strong>
                                  {inq.subject} — {inq.name} ({inq.email})
                                </strong>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await authedFetch(`/api/admin/inquiries/${inq.id}`, {
                                      method: 'PUT',
                                      body: JSON.stringify({ status: inq.status === 'new' ? 'reviewed' : 'new' }),
                                    });
                                    await fetchDashboard();
                                  }}
                                  className="underline cursor-pointer uppercase"
                                >
                                  {inq.status === 'new' ? a.newsletter.statusNew : a.newsletter.statusReviewed}
                                </button>
                              </div>
                              <p className="text-[var(--g-text-sec)]">{inq.message}</p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* SECURITY & AUDIT LOGS */}
                {tab === 'security' && (
                  <AdminSecurityTab
                    totpEnabled={data.totpEnabled}
                    auditLogs={data.auditLogs}
                    errorLogs={data.errorLogs}
                    lang={lang}
                    authedFetch={authedFetch}
                    onRefreshDashboard={fetchDashboard}
                    showToast={showToast}
                  />
                )}

                {/* SETTINGS */}
                {tab === 'settings' && (
                  <form onSubmit={handleSaveSettings} className="border border-[var(--g-border)] p-6 space-y-5">
                    <h2 className="font-editorial text-3xl">{a.settings.title}</h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                      <div>
                        <label className="block text-[11px] uppercase tracking-[0.14em] mb-1">{a.settings.companyName}</label>
                        <input
                          type="text"
                          value={data.settings.companyName || ''}
                          onChange={(e) => setData({ ...data, settings: { ...data.settings, companyName: e.target.value } })}
                          className="w-full px-3 py-2 bg-[var(--g-surface)] border border-[var(--g-border)]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] uppercase tracking-[0.14em] mb-1">{a.settings.taxOfficeId}</label>
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="text"
                            placeholder={a.settings.taxOfficePlaceholder}
                            value={data.settings.taxOffice || ''}
                            onChange={(e) => setData({ ...data, settings: { ...data.settings, taxOffice: e.target.value } })}
                            className="w-full px-3 py-2 bg-[var(--g-surface)] border border-[var(--g-border)]"
                          />
                          <input
                            type="text"
                            placeholder={a.settings.taxNumberPlaceholder}
                            value={data.settings.taxNumber || ''}
                            onChange={(e) => setData({ ...data, settings: { ...data.settings, taxNumber: e.target.value } })}
                            className="w-full px-3 py-2 bg-[var(--g-surface)] border border-[var(--g-border)] tabular-nums"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-[11px] uppercase tracking-[0.14em] mb-1">{a.settings.careEmail}</label>
                        <input
                          type="email"
                          value={data.settings.supportEmail}
                          onChange={(e) => setData({ ...data, settings: { ...data.settings, supportEmail: e.target.value } })}
                          className="w-full px-3 py-2 bg-[var(--g-surface)] border border-[var(--g-border)]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] uppercase tracking-[0.14em] mb-1">{a.settings.phoneNumbers}</label>
                        <input
                          type="text"
                          value={data.settings.phoneNumbers || ''}
                          onChange={(e) => setData({ ...data, settings: { ...data.settings, phoneNumbers: e.target.value } })}
                          className="w-full px-3 py-2 bg-[var(--g-surface)] border border-[var(--g-border)]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] uppercase tracking-[0.14em] mb-1">{a.settings.operatingHours}</label>
                        <input
                          type="text"
                          value={data.settings.supportHours}
                          onChange={(e) => setData({ ...data, settings: { ...data.settings, supportHours: e.target.value } })}
                          className="w-full px-3 py-2 bg-[var(--g-surface)] border border-[var(--g-border)]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] uppercase tracking-[0.14em] mb-1">{a.settings.pressEmail}</label>
                        <input
                          type="email"
                          value={data.settings.pressEmail}
                          onChange={(e) => setData({ ...data, settings: { ...data.settings, pressEmail: e.target.value } })}
                          className="w-full px-3 py-2 bg-[var(--g-surface)] border border-[var(--g-border)]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] uppercase tracking-[0.14em] mb-1">{a.settings.standardShipping}</label>
                        <input
                          type="number"
                          min={0}
                          value={data.settings.standardShippingRate}
                          onChange={(e) =>
                            setData({ ...data, settings: { ...data.settings, standardShippingRate: Number(e.target.value) } })
                          }
                          className="w-full px-3 py-2 bg-[var(--g-surface)] border border-[var(--g-border)] tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] uppercase tracking-[0.14em] mb-1">{a.settings.expressShipping}</label>
                        <input
                          type="number"
                          min={0}
                          value={data.settings.expressShippingRate}
                          onChange={(e) =>
                            setData({ ...data, settings: { ...data.settings, expressShippingRate: Number(e.target.value) } })
                          }
                          className="w-full px-3 py-2 bg-[var(--g-surface)] border border-[var(--g-border)] tabular-nums"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[11px] uppercase tracking-[0.14em] mb-1">{a.settings.registeredAddress}</label>
                      <input
                        type="text"
                        value={data.settings.studioAddress}
                        onChange={(e) => setData({ ...data, settings: { ...data.settings, studioAddress: e.target.value } })}
                        className="w-full px-3 py-2 bg-[var(--g-surface)] border border-[var(--g-border)] text-sm"
                      />
                    </div>
                    <button
                      type="submit"
                      className="px-7 py-3 bg-[var(--g-accent)] text-[var(--g-accent-text)] text-xs uppercase tracking-[0.2em] cursor-pointer"
                    >
                      {a.settings.saveSettings}
                    </button>
                  </form>
                )}
              </>
            )}
          </main>
        </div>
      </div>
    </div>
  );
}
