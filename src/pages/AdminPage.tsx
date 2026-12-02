import { useCallback, useEffect, useState } from 'react';
import {
  LayoutDashboard,
  Package,
  Layers,
  ShoppingCart,
  Users,
  Boxes,
  Percent,
  FileEdit,
  Mail,
  Settings,
  Plus,
  Trash2,
  Upload,
  Download,
  Database,
  LogOut,
  Check,
} from 'lucide-react';
import type {
  CategoryItem,
  CollectionItem,
  ContactInquiry,
  CustomerRecord,
  CustomerServicePageCMS,
  DiscountCode,
  HomepageCMS,
  NewsletterSubscriber,
  OrderRecord,
  Product,
  SizeCode,
  StoreSettings,
} from '../types';
import { useStore } from '../context/StoreContext';
import { formatUSD } from '../components/EditorialImage';

type AdminTab =
  | 'overview'
  | 'products'
  | 'catalog'
  | 'orders'
  | 'customers'
  | 'inventory'
  | 'discounts'
  | 'cms'
  | 'newsletter'
  | 'settings';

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
  stripeConfigured: boolean;
  persistentDatabase?: boolean;
}

const ALL_SIZES: SizeCode[] = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];

export function AdminPage() {
  const { adminToken, adminEmail, setAdminAuth, refreshStore, showToast } = useStore();
  const [authStatus, setAuthStatus] = useState<{ needsSetup: boolean; envOverride: boolean } | null>(null);
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authError, setAuthError] = useState('');

  const [tab, setTab] = useState<AdminTab>('overview');
  const [data, setData] = useState<AdminDashboardPayload | null>(null);
  const [loading, setLoading] = useState(false);

  // Product Editor State
  const [editingProduct, setEditingProduct] = useState<Partial<Product> | null>(null);
  const [priceInput, setPriceInput] = useState('650');
  const [uploadingImage, setUploadingImage] = useState(false);

  const parseDecimalPrice = (raw: string): number => {
    const normalized = raw.trim().replace(/\s+/g, '').replace(',', '.');
    if (!/^\d+(\.\d{1,2})?$/.test(normalized)) {
      const parsed = Number(normalized);
      if (!Number.isFinite(parsed) || parsed <= 0) return NaN;
      return Math.round(parsed * 100) / 100;
    }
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
        setAuthStatus((await res.json()) as { needsSetup: boolean; envOverride: boolean });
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
        body: JSON.stringify({ email: authEmail, password: authPassword }),
      });
      const payload = (await res.json()) as {
        token?: string;
        admin?: { email: string };
        error?: string;
      };
      if (!res.ok || !payload.token) {
        setAuthError(payload.error || 'Authentication failed.');
        return;
      }
      setAdminAuth(payload.token, payload.admin?.email || authEmail);
      setAuthPassword('');
      fetchAuthStatus();
    } catch {
      setAuthError('Unable to reach administration authentication service.');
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
        body: JSON.stringify({ dataUrl }),
      });
      const out = (await res.json()) as { url?: string; error?: string };
      if (res.ok && out.url) {
        setEditingProduct((prev) =>
          prev ? { ...prev, images: [...(prev.images || []), out.url!] } : prev
        );
        showToast('Image uploaded');
      } else {
        showToast(out.error || 'Upload failed');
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
      showToast('Please enter a valid positive price (e.g. 48.99 or 48,99)');
      return;
    }
    const isNew = !editingProduct.id;
    const url = isNew ? '/api/admin/products' : `/api/admin/products/${editingProduct.id}`;
    const method = isNew ? 'POST' : 'PUT';
    const res = await authedFetch(url, {
      method,
      body: JSON.stringify({ ...editingProduct, price: parsedPrice }),
    });
    if (res.ok) {
      setEditingProduct(null);
      await fetchDashboard();
      await refreshStore();
      showToast(isNew ? 'Product created' : 'Product updated');
    } else {
      const err = (await res.json()) as { error?: string };
      showToast(err.error || 'Unable to save product');
    }
  };

  const handleDeleteProduct = async (id: string) => {
    const res = await authedFetch(`/api/admin/products/${id}`, { method: 'DELETE' });
    if (res.ok) {
      await fetchDashboard();
      await refreshStore();
      showToast('Product removed');
    }
  };

  const handleOrderUpdate = async (id: string, status: OrderRecord['status'], trackingNumber?: string) => {
    const res = await authedFetch(`/api/admin/orders/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ status, trackingNumber }),
    });
    if (res.ok) {
      await fetchDashboard();
      showToast('Order updated');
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
      showToast('Discount code created');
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
      showToast('Homepage CMS updated');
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
      showToast('Page content saved');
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
      showToast('Store settings saved');
    }
  };

  const exportSubscribersCSV = () => {
    if (!data?.newsletter) return;
    const csv = ['Email,Subscribed At', ...data.newsletter.map((n) => `${n.email},${n.subscribedAt}`)].join(
      '\n'
    );
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'guttians-newsletter.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportBackup = async () => {
    try {
      const res = await authedFetch('/api/admin/export-backup');
      if (!res.ok) {
        showToast('Backup export failed');
        return;
      }
      const payload = await res.json();
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `guttians-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('Full store backup downloaded');
    } catch {
      showToast('Unable to export backup');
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
        showToast(out.error || 'Backup restore failed');
        return;
      }
      await fetchDashboard();
      await refreshStore();
      showToast(`Backup restored (${out.restoredProducts ?? 0} products)`);
    } catch {
      showToast('Invalid JSON backup file');
    }
  };

  // Unauthenticated Admin Gate
  if (!adminToken) {
    return (
      <div className="pt-28 pb-24 px-6 bg-[#F5F2EC] text-[#34312E] min-h-screen">
        <div className="max-w-md mx-auto border border-[#171717]/15 bg-[#E8E1D7]/35 p-8 md:p-10">
          <p className="text-[11px] uppercase tracking-[0.24em] text-[#A99A88] mb-2">
            Protected Portal
          </p>
          <h1 className="font-editorial text-3xl md:text-4xl text-[#171717] mb-3">
            {authStatus?.needsSetup ? 'Claim Administration Studio' : 'Administration Sign In'}
          </h1>
          <p className="text-xs text-[#34312E]/80 mb-6 leading-relaxed">
            {authStatus?.needsSetup
              ? 'First-run setup: create your primary administrator credentials to lock and manage the GUTTIANS flagship.'
              : authStatus?.envOverride
              ? 'Enter your configured environment administration passcode.'
              : 'Sign in with your administrator email and password.'}
          </p>

          <form onSubmit={handleAdminAuth} className="space-y-4">
            <div>
              <label className="block text-[11px] uppercase tracking-[0.16em] mb-1.5">
                Administrator Email
              </label>
              <input
                type="email"
                required={!authStatus?.envOverride}
                value={authEmail}
                onChange={(e) => setAuthEmail(e.target.value)}
                placeholder="director@guttians.com"
                className="w-full px-3.5 py-3 bg-[#F5F2EC] border border-[#171717]/20 text-sm focus:outline-none focus:border-[#171717]"
              />
            </div>

            <div>
              <label className="block text-[11px] uppercase tracking-[0.16em] mb-1.5">
                {authStatus?.envOverride ? 'Passcode' : 'Password (8+ characters)'}
              </label>
              <input
                type="password"
                required
                minLength={authStatus?.envOverride ? 1 : 8}
                value={authPassword}
                onChange={(e) => setAuthPassword(e.target.value)}
                className="w-full px-3.5 py-3 bg-[#F5F2EC] border border-[#171717]/20 text-sm focus:outline-none focus:border-[#171717]"
              />
            </div>

            {authError && <p className="text-xs text-rose-700">{authError}</p>}

            <button
              type="submit"
              className="w-full py-3.5 bg-[#171717] text-[#F5F2EC] text-xs uppercase tracking-[0.2em] hover:bg-[#34312E] transition-colors cursor-pointer"
            >
              {authStatus?.needsSetup ? 'Initialize & Enter Studio' : 'Enter Studio'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const paidRevenue = (data?.orders ?? [])
    .filter((o) => o.paymentStatus === 'paid')
    .reduce((sum, o) => sum + o.total, 0);
  const lowStockProducts = (data?.products ?? []).filter((p) => p.totalStock <= 10);

  const navItems: { id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'products', label: 'Products', icon: Package },
    { id: 'catalog', label: 'Categories & Collections', icon: Layers },
    { id: 'orders', label: 'Orders', icon: ShoppingCart },
    { id: 'customers', label: 'Customers', icon: Users },
    { id: 'inventory', label: 'Inventory', icon: Boxes },
    { id: 'discounts', label: 'Discounts', icon: Percent },
    { id: 'cms', label: 'Homepage & CMS', icon: FileEdit },
    { id: 'newsletter', label: 'Newsletter & Inquiries', icon: Mail },
    { id: 'settings', label: 'Store Settings', icon: Settings },
  ];

  return (
    <div className="pt-20 bg-[#F5F2EC] text-[#34312E] min-h-screen">
      <div className="max-w-[1440px] mx-auto px-5 md:px-10 py-8">
        {/* Top Bar */}
        <div className="pb-6 mb-8 border-b border-[#171717]/15 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-[11px] uppercase tracking-[0.22em] text-[#A99A88]">
              GUTTIANS Administration Studio
            </p>
            <h1 className="font-editorial text-3xl md:text-4xl text-[#171717]">
              Flagship Management
            </h1>
          </div>
          <div className="flex items-center gap-4 text-xs">
            <span className="text-[#34312E]/75">{adminEmail}</span>
            <button
              type="button"
              onClick={() => setAdminAuth(null, null)}
              className="inline-flex items-center gap-1.5 px-4 py-2 border border-[#171717]/25 hover:bg-[#171717] hover:text-[#F5F2EC] transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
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
                        ? 'bg-[#171717] text-[#F5F2EC]'
                        : 'text-[#34312E] hover:bg-[#E8E1D7]/70'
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
              <div className="py-20 text-center text-sm text-[#34312E]/70">
                Loading administration data...
              </div>
            ) : (
              <>
                {/* OVERVIEW */}
                {tab === 'overview' && (
                  <div className="space-y-8">
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      {[
                        ['Verified Revenue', formatUSD(paidRevenue)],
                        ['Total Orders', String(data.orders.length)],
                        ['Active Pieces', String(data.products.filter((p) => p.status === 'active').length)],
                        ['Subscribers', String(data.newsletter.length)],
                      ].map(([label, val]) => (
                        <div key={label} className="border border-[#171717]/15 bg-[#E8E1D7]/35 p-5">
                          <p className="text-[11px] uppercase tracking-[0.16em] text-[#A99A88]">{label}</p>
                          <p className="mt-2 font-editorial text-3xl text-[#171717] tabular-nums">{val}</p>
                        </div>
                      ))}
                    </div>

                    <div className="border border-[#171717]/15 p-6 bg-[#E8E1D7]/25 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div>
                        <p className="text-xs uppercase tracking-[0.16em] text-[#171717] font-medium">
                          PayTR Payment Gateway Status (USD)
                        </p>
                        <p className="text-xs text-[#34312E]/80 mt-1">
                          {data.stripeConfigured
                            ? 'PayTR iFrame checkout is active. Callback URL: https://www.guttians.com/api/checkout/paytr-callback'
                            : 'Add PAYTR_MERCHANT_ID, PAYTR_MERCHANT_KEY, and PAYTR_MERCHANT_SALT in Secrets, and set PayTR Callback URL to https://www.guttians.com/api/checkout/paytr-callback.'}
                        </p>
                      </div>
                      <span className="text-xs uppercase tracking-[0.16em] px-3 py-1.5 border border-[#171717]/20 whitespace-nowrap">
                        {data.stripeConfigured ? 'PayTR Active' : 'Awaiting PayTR Keys'}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className="border border-[#171717]/15 p-6">
                        <h2 className="font-editorial text-2xl text-[#171717] mb-4">Recent Orders</h2>
                        {data.orders.length === 0 ? (
                          <p className="text-xs text-[#34312E]/70">No orders placed yet.</p>
                        ) : (
                          <div className="space-y-3 text-xs">
                            {data.orders.slice(0, 5).map((ord) => (
                              <div key={ord.id} className="flex justify-between py-2 border-b border-[#171717]/10">
                                <span>
                                  {ord.orderNumber} · {ord.customer.firstName} {ord.customer.lastName}
                                </span>
                                <span className="tabular-nums font-medium">{formatUSD(ord.total)}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="border border-[#171717]/15 p-6">
                        <h2 className="font-editorial text-2xl text-[#171717] mb-4">Low Stock Watchlist</h2>
                        {lowStockProducts.length === 0 ? (
                          <p className="text-xs text-[#34312E]/70">All pieces have healthy inventory.</p>
                        ) : (
                          <div className="space-y-3 text-xs">
                            {lowStockProducts.map((p) => (
                              <div key={p.id} className="flex justify-between py-2 border-b border-[#171717]/10">
                                <span>{p.name}</span>
                                <span className="tabular-nums">{p.totalStock} units</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {/* PRODUCTS */}
                {tab === 'products' && (
                  <div className="space-y-6">
                    <div className="flex items-center justify-between">
                      <h2 className="font-editorial text-3xl text-[#171717]">Products ({data.products.length})</h2>
                      <button
                        type="button"
                        onClick={() => {
                          setPriceInput('650');
                          setEditingProduct({
                            name: '',
                            price: 650,
                            category: 'Dresses',
                            subcategory: 'Dresses',
                            collection: 'Civilization I',
                            style: 'Minimalist',
                            description: '',
                            composition: '100% Mulberry Silk',
                            careInstructions: 'Specialist dry clean only.',
                            modelMeasurements: '',
                            garmentMeasurements: '',
                            sizes: ['XS', 'S', 'M', 'L', 'XL'],
                            colors: [{ name: 'Warm Ivory', hex: '#F5F2EC' }],
                            images: ['/src/assets/images/lookbook_draped_dress_1796155629943.jpg'],
                            stockBySize: { XS: 5, S: 5, M: 5, L: 5, XL: 5 },
                            status: 'active',
                            isNewArrival: true,
                            isFeatured: false,
                            isBestseller: false,
                            tags: [],
                          });
                        }}
                        className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#171717] text-[#F5F2EC] text-xs uppercase tracking-[0.16em] cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                        <span>Add Product</span>
                      </button>
                    </div>

                    <div className="border border-[#171717]/15 bg-[#E8E1D7]/35 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-xs">
                      <div className="flex items-start gap-2.5">
                        <Database className="w-4 h-4 mt-0.5 shrink-0 text-[#171717]" />
                        <div>
                          <p className="font-medium text-[#171717]">
                            {data.persistentDatabase
                              ? 'Kalıcı Veritabanı Aktif (PostgreSQL) — Ürünler ve görseller silinmez'
                              : 'Geçici Depolama Modu (Yerel JSON) — Ücretsiz Render/Önizleme yeniden başlatmada sıfırlanabilir'}
                          </p>
                          <p className="text-[#34312E]/75 mt-0.5">
                            {data.persistentDatabase
                              ? 'Eklediğiniz tüm ürünler ve görseller veritabanında kalıcı olarak saklanmaktadır. İsterseniz JSON yedeği de alabilirsiniz.'
                              : 'Kalıcı koruma için Render’da ücretsiz PostgreSQL (DATABASE_URL) bağlayabilir veya her değişiklikten sonra tek tıkla Yedek İndir (JSON) alabilirsiniz.'}
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={handleExportBackup}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#171717]/25 bg-[#F5F2EC] hover:bg-[#171717] hover:text-[#F5F2EC] transition-colors uppercase tracking-[0.12em] cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Yedek İndir (JSON)</span>
                        </button>
                        <label className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#171717]/25 bg-[#F5F2EC] hover:bg-[#171717] hover:text-[#F5F2EC] transition-colors uppercase tracking-[0.12em] cursor-pointer">
                          <Upload className="w-3.5 h-3.5" />
                          <span>Yedek Yükle (JSON)</span>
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
                      <form
                        onSubmit={handleSaveProduct}
                        className="border border-[#171717]/20 bg-[#E8E1D7]/35 p-6 space-y-5"
                      >
                        <div className="flex items-center justify-between border-b border-[#171717]/10 pb-3">
                          <h3 className="font-editorial text-2xl text-[#171717]">
                            {editingProduct.id ? `Edit ${editingProduct.name}` : 'New Product'}
                          </h3>
                          <button
                            type="button"
                            onClick={() => setEditingProduct(null)}
                            className="text-xs uppercase tracking-[0.16em] underline cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                          <div>
                            <label className="block text-[11px] uppercase tracking-[0.14em] mb-1">Name *</label>
                            <input
                              required
                              type="text"
                              value={editingProduct.name || ''}
                              onChange={(e) => setEditingProduct({ ...editingProduct, name: e.target.value })}
                              className="w-full px-3 py-2 bg-[#F5F2EC] border border-[#171717]/20 text-sm"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] uppercase tracking-[0.14em] mb-1">Price (USD) *</label>
                            <input
                              required
                              type="text"
                              inputMode="decimal"
                              placeholder="48.99 or 48,99"
                              value={priceInput}
                              onChange={(e) => {
                                const cleaned = e.target.value.replace(/[^0-9.,]/g, '');
                                setPriceInput(cleaned);
                                const parsed = parseDecimalPrice(cleaned);
                                if (Number.isFinite(parsed) && parsed > 0) {
                                  setEditingProduct({ ...editingProduct, price: parsed });
                                }
                              }}
                              className="w-full px-3 py-2 bg-[#F5F2EC] border border-[#171717]/20 text-sm tabular-nums"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] uppercase tracking-[0.14em] mb-1">Status</label>
                            <select
                              value={editingProduct.status || 'active'}
                              onChange={(e) =>
                                setEditingProduct({
                                  ...editingProduct,
                                  status: e.target.value as Product['status'],
                                })
                              }
                              className="w-full px-3 py-2 bg-[#F5F2EC] border border-[#171717]/20 text-sm"
                            >
                              <option value="active">Active</option>
                              <option value="draft">Draft</option>
                              <option value="archived">Archived</option>
                            </select>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                          <div>
                            <label className="block text-[11px] uppercase tracking-[0.14em] mb-1">Category</label>
                            <select
                              value={editingProduct.category || 'Dresses'}
                              onChange={(e) =>
                                setEditingProduct({ ...editingProduct, category: e.target.value })
                              }
                              className="w-full px-3 py-2 bg-[#F5F2EC] border border-[#171717]/20 text-sm"
                            >
                              {data.categories.map((c) => (
                                <option key={c.id} value={c.name}>
                                  {c.name}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="block text-[11px] uppercase tracking-[0.14em] mb-1">Collection</label>
                            <select
                              value={editingProduct.collection || 'Civilization I'}
                              onChange={(e) =>
                                setEditingProduct({ ...editingProduct, collection: e.target.value })
                              }
                              className="w-full px-3 py-2 bg-[#F5F2EC] border border-[#171717]/20 text-sm"
                            >
                              {data.collections.map((c) => (
                                <option key={c.id} value={c.name}>
                                  {c.name}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="block text-[11px] uppercase tracking-[0.14em] mb-1">Style</label>
                            <input
                              type="text"
                              value={editingProduct.style || ''}
                              onChange={(e) => setEditingProduct({ ...editingProduct, style: e.target.value })}
                              className="w-full px-3 py-2 bg-[#F5F2EC] border border-[#171717]/20 text-sm"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-[11px] uppercase tracking-[0.14em] mb-1">Description</label>
                          <textarea
                            rows={3}
                            value={editingProduct.description || ''}
                            onChange={(e) =>
                              setEditingProduct({ ...editingProduct, description: e.target.value })
                            }
                            className="w-full px-3 py-2 bg-[#F5F2EC] border border-[#171717]/20 text-sm"
                          />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div>
                            <label className="block text-[11px] uppercase tracking-[0.14em] mb-1">Composition</label>
                            <input
                              type="text"
                              value={editingProduct.composition || ''}
                              onChange={(e) =>
                                setEditingProduct({ ...editingProduct, composition: e.target.value })
                              }
                              className="w-full px-3 py-2 bg-[#F5F2EC] border border-[#171717]/20 text-sm"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] uppercase tracking-[0.14em] mb-1">Care Instructions</label>
                            <input
                              type="text"
                              value={editingProduct.careInstructions || ''}
                              onChange={(e) =>
                                setEditingProduct({ ...editingProduct, careInstructions: e.target.value })
                              }
                              className="w-full px-3 py-2 bg-[#F5F2EC] border border-[#171717]/20 text-sm"
                            />
                          </div>
                        </div>

                        {/* Sizes & Stock */}
                        <div>
                          <p className="text-[11px] uppercase tracking-[0.14em] mb-2">
                            Available Sizes & Stock Quantities
                          </p>
                          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                            {ALL_SIZES.map((s) => {
                              const enabled = editingProduct.sizes?.includes(s);
                              const qty = editingProduct.stockBySize?.[s] ?? 0;
                              return (
                                <div key={s} className="border border-[#171717]/15 p-2 bg-[#F5F2EC]">
                                  <label className="flex items-center gap-1.5 text-xs font-medium cursor-pointer mb-1">
                                    <input
                                      type="checkbox"
                                      checked={Boolean(enabled)}
                                      onChange={(e) => {
                                        const curr = editingProduct.sizes || [];
                                        const next = e.target.checked
                                          ? [...curr, s]
                                          : curr.filter((x) => x !== s);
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
                                    className="w-full px-1.5 py-1 border border-[#171717]/20 text-xs tabular-nums"
                                  />
                                </div>
                              );
                            })}
                          </div>
                        </div>

                        {/* Images */}
                        <div>
                          <div className="flex items-center justify-between mb-2">
                            <p className="text-[11px] uppercase tracking-[0.14em]">Product Images</p>
                            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#171717]/25 text-xs cursor-pointer hover:bg-[#171717] hover:text-[#F5F2EC] transition-colors">
                              <Upload className="w-3.5 h-3.5" />
                              <span>{uploadingImage ? 'Uploading...' : 'Upload Image'}</span>
                              <input
                                type="file"
                                accept="image/jpeg,image/png,image/webp"
                                className="hidden"
                                onChange={(e) => {
                                  const f = e.target.files?.[0];
                                  if (f) handleUploadImage(f);
                                }}
                              />
                            </label>
                          </div>
                          <div className="flex flex-wrap gap-3">
                            {(editingProduct.images || []).map((img, i) => (
                              <div key={`${img}_${i}`} className="relative w-20">
                                <img
                                  src={img}
                                  alt="Product preview"
                                  className="w-20 h-24 object-cover border border-[#171717]/20"
                                />
                                <button
                                  type="button"
                                  onClick={() =>
                                    setEditingProduct({
                                      ...editingProduct,
                                      images: (editingProduct.images || []).filter((_, idx) => idx !== i),
                                    })
                                  }
                                  className="absolute -top-2 -right-2 w-5 h-5 bg-[#171717] text-white text-[10px] flex items-center justify-center cursor-pointer"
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
                              onChange={(e) =>
                                setEditingProduct({ ...editingProduct, isNewArrival: e.target.checked })
                              }
                            />
                            <span>New Arrival</span>
                          </label>
                          <label className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={Boolean(editingProduct.isFeatured)}
                              onChange={(e) =>
                                setEditingProduct({ ...editingProduct, isFeatured: e.target.checked })
                              }
                            />
                            <span>Featured</span>
                          </label>
                          <label className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={Boolean(editingProduct.isBestseller)}
                              onChange={(e) =>
                                setEditingProduct({ ...editingProduct, isBestseller: e.target.checked })
                              }
                            />
                            <span>Bestseller</span>
                          </label>
                        </div>

                        <button
                          type="submit"
                          className="px-7 py-3 bg-[#171717] text-[#F5F2EC] text-xs uppercase tracking-[0.2em] cursor-pointer"
                        >
                          Save Product
                        </button>
                      </form>
                    )}

                    <div className="overflow-x-auto border border-[#171717]/15">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="bg-[#E8E1D7]/55 border-b border-[#171717]/15 uppercase tracking-[0.12em]">
                            <th className="py-3 px-4">Piece</th>
                            <th className="py-3 px-4">Category</th>
                            <th className="py-3 px-4">Price</th>
                            <th className="py-3 px-4">Stock</th>
                            <th className="py-3 px-4">Status</th>
                            <th className="py-3 px-4 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#171717]/10">
                          {data.products.map((p) => (
                            <tr key={p.id}>
                              <td className="py-3 px-4 font-medium text-[#171717]">{p.name}</td>
                              <td className="py-3 px-4">{p.category}</td>
                              <td className="py-3 px-4 tabular-nums">{formatUSD(p.price)}</td>
                              <td className="py-3 px-4 tabular-nums">{p.totalStock}</td>
                              <td className="py-3 px-4 uppercase tracking-wider">{p.status}</td>
                              <td className="py-3 px-4 text-right space-x-3">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setPriceInput(String(p.price).replace('.', ','));
                                    setEditingProduct(p);
                                  }}
                                  className="underline cursor-pointer"
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteProduct(p.id)}
                                  className="text-rose-700 hover:underline cursor-pointer"
                                >
                                  Delete
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* CATEGORIES & COLLECTIONS */}
                {tab === 'catalog' && (
                  <div className="space-y-8">
                    <div className="border border-[#171717]/15 p-6 space-y-4">
                      <div className="flex items-center justify-between">
                        <h2 className="font-editorial text-2xl text-[#171717]">Categories</h2>
                        <button
                          type="button"
                          onClick={async () => {
                            await authedFetch('/api/admin/categories', {
                              method: 'PUT',
                              body: JSON.stringify({ categories: data.categories }),
                            });
                            await refreshStore();
                            showToast('Categories saved');
                          }}
                          className="px-5 py-2 bg-[#171717] text-[#F5F2EC] text-xs uppercase tracking-[0.16em] cursor-pointer"
                        >
                          Save Categories
                        </button>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {data.categories.map((cat, idx) => (
                          <div key={cat.id} className="border border-[#171717]/10 p-4 space-y-2 bg-[#E8E1D7]/25">
                            <input
                              type="text"
                              value={cat.name}
                              onChange={(e) => {
                                const next = [...data.categories];
                                next[idx] = { ...cat, name: e.target.value };
                                setData({ ...data, categories: next });
                              }}
                              className="w-full px-2.5 py-1.5 bg-[#F5F2EC] border border-[#171717]/20 text-sm font-medium"
                            />
                            <input
                              type="text"
                              value={cat.description}
                              onChange={(e) => {
                                const next = [...data.categories];
                                next[idx] = { ...cat, description: e.target.value };
                                setData({ ...data, categories: next });
                              }}
                              className="w-full px-2.5 py-1.5 bg-[#F5F2EC] border border-[#171717]/20 text-xs"
                            />
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="border border-[#171717]/15 p-6 space-y-4">
                      <div className="flex items-center justify-between">
                        <h2 className="font-editorial text-2xl text-[#171717]">Collections</h2>
                        <button
                          type="button"
                          onClick={async () => {
                            await authedFetch('/api/admin/collections', {
                              method: 'PUT',
                              body: JSON.stringify({ collections: data.collections }),
                            });
                            await refreshStore();
                            showToast('Collections saved');
                          }}
                          className="px-5 py-2 bg-[#171717] text-[#F5F2EC] text-xs uppercase tracking-[0.16em] cursor-pointer"
                        >
                          Save Collections
                        </button>
                      </div>
                      <div className="space-y-4">
                        {data.collections.map((col, idx) => (
                          <div key={col.id} className="border border-[#171717]/10 p-4 space-y-2 bg-[#E8E1D7]/25">
                            <input
                              type="text"
                              value={col.name}
                              onChange={(e) => {
                                const next = [...data.collections];
                                next[idx] = { ...col, name: e.target.value };
                                setData({ ...data, collections: next });
                              }}
                              className="w-full px-3 py-2 bg-[#F5F2EC] border border-[#171717]/20 text-sm font-medium"
                            />
                            <textarea
                              rows={2}
                              value={col.description}
                              onChange={(e) => {
                                const next = [...data.collections];
                                next[idx] = { ...col, description: e.target.value };
                                setData({ ...data, collections: next });
                              }}
                              className="w-full px-3 py-2 bg-[#F5F2EC] border border-[#171717]/20 text-xs"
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
                    <h2 className="font-editorial text-3xl text-[#171717]">Orders ({data.orders.length})</h2>
                    {data.orders.length === 0 ? (
                      <div className="border border-[#171717]/15 p-10 text-center text-sm text-[#34312E]/75">
                        No orders recorded yet. Real customer orders appear here after checkout.
                      </div>
                    ) : (
                      <div className="space-y-4">
                        {data.orders.map((ord) => (
                          <div key={ord.id} className="border border-[#171717]/15 p-5 space-y-3 bg-[#E8E1D7]/20">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                              <div>
                                <p className="font-medium text-sm text-[#171717] tabular-nums">
                                  {ord.orderNumber} · {formatUSD(ord.total)}
                                </p>
                                <p className="text-xs text-[#34312E]/75">
                                  {ord.customer.firstName} {ord.customer.lastName} ({ord.customer.email}) ·{' '}
                                  {ord.customer.city}, {ord.customer.state} {ord.customer.zip}
                                </p>
                              </div>
                              <div className="flex items-center gap-2 text-xs">
                                <span className="uppercase tracking-wider px-2 py-1 border border-[#171717]/20">
                                  Payment: {ord.paymentStatus}
                                </span>
                                <select
                                  value={ord.status}
                                  onChange={(e) =>
                                    handleOrderUpdate(
                                      ord.id,
                                      e.target.value as OrderRecord['status'],
                                      ord.trackingNumber
                                    )
                                  }
                                  className="px-2.5 py-1 bg-[#F5F2EC] border border-[#171717]/25"
                                >
                                  <option value="pending">Pending</option>
                                  <option value="processing">Processing</option>
                                  <option value="shipped">Shipped</option>
                                  <option value="delivered">Delivered</option>
                                  <option value="cancelled">Cancelled</option>
                                </select>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* CUSTOMERS */}
                {tab === 'customers' && (
                  <div className="space-y-4">
                    <h2 className="font-editorial text-3xl text-[#171717]">
                      Registered Clients ({data.customers.length})
                    </h2>
                    {data.customers.length === 0 ? (
                      <div className="border border-[#171717]/15 p-10 text-center text-sm text-[#34312E]/75">
                        Registered client accounts will appear here.
                      </div>
                    ) : (
                      <div className="border border-[#171717]/15 overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead>
                            <tr className="bg-[#E8E1D7]/55 border-b border-[#171717]/15 uppercase tracking-[0.12em]">
                              <th className="py-3 px-4">Name</th>
                              <th className="py-3 px-4">Email</th>
                              <th className="py-3 px-4">Joined</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#171717]/10">
                            {data.customers.map((c) => (
                              <tr key={c.id}>
                                <td className="py-3 px-4 font-medium">
                                  {c.firstName} {c.lastName}
                                </td>
                                <td className="py-3 px-4">{c.email}</td>
                                <td className="py-3 px-4 tabular-nums">
                                  {new Date(c.createdAt).toLocaleDateString()}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}

                {/* INVENTORY */}
                {tab === 'inventory' && (
                  <div className="space-y-4">
                    <h2 className="font-editorial text-3xl text-[#171717]">Inventory Matrix</h2>
                    <div className="overflow-x-auto border border-[#171717]/15">
                      <table className="w-full text-left text-xs tabular-nums">
                        <thead>
                          <tr className="bg-[#E8E1D7]/55 border-b border-[#171717]/15 uppercase tracking-[0.12em]">
                            <th className="py-3 px-4">Product</th>
                            {ALL_SIZES.map((s) => (
                              <th key={s} className="py-3 px-2 text-center">
                                {s}
                              </th>
                            ))}
                            <th className="py-3 px-4 text-right">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#171717]/10">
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
                                      className="w-12 px-1.5 py-1 border border-[#171717]/20 text-center bg-[#F5F2EC]"
                                    />
                                  ) : (
                                    <span className="text-[#34312E]/35">—</span>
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
                                    showToast(`Stock updated for ${p.name}`);
                                  }}
                                  className="inline-flex items-center gap-1 px-3 py-1 bg-[#171717] text-[#F5F2EC] cursor-pointer"
                                >
                                  <Check className="w-3 h-3" />
                                  <span>Save</span>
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
                    <h2 className="font-editorial text-3xl text-[#171717]">Discounts</h2>
                    <form
                      onSubmit={handleCreateDiscount}
                      className="border border-[#171717]/15 bg-[#E8E1D7]/30 p-5 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end"
                    >
                      <div>
                        <label className="block text-[11px] uppercase tracking-[0.14em] mb-1">Code</label>
                        <input
                          required
                          type="text"
                          value={newDiscount.code}
                          onChange={(e) => setNewDiscount({ ...newDiscount, code: e.target.value.toUpperCase() })}
                          placeholder="GUTTIANS10"
                          className="w-full px-3 py-2 bg-[#F5F2EC] border border-[#171717]/20 text-xs uppercase"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] uppercase tracking-[0.14em] mb-1">Type</label>
                        <select
                          value={newDiscount.type}
                          onChange={(e) =>
                            setNewDiscount({ ...newDiscount, type: e.target.value as 'percentage' | 'fixed' })
                          }
                          className="w-full px-3 py-2 bg-[#F5F2EC] border border-[#171717]/20 text-xs"
                        >
                          <option value="percentage">Percentage (%)</option>
                          <option value="fixed">Fixed ($ USD)</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] uppercase tracking-[0.14em] mb-1">Value</label>
                        <input
                          required
                          type="number"
                          min={1}
                          value={newDiscount.value}
                          onChange={(e) => setNewDiscount({ ...newDiscount, value: Number(e.target.value) })}
                          className="w-full px-3 py-2 bg-[#F5F2EC] border border-[#171717]/20 text-xs tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] uppercase tracking-[0.14em] mb-1">Note</label>
                        <input
                          type="text"
                          value={newDiscount.description}
                          onChange={(e) => setNewDiscount({ ...newDiscount, description: e.target.value })}
                          placeholder="Private client offer"
                          className="w-full px-3 py-2 bg-[#F5F2EC] border border-[#171717]/20 text-xs"
                        />
                      </div>
                      <button
                        type="submit"
                        className="py-2.5 bg-[#171717] text-[#F5F2EC] text-xs uppercase tracking-[0.16em] cursor-pointer"
                      >
                        Create
                      </button>
                    </form>

                    <div className="space-y-2">
                      {data.discounts.length === 0 ? (
                        <p className="text-xs text-[#34312E]/70">No active discount codes created.</p>
                      ) : (
                        data.discounts.map((d) => (
                          <div
                            key={d.id}
                            className="border border-[#171717]/15 p-4 flex items-center justify-between text-xs"
                          >
                            <div>
                              <strong className="tracking-widest text-[#171717]">{d.code}</strong> ·{' '}
                              {d.type === 'percentage' ? `${d.value}% off` : `${formatUSD(d.value)} off`}{' '}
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
                                {d.active ? 'Active' : 'Paused'}
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  await authedFetch(`/api/admin/discounts/${d.id}`, { method: 'DELETE' });
                                  await fetchDashboard();
                                }}
                                aria-label="Delete discount"
                                className="text-rose-700 cursor-pointer"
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

                {/* HOMEPAGE & CMS */}
                {tab === 'cms' && (
                  <div className="space-y-8">
                    <div className="border border-[#171717]/15 p-6 space-y-5">
                      <div className="flex items-center justify-between">
                        <h2 className="font-editorial text-2xl text-[#171717]">Homepage Banners & Copy</h2>
                        <button
                          type="button"
                          onClick={handleSaveHomepage}
                          className="px-6 py-2 bg-[#171717] text-[#F5F2EC] text-xs uppercase tracking-[0.16em] cursor-pointer"
                        >
                          Publish Homepage
                        </button>
                      </div>

                      {data.homepage.heroSlides.map((slide, idx) => (
                        <div key={slide.id} className="border border-[#171717]/10 p-4 space-y-3 bg-[#E8E1D7]/25">
                          <p className="text-xs uppercase tracking-[0.16em] text-[#A99A88]">
                            Hero Slide 0{idx + 1}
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
                              placeholder="Headline"
                              className="px-3 py-2 bg-[#F5F2EC] border border-[#171717]/20 text-sm"
                            />
                            <input
                              type="text"
                              value={slide.subheading}
                              onChange={(e) => {
                                const slides = [...data.homepage.heroSlides];
                                slides[idx] = { ...slide, subheading: e.target.value };
                                setData({ ...data, homepage: { ...data.homepage, heroSlides: slides } });
                              }}
                              placeholder="Subheading"
                              className="px-3 py-2 bg-[#F5F2EC] border border-[#171717]/20 text-sm"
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
                            placeholder="Image URL"
                            className="w-full px-3 py-2 bg-[#F5F2EC] border border-[#171717]/20 text-xs"
                          />
                        </div>
                      ))}

                      <div className="border border-[#171717]/10 p-4 space-y-3 bg-[#E8E1D7]/25">
                        <p className="text-xs uppercase tracking-[0.16em] text-[#A99A88]">Campaign Banner</p>
                        <input
                          type="text"
                          value={data.homepage.campaignBanner.headline}
                          onChange={(e) =>
                            setData({
                              ...data,
                              homepage: {
                                ...data.homepage,
                                campaignBanner: {
                                  ...data.homepage.campaignBanner,
                                  headline: e.target.value,
                                },
                              },
                            })
                          }
                          className="w-full px-3 py-2 bg-[#F5F2EC] border border-[#171717]/20 text-sm"
                        />
                        <input
                          type="text"
                          value={data.homepage.campaignBanner.description}
                          onChange={(e) =>
                            setData({
                              ...data,
                              homepage: {
                                ...data.homepage,
                                campaignBanner: {
                                  ...data.homepage.campaignBanner,
                                  description: e.target.value,
                                },
                              },
                            })
                          }
                          className="w-full px-3 py-2 bg-[#F5F2EC] border border-[#171717]/20 text-xs"
                        />
                      </div>
                    </div>

                    {/* Editable Pages (About & Customer Service) */}
                    <div className="border border-[#171717]/15 p-6 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <h2 className="font-editorial text-2xl text-[#171717]">Story & Policy Pages</h2>
                        <div className="flex items-center gap-3">
                          <select
                            value={selectedCmsPage}
                            onChange={(e) => setSelectedCmsPage(e.target.value)}
                            className="px-3 py-2 bg-[#F5F2EC] border border-[#171717]/25 text-xs"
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
                            className="px-5 py-2 bg-[#171717] text-[#F5F2EC] text-xs uppercase tracking-[0.16em] cursor-pointer"
                          >
                            Save Page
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
                                  [selectedCmsPage]: {
                                    ...data.pages[selectedCmsPage],
                                    title: e.target.value,
                                  },
                                },
                              })
                            }
                            className="w-full px-3 py-2 bg-[#F5F2EC] border border-[#171717]/20 text-sm font-medium"
                          />
                          {data.pages[selectedCmsPage].sections.map((sec, idx) => (
                            <div key={idx} className="space-y-2 border border-[#171717]/10 p-3">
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
                                      [selectedCmsPage]: {
                                        ...data.pages[selectedCmsPage],
                                        sections: nextSections,
                                      },
                                    },
                                  });
                                }}
                                className="w-full px-2.5 py-1.5 bg-[#F5F2EC] border border-[#171717]/20 text-xs font-medium"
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
                                      [selectedCmsPage]: {
                                        ...data.pages[selectedCmsPage],
                                        sections: nextSections,
                                      },
                                    },
                                  });
                                }}
                                className="w-full px-2.5 py-1.5 bg-[#F5F2EC] border border-[#171717]/20 text-xs"
                              />
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* NEWSLETTER & INQUIRIES */}
                {tab === 'newsletter' && (
                  <div className="space-y-8">
                    <div className="border border-[#171717]/15 p-6 space-y-4">
                      <div className="flex items-center justify-between">
                        <h2 className="font-editorial text-2xl text-[#171717]">
                          Newsletter Subscribers ({data.newsletter.length})
                        </h2>
                        <button
                          type="button"
                          onClick={exportSubscribersCSV}
                          className="px-4 py-2 border border-[#171717]/25 text-xs uppercase tracking-[0.14em] cursor-pointer"
                        >
                          Download CSV
                        </button>
                      </div>
                      {data.newsletter.length === 0 ? (
                        <p className="text-xs text-[#34312E]/70">No subscribers yet.</p>
                      ) : (
                        <ul className="divide-y divide-[#171717]/10 text-xs">
                          {data.newsletter.map((sub) => (
                            <li key={sub.id} className="py-2.5 flex justify-between">
                              <span>{sub.email}</span>
                              <span className="tabular-nums text-[#34312E]/65">
                                {new Date(sub.subscribedAt).toLocaleDateString()}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    <div className="border border-[#171717]/15 p-6 space-y-4">
                      <h2 className="font-editorial text-2xl text-[#171717]">
                        Client Inquiries ({data.inquiries.length})
                      </h2>
                      {data.inquiries.length === 0 ? (
                        <p className="text-xs text-[#34312E]/70">No messages received yet.</p>
                      ) : (
                        <div className="space-y-3">
                          {data.inquiries.map((inq) => (
                            <div key={inq.id} className="border border-[#171717]/10 p-4 text-xs space-y-1.5">
                              <div className="flex justify-between">
                                <strong>
                                  {inq.subject} — {inq.name} ({inq.email})
                                </strong>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await authedFetch(`/api/admin/inquiries/${inq.id}`, {
                                      method: 'PUT',
                                      body: JSON.stringify({
                                        status: inq.status === 'new' ? 'reviewed' : 'new',
                                      }),
                                    });
                                    await fetchDashboard();
                                  }}
                                  className="underline cursor-pointer uppercase"
                                >
                                  {inq.status}
                                </button>
                              </div>
                              <p className="text-[#34312E]/85">{inq.message}</p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* SETTINGS */}
                {tab === 'settings' && (
                  <form onSubmit={handleSaveSettings} className="border border-[#171717]/15 p-6 space-y-5">
                    <h2 className="font-editorial text-3xl text-[#171717]">Store & Corporate Settings</h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                      <div>
                        <label className="block text-[11px] uppercase tracking-[0.14em] mb-1">
                          Official Company / Legal Title
                        </label>
                        <input
                          type="text"
                          value={data.settings.companyName || ''}
                          onChange={(e) =>
                            setData({ ...data, settings: { ...data.settings, companyName: e.target.value } })
                          }
                          className="w-full px-3 py-2 bg-[#F5F2EC] border border-[#171717]/20"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] uppercase tracking-[0.14em] mb-1">
                          Tax Office & Tax ID
                        </label>
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="text"
                            placeholder="Tax Office"
                            value={data.settings.taxOffice || ''}
                            onChange={(e) =>
                              setData({ ...data, settings: { ...data.settings, taxOffice: e.target.value } })
                            }
                            className="w-full px-3 py-2 bg-[#F5F2EC] border border-[#171717]/20"
                          />
                          <input
                            type="text"
                            placeholder="Tax Number"
                            value={data.settings.taxNumber || ''}
                            onChange={(e) =>
                              setData({ ...data, settings: { ...data.settings, taxNumber: e.target.value } })
                            }
                            className="w-full px-3 py-2 bg-[#F5F2EC] border border-[#171717]/20 tabular-nums"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-[11px] uppercase tracking-[0.14em] mb-1">Client Care Email</label>
                        <input
                          type="email"
                          value={data.settings.supportEmail}
                          onChange={(e) =>
                            setData({ ...data, settings: { ...data.settings, supportEmail: e.target.value } })
                          }
                          className="w-full px-3 py-2 bg-[#F5F2EC] border border-[#171717]/20"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] uppercase tracking-[0.14em] mb-1">Phone Numbers</label>
                        <input
                          type="text"
                          value={data.settings.phoneNumbers || ''}
                          onChange={(e) =>
                            setData({ ...data, settings: { ...data.settings, phoneNumbers: e.target.value } })
                          }
                          className="w-full px-3 py-2 bg-[#F5F2EC] border border-[#171717]/20"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] uppercase tracking-[0.14em] mb-1">Operating Hours</label>
                        <input
                          type="text"
                          value={data.settings.supportHours}
                          onChange={(e) =>
                            setData({ ...data, settings: { ...data.settings, supportHours: e.target.value } })
                          }
                          className="w-full px-3 py-2 bg-[#F5F2EC] border border-[#171717]/20"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] uppercase tracking-[0.14em] mb-1">Press Email</label>
                        <input
                          type="email"
                          value={data.settings.pressEmail}
                          onChange={(e) =>
                            setData({ ...data, settings: { ...data.settings, pressEmail: e.target.value } })
                          }
                          className="w-full px-3 py-2 bg-[#F5F2EC] border border-[#171717]/20"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] uppercase tracking-[0.14em] mb-1">
                          US Standard Shipping ($ USD)
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={data.settings.standardShippingRate}
                          onChange={(e) =>
                            setData({
                              ...data,
                              settings: { ...data.settings, standardShippingRate: Number(e.target.value) },
                            })
                          }
                          className="w-full px-3 py-2 bg-[#F5F2EC] border border-[#171717]/20 tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] uppercase tracking-[0.14em] mb-1">
                          US Express Shipping ($ USD)
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={data.settings.expressShippingRate}
                          onChange={(e) =>
                            setData({
                              ...data,
                              settings: { ...data.settings, expressShippingRate: Number(e.target.value) },
                            })
                          }
                          className="w-full px-3 py-2 bg-[#F5F2EC] border border-[#171717]/20 tabular-nums"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[11px] uppercase tracking-[0.14em] mb-1">Registered Address</label>
                      <input
                        type="text"
                        value={data.settings.studioAddress}
                        onChange={(e) =>
                          setData({ ...data, settings: { ...data.settings, studioAddress: e.target.value } })
                        }
                        className="w-full px-3 py-2 bg-[#F5F2EC] border border-[#171717]/20 text-sm"
                      />
                    </div>
                    <button
                      type="submit"
                      className="px-7 py-3 bg-[#171717] text-[#F5F2EC] text-xs uppercase tracking-[0.2em] cursor-pointer"
                    >
                      Save Store Settings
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
