import { useMemo, useState } from 'react';
import { Globe, Lock, Plus, RefreshCw, Search, ShieldAlert } from 'lucide-react';
import type {
  CountryRule,
  ExchangeRatesState,
  OrderValueShippingTier,
  Product,
  RoundingRule,
  ShippingMethodConfig,
} from '../../types';
import { LANGUAGE_LABELS } from '../../locales/translations';

interface AdminCountriesTabProps {
  countries: CountryRule[];
  fx: ExchangeRatesState;
  products: Product[];
  lang: string;
  authedFetch: (url: string, options?: RequestInit) => Promise<Response>;
  onRefreshDashboard: () => Promise<void>;
  onRefreshStore: () => Promise<void>;
  showToast: (msg: string) => void;
}

const DEFAULT_SHIPPING_METHODS: ShippingMethodConfig[] = [
  {
    id: 'm_std',
    code: 'standard',
    label: 'Standard International',
    carrier: 'DHL Express / Local Courier',
    estimatedDays: '5–9 business days',
    rateUsd: 24,
    active: true,
  },
  {
    id: 'm_exp',
    code: 'express',
    label: 'Express Priority Air',
    carrier: 'DHL Express Worldwide',
    estimatedDays: '2–4 business days',
    rateUsd: 45,
    active: true,
  },
];

export function AdminCountriesTab({
  countries,
  fx,
  products,
  lang,
  authedFetch,
  onRefreshDashboard,
  onRefreshStore,
  showToast,
}: AdminCountriesTabProps) {
  const isTr = lang === 'tr';
  const [search, setSearch] = useState('');
  const [selectedCode, setSelectedCode] = useState<string>(countries[0]?.code || 'US');
  const [draft, setDraft] = useState<CountryRule | null>(
    () => countries.find((c) => c.code === (countries[0]?.code || 'US')) || countries[0] || null
  );
  const [globalMarginInput, setGlobalMarginInput] = useState<number>(fx?.globalMarginPercent ?? 0);
  const [saving, setSaving] = useState(false);
  const [refreshingFx, setRefreshingFx] = useState(false);

  // Add New Country Form
  const [showAddForm, setShowAddForm] = useState(false);
  const [newCountry, setNewCountry] = useState({
    code: '',
    name: '',
    defaultLang: 'en',
    supportedLangs: 'en',
    currency: 'USD',
    flatRateUsd: 25,
    taxRatePercent: 0,
    taxName: 'VAT',
  });

  // Region/Category key-value quick add
  const [newRegionKey, setNewRegionKey] = useState('');
  const [newRegionRate, setNewRegionRate] = useState('0');
  const [newCatKey, setNewCatKey] = useState('');
  const [newCatRate, setNewCatRate] = useState('0');

  const sortedCountries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...countries]
      .sort((a, b) => a.name.localeCompare(b.name, 'en'))
      .filter((c) => !q || c.name.toLowerCase().includes(q) || c.code.toLowerCase().includes(q) || c.currency.toLowerCase().includes(q));
  }, [countries, search]);

  const selectCountry = (c: CountryRule) => {
    setSelectedCode(c.code);
    setDraft(JSON.parse(JSON.stringify(c)) as CountryRule);
  };

  const handleRefreshFx = async () => {
    setRefreshingFx(true);
    try {
      const res = await authedFetch('/api/admin/fx/refresh', { method: 'POST' });
      if (res.ok) {
        await onRefreshDashboard();
        await onRefreshStore();
        showToast(isTr ? 'Canlı döviz kurları güncellendi.' : 'Live FX rates refreshed.');
      }
    } finally {
      setRefreshingFx(false);
    }
  };

  const handleSaveGlobalMargin = async () => {
    const res = await authedFetch('/api/admin/fx/config', {
      method: 'PUT',
      body: JSON.stringify({ globalMarginPercent: Number(globalMarginInput) }),
    });
    if (res.ok) {
      await onRefreshDashboard();
      await onRefreshStore();
      showToast(isTr ? 'Global kur marjı güncellendi.' : 'Global FX margin updated.');
    }
  };

  const handleSaveCountry = async () => {
    if (!draft) return;
    setSaving(true);
    try {
      const res = await authedFetch(`/api/admin/countries/${draft.code}`, {
        method: 'PUT',
        body: JSON.stringify({ country: draft }),
      });
      if (res.ok) {
        await onRefreshDashboard();
        await onRefreshStore();
        showToast(isTr ? `${draft.name} ayarları kaydedildi.` : `${draft.name} updated.`);
      } else {
        const err = (await res.json()) as { error?: string };
        showToast(err.error || (isTr ? 'Kayıt başarısız.' : 'Save failed.'));
      }
    } finally {
      setSaving(false);
    }
  };

  const handleCreateCountry = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = newCountry.code.trim().toUpperCase();
    const langs = newCountry.supportedLangs
      .split(',')
      .map((l) => l.trim().toLowerCase())
      .filter(Boolean);
    const payload: CountryRule = {
      code,
      name: newCountry.name.trim(),
      salesEnabled: code !== 'IL',
      restrictedPolicy: code === 'IL',
      defaultLang: newCountry.defaultLang.trim().toLowerCase() || 'en',
      supportedLangs: langs.length ? langs : [newCountry.defaultLang.trim().toLowerCase() || 'en'],
      currency: newCountry.currency.trim().toUpperCase() || 'USD',
      roundingRule: 'two_decimals',
      useManualRate: false,
      marginPercent: 0,
      shipping: {
        enabled: true,
        flatRateUsd: Number(newCountry.flatRateUsd) || 25,
        freeShippingEnabled: true,
        freeShippingThresholdUsd: 350,
        minOrderUsd: 0,
        weightRatePerKgUsd: 0,
        orderValueTiers: [],
        methods: DEFAULT_SHIPPING_METHODS,
        excludedProductIds: [],
        excludedRegions: [],
      },
      tax: {
        enabled: Number(newCountry.taxRatePercent) > 0,
        taxName: newCountry.taxName || 'VAT',
        ratePercent: Number(newCountry.taxRatePercent) || 0,
        includedInPrice: false,
        taxShipping: false,
        categoryRates: {},
        regionRates: {},
        dutyRatePercent: 0,
        collectDutiesAtCheckout: false,
        exemptThresholdUsd: 0,
        regulationNote: '',
      },
    };
    const res = await authedFetch('/api/admin/countries', {
      method: 'POST',
      body: JSON.stringify({ country: payload }),
    });
    if (res.ok) {
      setShowAddForm(false);
      setNewCountry({ code: '', name: '', defaultLang: 'en', supportedLangs: 'en', currency: 'USD', flatRateUsd: 25, taxRatePercent: 0, taxName: 'VAT' });
      await onRefreshDashboard();
      await onRefreshStore();
      setSelectedCode(code);
      setDraft(payload);
      showToast(isTr ? 'Yeni ülke eklendi.' : 'New country added.');
    } else {
      const err = (await res.json()) as { error?: string };
      showToast(err.error || 'Error');
    }
  };

  const liveRateForSelected = draft ? fx?.rates?.[draft.currency] ?? 1 : 1;

  return (
    <div className="space-y-6">
      {/* Live FX Status & Controls */}
      <div className="border border-[var(--g-border)] bg-[var(--g-surface)] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-[10px] uppercase tracking-[0.2em] text-[var(--g-muted)]">
              {isTr ? 'Canlı Döviz Kuru Motoru (Temel Para Birimi: USD)' : 'Live FX Conversion Engine (Settlement Base: USD)'}
            </p>
            <div className="flex flex-wrap items-center gap-3 mt-1.5 text-xs">
              <span className="px-2.5 py-1 border border-[var(--g-border)] uppercase tracking-[0.12em]">
                {fx?.status === 'live' ? (isTr ? 'Canlı Bağlantı' : 'Live Synced') : (isTr ? 'Önbellek Yedeği' : 'Cached Fallback')}
              </span>
              <span className="text-[var(--g-text-sec)]">{fx?.source}</span>
              <span className="text-[var(--g-muted)] tabular-nums">
                {fx?.lastUpdatedAt ? new Date(fx.lastUpdatedAt).toLocaleString(isTr ? 'tr-TR' : 'en-US') : '—'}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <div className="flex items-center gap-1.5 border border-[var(--g-border)] bg-[var(--g-canvas)] px-2.5 py-1.5">
              <span className="text-[10px] uppercase tracking-[0.14em] text-[var(--g-muted)]">
                {isTr ? 'Global Marj %' : 'Global Margin %'}
              </span>
              <input
                type="number"
                step="0.5"
                min={-20}
                max={50}
                value={globalMarginInput}
                onChange={(e) => setGlobalMarginInput(Number(e.target.value))}
                className="w-16 bg-transparent text-xs tabular-nums focus:outline-none text-right"
              />
              <button
                type="button"
                onClick={handleSaveGlobalMargin}
                className="px-2 py-1 bg-[var(--g-accent)] text-[var(--g-accent-text)] text-[10px] uppercase tracking-[0.12em] cursor-pointer"
              >
                {isTr ? 'Uygula' : 'Apply'}
              </button>
            </div>

            <button
              type="button"
              onClick={handleRefreshFx}
              disabled={refreshingFx}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[var(--g-accent)] text-[var(--g-accent-text)] text-xs uppercase tracking-[0.14em] cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshingFx ? 'animate-spin' : ''}`} />
              <span>{isTr ? 'Kurları Şimdi Güncelle' : 'Refresh Live FX Rates'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowAddForm((v) => !v)}
              className="inline-flex items-center gap-1.5 px-4 py-2 border border-[var(--g-border)] hover:bg-[var(--g-accent)] hover:text-[var(--g-accent-text)] transition-colors text-xs uppercase tracking-[0.14em] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isTr ? 'Yeni Ülke Ekle' : 'Add Country'}</span>
            </button>
          </div>
        </div>

        {showAddForm && (
          <form onSubmit={handleCreateCountry} className="pt-4 border-t border-[var(--g-border)] grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <input
              required
              maxLength={3}
              value={newCountry.code}
              onChange={(e) => setNewCountry({ ...newCountry, code: e.target.value.toUpperCase() })}
              placeholder={isTr ? 'ISO Kodu (örn. CH)' : 'ISO Code (e.g. CH)'}
              className="px-3 py-2 bg-[var(--g-canvas)] border border-[var(--g-border)] uppercase"
            />
            <input
              required
              value={newCountry.name}
              onChange={(e) => setNewCountry({ ...newCountry, name: e.target.value })}
              placeholder={isTr ? 'Ülke Adı (örn. Switzerland)' : 'Country Name'}
              className="px-3 py-2 bg-[var(--g-canvas)] border border-[var(--g-border)]"
            />
            <input
              required
              value={newCountry.currency}
              onChange={(e) => setNewCountry({ ...newCountry, currency: e.target.value.toUpperCase() })}
              placeholder={isTr ? 'Para Birimi (CHF)' : 'Currency (CHF)'}
              className="px-3 py-2 bg-[var(--g-canvas)] border border-[var(--g-border)] uppercase"
            />
            <input
              required
              value={newCountry.defaultLang}
              onChange={(e) => setNewCountry({ ...newCountry, defaultLang: e.target.value.toLowerCase() })}
              placeholder={isTr ? 'Varsayılan Dil (de)' : 'Default Lang (de)'}
              className="px-3 py-2 bg-[var(--g-canvas)] border border-[var(--g-border)]"
            />
            <input
              value={newCountry.supportedLangs}
              onChange={(e) => setNewCountry({ ...newCountry, supportedLangs: e.target.value })}
              placeholder={isTr ? 'Desteklenen Diller (de,fr,it)' : 'Supported Langs (de,fr)'}
              className="px-3 py-2 bg-[var(--g-canvas)] border border-[var(--g-border)]"
            />
            <input
              type="number"
              min={0}
              value={newCountry.flatRateUsd}
              onChange={(e) => setNewCountry({ ...newCountry, flatRateUsd: Number(e.target.value) })}
              placeholder={isTr ? 'Kargo USD' : 'Shipping USD'}
              className="px-3 py-2 bg-[var(--g-canvas)] border border-[var(--g-border)]"
            />
            <input
              type="number"
              min={0}
              step="0.1"
              value={newCountry.taxRatePercent}
              onChange={(e) => setNewCountry({ ...newCountry, taxRatePercent: Number(e.target.value) })}
              placeholder={isTr ? 'Vergi %' : 'Tax %'}
              className="px-3 py-2 bg-[var(--g-canvas)] border border-[var(--g-border)]"
            />
            <button
              type="submit"
              className="px-4 py-2 bg-[var(--g-accent)] text-[var(--g-accent-text)] uppercase tracking-[0.14em] cursor-pointer"
            >
              {isTr ? 'Ülkeyi Kaydet' : 'Create Country'}
            </button>
          </form>
        )}
      </div>

      {/* Master-Detail Split: 42 Countries */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Country List */}
        <div className="lg:col-span-4 border border-[var(--g-border)] bg-[var(--g-canvas)] flex flex-col max-h-[760px]">
          <div className="p-3 border-b border-[var(--g-border)] flex items-center gap-2 bg-[var(--g-surface)]">
            <Search className="w-4 h-4 text-[var(--g-muted)]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={isTr ? `Ülke ara (${countries.length})...` : `Search countries (${countries.length})...`}
              className="w-full bg-transparent text-xs focus:outline-none"
            />
          </div>
          <div className="overflow-y-auto divide-y divide-[var(--g-border)]">
            {sortedCountries.map((c) => {
              const active = c.code === selectedCode;
              const isIsrael = c.code === 'IL';
              return (
                <button
                  key={c.code}
                  type="button"
                  onClick={() => selectCountry(c)}
                  className={`w-full px-4 py-3 text-left flex items-center justify-between text-xs transition-colors cursor-pointer ${
                    active ? 'bg-[var(--g-accent)] text-[var(--g-accent-text)]' : 'hover:bg-[var(--g-surface)]'
                  }`}
                >
                  <div>
                    <p className="font-medium">
                      {c.name} <span className="opacity-65">({c.code})</span>
                    </p>
                    <p className="text-[10px] opacity-75">
                      {c.currency} · {c.supportedLangs.map((l) => l.toUpperCase()).join('/')}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {isIsrael ? (
                      <Lock className="w-3.5 h-3.5 opacity-80" />
                    ) : (
                      <span
                        className={`text-[9px] uppercase tracking-[0.14em] px-1.5 py-0.5 border ${
                          active ? 'border-current' : 'border-[var(--g-border)]'
                        }`}
                      >
                        {c.salesEnabled ? (isTr ? 'Açık' : 'On') : (isTr ? 'Kapalı' : 'Off')}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Country Config */}
        {draft && (
          <div className="lg:col-span-8 border border-[var(--g-border)] bg-[var(--g-canvas)] p-6 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[var(--g-border)]">
              <div className="flex items-center gap-3">
                <Globe className="w-5 h-5" />
                <div>
                  <h3 className="font-editorial text-2xl">
                    {draft.name} ({draft.code})
                  </h3>
                  <p className="text-xs text-[var(--g-muted)]">
                    1 USD = {liveRateForSelected.toFixed(4)} {draft.currency}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleSaveCountry}
                disabled={saving}
                className="px-6 py-2.5 bg-[var(--g-accent)] text-[var(--g-accent-text)] text-xs uppercase tracking-[0.18em] cursor-pointer disabled:opacity-50"
              >
                {saving ? '...' : isTr ? 'Ülke Kurallarını Kaydet' : 'Save Country Rules'}
              </button>
            </div>

            {draft.code === 'IL' && (
              <div className="border border-[var(--g-border)] bg-[var(--g-surface)] p-4 flex items-start gap-3 text-xs">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <p className="font-medium uppercase tracking-[0.14em] mb-1">
                    {isTr ? 'Etik Politika Kilidi Aktif (İsrail Satışa Kapalı)' : 'Ethical Policy Lock Active (Israel Restricted)'}
                  </p>
                  <p className="text-[var(--g-text-sec)] leading-relaxed">
                    {isTr
                      ? 'GUTTIANS etik ve ticari politikası gereği İsrail (IL) satış ve teslimata kapalı tutulmaktadır; sunucu ödeme katmanı tüm IL siparişlerini kesin olarak engeller.'
                      : 'Per GUTTIANS ethical and commercial policy, Israel (IL) sales remain locked and disabled at server checkout.'}
                  </p>
                </div>
              </div>
            )}

            {/* 1. Core Localization & Currency */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              <label className="flex items-center gap-2 border border-[var(--g-border)] p-3 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={draft.code === 'IL'}
                  checked={draft.salesEnabled}
                  onChange={(e) => setDraft({ ...draft, salesEnabled: e.target.checked })}
                />
                <span>{isTr ? 'Satışa Açık' : 'Sales Enabled'}</span>
              </label>

              <div>
                <label className="block text-[10px] uppercase tracking-[0.14em] text-[var(--g-muted)] mb-1">
                  {isTr ? 'Varsayılan Dil' : 'Default Language'}
                </label>
                <select
                  value={draft.defaultLang}
                  onChange={(e) => setDraft({ ...draft, defaultLang: e.target.value })}
                  className="w-full px-3 py-2 bg-[var(--g-surface)] border border-[var(--g-border)]"
                >
                  {Object.entries(LANGUAGE_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v.native} ({k})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[10px] uppercase tracking-[0.14em] text-[var(--g-muted)] mb-1">
                  {isTr ? 'Desteklenen Diller (virgülle)' : 'Supported Langs (comma)'}
                </label>
                <input
                  type="text"
                  value={draft.supportedLangs.join(',')}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      supportedLangs: e.target.value
                        .split(',')
                        .map((x) => x.trim().toLowerCase())
                        .filter(Boolean),
                    })
                  }
                  className="w-full px-3 py-2 bg-[var(--g-surface)] border border-[var(--g-border)]"
                />
              </div>

              <div>
                <label className="block text-[10px] uppercase tracking-[0.14em] text-[var(--g-muted)] mb-1">
                  {isTr ? 'Gösterim Para Birimi' : 'Display Currency'}
                </label>
                <input
                  type="text"
                  maxLength={4}
                  value={draft.currency}
                  onChange={(e) => setDraft({ ...draft, currency: e.target.value.toUpperCase() })}
                  className="w-full px-3 py-2 bg-[var(--g-surface)] border border-[var(--g-border)] uppercase"
                />
              </div>

              <div>
                <label className="block text-[10px] uppercase tracking-[0.14em] text-[var(--g-muted)] mb-1">
                  {isTr ? 'Fiyat Yuvarlama Kuralı' : 'Price Rounding Rule'}
                </label>
                <select
                  value={draft.roundingRule}
                  onChange={(e) => setDraft({ ...draft, roundingRule: e.target.value as RoundingRule })}
                  className="w-full px-3 py-2 bg-[var(--g-surface)] border border-[var(--g-border)]"
                >
                  <option value="two_decimals">{isTr ? '2 Ondalık (199.45)' : 'Two Decimals'}</option>
                  <option value="nearest_int">{isTr ? 'Tam Sayı (199)' : 'Nearest Integer'}</option>
                  <option value="point_99">{isTr ? '.99 Sonu (199.99)' : '.99 Ending'}</option>
                  <option value="nearest_5">{isTr ? 'En Yakın 5 (200)' : 'Nearest 5'}</option>
                </select>
              </div>

              <div>
                <label className="block text-[10px] uppercase tracking-[0.14em] text-[var(--g-muted)] mb-1">
                  {isTr ? 'Ülke Kur Marjı (%)' : 'Country FX Margin (%)'}
                </label>
                <input
                  type="number"
                  step="0.5"
                  value={draft.marginPercent}
                  onChange={(e) => setDraft({ ...draft, marginPercent: Number(e.target.value) })}
                  className="w-full px-3 py-2 bg-[var(--g-surface)] border border-[var(--g-border)] tabular-nums"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs border border-[var(--g-border)] p-3 bg-[var(--g-surface)]">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.useManualRate}
                  onChange={(e) => setDraft({ ...draft, useManualRate: e.target.checked })}
                />
                <span>{isTr ? 'Manuel Sabit Kur Kullan' : 'Use Manual Fixed Rate'}</span>
              </label>
              {draft.useManualRate && (
                <input
                  type="number"
                  step="0.0001"
                  min={0.0001}
                  value={draft.manualRate ?? liveRateForSelected}
                  onChange={(e) => setDraft({ ...draft, manualRate: Number(e.target.value) })}
                  className="w-32 px-2.5 py-1 bg-[var(--g-canvas)] border border-[var(--g-border)] tabular-nums"
                />
              )}
            </div>

            {/* 2. Shipping Engine */}
            <div className="border-t border-[var(--g-border)] pt-5 space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="font-editorial text-xl">
                  {isTr ? 'Kargo ve Lojistik Kuralları (USD)' : 'Shipping & Logistics Rules (USD)'}
                </h4>
                <label className="flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.shipping.enabled}
                    onChange={(e) =>
                      setDraft({ ...draft, shipping: { ...draft.shipping, enabled: e.target.checked } })
                    }
                  />
                  <span>{isTr ? 'Kargo Aktif' : 'Shipping Active'}</span>
                </label>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div>
                  <label className="block text-[10px] uppercase tracking-[0.12em] text-[var(--g-muted)] mb-1">
                    {isTr ? 'Sabit Ücret (USD)' : 'Flat Rate (USD)'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={draft.shipping.flatRateUsd}
                    onChange={(e) =>
                      setDraft({ ...draft, shipping: { ...draft.shipping, flatRateUsd: Number(e.target.value) } })
                    }
                    className="w-full px-2.5 py-2 bg-[var(--g-surface)] border border-[var(--g-border)] tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[10px] uppercase tracking-[0.12em] text-[var(--g-muted)] mb-1">
                    {isTr ? 'Ücretsiz Kargo Eşiği ($)' : 'Free Shipping Threshold ($)'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={draft.shipping.freeShippingThresholdUsd}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        shipping: { ...draft.shipping, freeShippingThresholdUsd: Number(e.target.value) },
                      })
                    }
                    className="w-full px-2.5 py-2 bg-[var(--g-surface)] border border-[var(--g-border)] tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[10px] uppercase tracking-[0.12em] text-[var(--g-muted)] mb-1">
                    {isTr ? 'Min. Sipariş (USD)' : 'Min Order (USD)'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={draft.shipping.minOrderUsd}
                    onChange={(e) =>
                      setDraft({ ...draft, shipping: { ...draft.shipping, minOrderUsd: Number(e.target.value) } })
                    }
                    className="w-full px-2.5 py-2 bg-[var(--g-surface)] border border-[var(--g-border)] tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[10px] uppercase tracking-[0.12em] text-[var(--g-muted)] mb-1">
                    {isTr ? 'Ağırlık Çarpanı ($/kg)' : 'Weight Rate ($/kg)'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.5"
                    value={draft.shipping.weightRatePerKgUsd}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        shipping: { ...draft.shipping, weightRatePerKgUsd: Number(e.target.value) },
                      })
                    }
                    className="w-full px-2.5 py-2 bg-[var(--g-surface)] border border-[var(--g-border)] tabular-nums"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.shipping.freeShippingEnabled}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      shipping: { ...draft.shipping, freeShippingEnabled: e.target.checked },
                    })
                  }
                />
                <span>{isTr ? 'Ücretsiz Kargo Eşiği Aktif' : 'Free Shipping Threshold Enabled'}</span>
              </label>

              {/* Shipping Methods */}
              <div className="space-y-2">
                <p className="text-[10px] uppercase tracking-[0.14em] text-[var(--g-muted)]">
                  {isTr ? 'Taşıyıcı & Teslimat Yöntemleri' : 'Carrier & Delivery Methods'}
                </p>
                {draft.shipping.methods.map((m, idx) => (
                  <div key={m.id} className="grid grid-cols-1 sm:grid-cols-5 gap-2 border border-[var(--g-border)] p-2.5 text-xs items-center">
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={m.active}
                        onChange={(e) => {
                          const next = [...draft.shipping.methods];
                          next[idx] = { ...m, active: e.target.checked };
                          setDraft({ ...draft, shipping: { ...draft.shipping, methods: next } });
                        }}
                      />
                      <span className="uppercase">{m.code}</span>
                    </label>
                    <input
                      type="text"
                      value={m.carrier}
                      onChange={(e) => {
                        const next = [...draft.shipping.methods];
                        next[idx] = { ...m, carrier: e.target.value };
                        setDraft({ ...draft, shipping: { ...draft.shipping, methods: next } });
                      }}
                      placeholder="Carrier"
                      className="px-2 py-1 bg-[var(--g-surface)] border border-[var(--g-border)]"
                    />
                    <input
                      type="text"
                      value={m.estimatedDays}
                      onChange={(e) => {
                        const next = [...draft.shipping.methods];
                        next[idx] = { ...m, estimatedDays: e.target.value };
                        setDraft({ ...draft, shipping: { ...draft.shipping, methods: next } });
                      }}
                      placeholder="3-5 days"
                      className="px-2 py-1 bg-[var(--g-surface)] border border-[var(--g-border)]"
                    />
                    <input
                      type="text"
                      value={m.label}
                      onChange={(e) => {
                        const next = [...draft.shipping.methods];
                        next[idx] = { ...m, label: e.target.value };
                        setDraft({ ...draft, shipping: { ...draft.shipping, methods: next } });
                      }}
                      placeholder="Label"
                      className="px-2 py-1 bg-[var(--g-surface)] border border-[var(--g-border)]"
                    />
                    <input
                      type="number"
                      min={0}
                      value={m.rateUsd}
                      onChange={(e) => {
                        const next = [...draft.shipping.methods];
                        next[idx] = { ...m, rateUsd: Number(e.target.value) };
                        setDraft({ ...draft, shipping: { ...draft.shipping, methods: next } });
                      }}
                      className="px-2 py-1 bg-[var(--g-surface)] border border-[var(--g-border)] tabular-nums"
                    />
                  </div>
                ))}
              </div>

              {/* Order Value Tiers */}
              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] uppercase tracking-[0.14em] text-[var(--g-muted)]">
                    {isTr ? 'Sepet Tutarına Göre Kademeli Kargo' : 'Order-Value Shipping Tiers'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const tier: OrderValueShippingTier = { minSubtotalUsd: 0, maxSubtotalUsd: 250, rateUsd: 20 };
                      setDraft({
                        ...draft,
                        shipping: {
                          ...draft.shipping,
                          orderValueTiers: [...draft.shipping.orderValueTiers, tier],
                        },
                      });
                    }}
                    className="underline cursor-pointer"
                  >
                    + {isTr ? 'Kademe Ekle' : 'Add Tier'}
                  </button>
                </div>
                {draft.shipping.orderValueTiers.map((t, idx) => (
                  <div key={idx} className="grid grid-cols-4 gap-2">
                    <input
                      type="number"
                      value={t.minSubtotalUsd}
                      onChange={(e) => {
                        const next = [...draft.shipping.orderValueTiers];
                        next[idx] = { ...t, minSubtotalUsd: Number(e.target.value) };
                        setDraft({ ...draft, shipping: { ...draft.shipping, orderValueTiers: next } });
                      }}
                      placeholder="Min USD"
                      className="px-2 py-1 border border-[var(--g-border)] bg-[var(--g-surface)]"
                    />
                    <input
                      type="number"
                      value={t.maxSubtotalUsd ?? ''}
                      onChange={(e) => {
                        const next = [...draft.shipping.orderValueTiers];
                        next[idx] = { ...t, maxSubtotalUsd: e.target.value === '' ? null : Number(e.target.value) };
                        setDraft({ ...draft, shipping: { ...draft.shipping, orderValueTiers: next } });
                      }}
                      placeholder="Max USD"
                      className="px-2 py-1 border border-[var(--g-border)] bg-[var(--g-surface)]"
                    />
                    <input
                      type="number"
                      value={t.rateUsd}
                      onChange={(e) => {
                        const next = [...draft.shipping.orderValueTiers];
                        next[idx] = { ...t, rateUsd: Number(e.target.value) };
                        setDraft({ ...draft, shipping: { ...draft.shipping, orderValueTiers: next } });
                      }}
                      placeholder="Rate USD"
                      className="px-2 py-1 border border-[var(--g-border)] bg-[var(--g-surface)]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const next = draft.shipping.orderValueTiers.filter((_, i) => i !== idx);
                        setDraft({ ...draft, shipping: { ...draft.shipping, orderValueTiers: next } });
                      }}
                      className="underline text-left cursor-pointer"
                    >
                      {isTr ? 'Kaldır' : 'Remove'}
                    </button>
                  </div>
                ))}
              </div>

              {/* Excluded Regions & Shipping Campaign */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block text-[10px] uppercase tracking-[0.12em] text-[var(--g-muted)] mb-1">
                    {isTr ? 'Kargo Dışı Bölgeler (virgülle)' : 'Excluded Regions (comma)'}
                  </label>
                  <input
                    type="text"
                    value={draft.shipping.excludedRegions.join(', ')}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        shipping: {
                          ...draft.shipping,
                          excludedRegions: e.target.value
                            .split(',')
                            .map((x) => x.trim())
                            .filter(Boolean),
                        },
                      })
                    }
                    placeholder="AK, HI, Islands..."
                    className="w-full px-2.5 py-2 bg-[var(--g-surface)] border border-[var(--g-border)]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] uppercase tracking-[0.12em] text-[var(--g-muted)] mb-1">
                    {isTr ? 'Kargo Hariç Ürünler' : 'Excluded Products'}
                  </label>
                  <select
                    multiple
                    value={draft.shipping.excludedProductIds}
                    onChange={(e) => {
                      const vals = Array.from(e.target.selectedOptions).map((o) => o.value);
                      setDraft({ ...draft, shipping: { ...draft.shipping, excludedProductIds: vals } });
                    }}
                    className="w-full h-16 px-2 py-1 bg-[var(--g-surface)] border border-[var(--g-border)] text-[11px]"
                  >
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="border border-[var(--g-border)] p-3 bg-[var(--g-surface)] space-y-2 text-xs">
                <label className="flex items-center gap-2 cursor-pointer font-medium">
                  <input
                    type="checkbox"
                    checked={Boolean(draft.shipping.campaign?.active)}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        shipping: {
                          ...draft.shipping,
                          campaign: {
                            title: draft.shipping.campaign?.title || 'Seasonal Shipping Offer',
                            discountPercent: draft.shipping.campaign?.discountPercent ?? 0,
                            freeShipping: draft.shipping.campaign?.freeShipping ?? false,
                            startsAt: draft.shipping.campaign?.startsAt,
                            endsAt: draft.shipping.campaign?.endsAt,
                            active: e.target.checked,
                          },
                        },
                      })
                    }
                  />
                  <span>{isTr ? 'Ülkeye Özel Tarihli Kargo Kampanyası' : 'Country Scheduled Shipping Campaign'}</span>
                </label>
                {draft.shipping.campaign?.active && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <input
                      type="text"
                      value={draft.shipping.campaign.title}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          shipping: {
                            ...draft.shipping,
                            campaign: { ...draft.shipping.campaign!, title: e.target.value },
                          },
                        })
                      }
                      placeholder={isTr ? 'Kampanya Başlığı' : 'Campaign Title'}
                      className="px-2 py-1.5 bg-[var(--g-canvas)] border border-[var(--g-border)]"
                    />
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={draft.shipping.campaign.discountPercent}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          shipping: {
                            ...draft.shipping,
                            campaign: { ...draft.shipping.campaign!, discountPercent: Number(e.target.value) },
                          },
                        })
                      }
                      placeholder={isTr ? 'İndirim %' : 'Discount %'}
                      className="px-2 py-1.5 bg-[var(--g-canvas)] border border-[var(--g-border)]"
                    />
                    <input
                      type="date"
                      value={draft.shipping.campaign.startsAt?.slice(0, 10) || ''}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          shipping: {
                            ...draft.shipping,
                            campaign: { ...draft.shipping.campaign!, startsAt: e.target.value },
                          },
                        })
                      }
                      className="px-2 py-1.5 bg-[var(--g-canvas)] border border-[var(--g-border)]"
                    />
                    <input
                      type="date"
                      value={draft.shipping.campaign.endsAt?.slice(0, 10) || ''}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          shipping: {
                            ...draft.shipping,
                            campaign: { ...draft.shipping.campaign!, endsAt: e.target.value },
                          },
                        })
                      }
                      className="px-2 py-1.5 bg-[var(--g-canvas)] border border-[var(--g-border)]"
                    />
                    <label className="col-span-2 flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={draft.shipping.campaign.freeShipping}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            shipping: {
                              ...draft.shipping,
                              campaign: { ...draft.shipping.campaign!, freeShipping: e.target.checked },
                            },
                          })
                        }
                      />
                      <span>{isTr ? 'Kampanya Süresince Ücretsiz Kargo' : 'Free Shipping During Campaign'}</span>
                    </label>
                  </div>
                )}
              </div>
            </div>

            {/* 3. Tax & Customs Duties */}
            <div className="border-t border-[var(--g-border)] pt-5 space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="font-editorial text-xl">
                  {isTr ? 'Vergi, KDV & Gümrük Kuralları' : 'Tax, VAT & Customs Duties'}
                </h4>
                <label className="flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.tax.enabled}
                    onChange={(e) => setDraft({ ...draft, tax: { ...draft.tax, enabled: e.target.checked } })}
                  />
                  <span>{isTr ? 'Vergi Aktif' : 'Tax Enabled'}</span>
                </label>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div>
                  <label className="block text-[10px] uppercase tracking-[0.12em] text-[var(--g-muted)] mb-1">
                    {isTr ? 'Vergi Adı' : 'Tax Name'}
                  </label>
                  <input
                    type="text"
                    value={draft.tax.taxName}
                    onChange={(e) => setDraft({ ...draft, tax: { ...draft.tax, taxName: e.target.value } })}
                    className="w-full px-2.5 py-2 bg-[var(--g-surface)] border border-[var(--g-border)]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] uppercase tracking-[0.12em] text-[var(--g-muted)] mb-1">
                    {isTr ? 'Oran (%)' : 'Rate (%)'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.1"
                    value={draft.tax.ratePercent}
                    onChange={(e) => setDraft({ ...draft, tax: { ...draft.tax, ratePercent: Number(e.target.value) } })}
                    className="w-full px-2.5 py-2 bg-[var(--g-surface)] border border-[var(--g-border)] tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[10px] uppercase tracking-[0.12em] text-[var(--g-muted)] mb-1">
                    {isTr ? 'Gümrük Vergisi (%)' : 'Customs Duty (%)'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.1"
                    value={draft.tax.dutyRatePercent}
                    onChange={(e) =>
                      setDraft({ ...draft, tax: { ...draft.tax, dutyRatePercent: Number(e.target.value) } })
                    }
                    className="w-full px-2.5 py-2 bg-[var(--g-surface)] border border-[var(--g-border)] tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[10px] uppercase tracking-[0.12em] text-[var(--g-muted)] mb-1">
                    {isTr ? 'Muafiyet Eşiği ($)' : 'Duty/Tax Exempt ($)'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={draft.tax.exemptThresholdUsd}
                    onChange={(e) =>
                      setDraft({ ...draft, tax: { ...draft.tax, exemptThresholdUsd: Number(e.target.value) } })
                    }
                    className="w-full px-2.5 py-2 bg-[var(--g-surface)] border border-[var(--g-border)] tabular-nums"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-5 text-xs">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.tax.includedInPrice}
                    onChange={(e) => setDraft({ ...draft, tax: { ...draft.tax, includedInPrice: e.target.checked } })}
                  />
                  <span>{isTr ? 'Vergi Fiyata Dahil' : 'Tax Included in Price'}</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.tax.taxShipping}
                    onChange={(e) => setDraft({ ...draft, tax: { ...draft.tax, taxShipping: e.target.checked } })}
                  />
                  <span>{isTr ? 'Kargoya Vergi Uygula' : 'Apply Tax to Shipping'}</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.tax.collectDutiesAtCheckout}
                    onChange={(e) =>
                      setDraft({ ...draft, tax: { ...draft.tax, collectDutiesAtCheckout: e.target.checked } })
                    }
                  />
                  <span>{isTr ? 'Gümrük Vergisini Ödemede Tahsil Et (DDP)' : 'Collect Duties at Checkout (DDP)'}</span>
                </label>
              </div>

              {/* Region & Category Tax Overrides */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="border border-[var(--g-border)] p-3 space-y-2">
                  <p className="text-[10px] uppercase tracking-[0.12em] text-[var(--g-muted)]">
                    {isTr ? 'Eyalet / Bölge Vergi Oranları' : 'State / Region Tax Overrides'}
                  </p>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={newRegionKey}
                      onChange={(e) => setNewRegionKey(e.target.value.toUpperCase())}
                      placeholder="NY / CA / ON"
                      className="w-24 px-2 py-1 bg-[var(--g-surface)] border border-[var(--g-border)]"
                    />
                    <input
                      type="number"
                      step="0.1"
                      value={newRegionRate}
                      onChange={(e) => setNewRegionRate(e.target.value)}
                      placeholder="%"
                      className="w-16 px-2 py-1 bg-[var(--g-surface)] border border-[var(--g-border)]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newRegionKey.trim()) return;
                        setDraft({
                          ...draft,
                          tax: {
                            ...draft.tax,
                            regionRates: { ...draft.tax.regionRates, [newRegionKey.trim()]: Number(newRegionRate) || 0 },
                          },
                        });
                        setNewRegionKey('');
                      }}
                      className="px-2.5 py-1 bg-[var(--g-accent)] text-[var(--g-accent-text)] cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {Object.entries(draft.tax.regionRates || {}).map(([rk, rv]) => (
                      <span key={rk} className="inline-flex items-center gap-1 px-2 py-0.5 border border-[var(--g-border)] text-[11px]">
                        {rk}: {rv}%
                        <button
                          type="button"
                          onClick={() => {
                            const next = { ...draft.tax.regionRates };
                            delete next[rk];
                            setDraft({ ...draft, tax: { ...draft.tax, regionRates: next } });
                          }}
                          className="cursor-pointer ml-1"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                </div>

                <div className="border border-[var(--g-border)] p-3 space-y-2">
                  <p className="text-[10px] uppercase tracking-[0.12em] text-[var(--g-muted)]">
                    {isTr ? 'Kategori Bazlı Vergi Oranları' : 'Category Tax Overrides'}
                  </p>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={newCatKey}
                      onChange={(e) => setNewCatKey(e.target.value)}
                      placeholder="Dresses"
                      className="flex-1 px-2 py-1 bg-[var(--g-surface)] border border-[var(--g-border)]"
                    />
                    <input
                      type="number"
                      step="0.1"
                      value={newCatRate}
                      onChange={(e) => setNewCatRate(e.target.value)}
                      placeholder="%"
                      className="w-16 px-2 py-1 bg-[var(--g-surface)] border border-[var(--g-border)]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newCatKey.trim()) return;
                        setDraft({
                          ...draft,
                          tax: {
                            ...draft.tax,
                            categoryRates: { ...draft.tax.categoryRates, [newCatKey.trim()]: Number(newCatRate) || 0 },
                          },
                        });
                        setNewCatKey('');
                      }}
                      className="px-2.5 py-1 bg-[var(--g-accent)] text-[var(--g-accent-text)] cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {Object.entries(draft.tax.categoryRates || {}).map(([ck, cv]) => (
                      <span key={ck} className="inline-flex items-center gap-1 px-2 py-0.5 border border-[var(--g-border)] text-[11px]">
                        {ck}: {cv}%
                        <button
                          type="button"
                          onClick={() => {
                            const next = { ...draft.tax.categoryRates };
                            delete next[ck];
                            setDraft({ ...draft, tax: { ...draft.tax, categoryRates: next } });
                          }}
                          className="cursor-pointer ml-1"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="text-xs">
                <label className="block text-[10px] uppercase tracking-[0.12em] text-[var(--g-muted)] mb-1">
                  {isTr ? 'Mevzuat / Vergi Notu' : 'Regulation / Tax Note'}
                </label>
                <input
                  type="text"
                  value={draft.tax.regulationNote}
                  onChange={(e) => setDraft({ ...draft, tax: { ...draft.tax, regulationNote: e.target.value } })}
                  className="w-full px-3 py-2 bg-[var(--g-surface)] border border-[var(--g-border)]"
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
