import { useEffect, useMemo, useState } from 'react';
import { AlertCircle, Lock, ShieldAlert, ShieldCheck } from 'lucide-react';
import { ISRAEL_POLICY_STATEMENT, useStore } from '../context/StoreContext';
import { EditorialImage } from '../components/EditorialImage';
import type { CheckoutQuoteResponse, DiscountCode } from '../types';
import { getUiText } from '../i18n';

const US_STATES = [
  'AL', 'AK', 'AZ', 'AR', 'CA', 'CO', 'CT', 'DE', 'DC', 'FL',
  'GA', 'HI', 'ID', 'IL', 'IN', 'IA', 'KS', 'KY', 'LA', 'ME',
  'MD', 'MA', 'MI', 'MN', 'MS', 'MO', 'MT', 'NE', 'NV', 'NH',
  'NJ', 'NM', 'NY', 'NC', 'ND', 'OH', 'OK', 'OR', 'PA', 'RI',
  'SC', 'SD', 'TN', 'TX', 'UT', 'VT', 'VA', 'WA', 'WV', 'WI', 'WY',
];

export function CheckoutPage() {
  const {
    cart,
    cartSubtotal,
    navigate,
    searchParams,
    lang,
    countryCode,
    countries,
    setIsraelModalOpen,
    formatPrice,
    formatUSD,
    activeCurrency,
  } = useStore();
  const t = getUiText(lang).checkout;

  const [paytrConfigured, setPaytrConfigured] = useState<boolean | null>(null);
  const [shippingCountry, setShippingCountry] = useState<string>(
    countryCode === 'IL' ? 'US' : countryCode || 'US'
  );
  const [billingDifferent, setBillingDifferent] = useState(false);
  const [billingCountry, setBillingCountry] = useState<string>(
    countryCode === 'IL' ? 'US' : countryCode || 'US'
  );
  const [shippingMethod, setShippingMethod] = useState<'standard' | 'express'>('standard');
  const [discountInput, setDiscountInput] = useState('');
  const [appliedDiscount, setAppliedDiscount] = useState<DiscountCode | null>(null);
  const [discountError, setDiscountError] = useState('');
  const [acceptedPolicies, setAcceptedPolicies] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [paytrIframeUrl, setPaytrIframeUrl] = useState<string | null>(null);
  const [createdOrderNumber, setCreatedOrderNumber] = useState<string | null>(null);
  const [quote, setQuote] = useState<CheckoutQuoteResponse | null>(null);
  const [errorMsg, setErrorMsg] = useState(
    searchParams.get('cancelled') === '1' ? t.cancelledMsg : ''
  );

  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    street: '',
    apartment: '',
    city: '',
    state: 'NY',
    zip: '',
  });

  useEffect(() => {
    fetch('/api/checkout/config')
      .then((r) => r.json())
      .then((d: { configured?: boolean }) => setPaytrConfigured(Boolean(d.configured)))
      .catch(() => setPaytrConfigured(false));
  }, []);

  // Sync default checkout shipping country when global storefront country changes
  useEffect(() => {
    if (countryCode && countryCode !== 'IL') {
      setShippingCountry(countryCode);
      if (!billingDifferent) setBillingCountry(countryCode);
      if (countryCode !== 'US' && US_STATES.includes(form.state)) {
        setForm((f) => ({ ...f, state: '' }));
      } else if (countryCode === 'US' && !US_STATES.includes(form.state)) {
        setForm((f) => ({ ...f, state: 'NY' }));
      }
    }
  }, [countryCode, billingDifferent]);

  const sortedCountries = useMemo(
    () => [...countries].sort((a, b) => a.name.localeCompare(b.name)),
    [countries]
  );

  const isIsraelBlocked =
    shippingCountry.toUpperCase() === 'IL' ||
    (billingDifferent && billingCountry.toUpperCase() === 'IL');

  // Fetch authoritative server checkout quote (FX, shipping, VAT/GST, duties, regional blocks)
  useEffect(() => {
    if (cart.length === 0) return;
    const timer = window.setTimeout(() => {
      fetch('/api/checkout/quote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          countryCode,
          shippingCountryCode: shippingCountry,
          billingCountryCode: billingDifferent ? billingCountry : shippingCountry,
          regionState: form.state,
          postalCode: form.zip,
          shippingMethod,
          discountCode: appliedDiscount?.code,
          items: cart.map((i) => ({ productId: i.productId, quantity: i.quantity })),
        }),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((q: CheckoutQuoteResponse | null) => {
          if (q) setQuote(q);
        })
        .catch(() => {});
    }, 180);

    return () => window.clearTimeout(timer);
  }, [
    cart,
    countryCode,
    shippingCountry,
    billingDifferent,
    billingCountry,
    form.state,
    form.zip,
    shippingMethod,
    appliedDiscount,
  ]);

  const handleEmailBlur = () => {
    if (!form.email.includes('@') || cart.length === 0) return;
    fetch('/api/checkout/abandoned-cart', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: form.email.trim(),
        countryCode: shippingCountry,
        lang,
        displayCurrency: quote?.displayCurrency || activeCurrency,
        subtotalUsd: cartSubtotal,
        items: cart,
      }),
    }).catch(() => {});
  };

  const handleApplyDiscount = async () => {
    setDiscountError('');
    if (!discountInput.trim()) return;
    try {
      const res = await fetch('/api/discounts/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: discountInput.trim() }),
      });
      const data = (await res.json()) as { discount?: DiscountCode; error?: string };
      if (!res.ok || !data.discount) {
        setAppliedDiscount(null);
        setDiscountError(data.error || t.invalidDiscount);
      } else {
        setAppliedDiscount(data.discount);
      }
    } catch {
      setDiscountError(t.validateError);
    }
  };

  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (isIsraelBlocked || (quote && !quote.allowed && quote.restrictedPolicy)) {
      setIsraelModalOpen(true);
      setErrorMsg(quote?.restrictionMessage || ISRAEL_POLICY_STATEMENT);
      return;
    }

    if (quote && !quote.allowed && quote.warnings.length > 0) {
      setErrorMsg(quote.warnings[0]);
      return;
    }

    if (!acceptedPolicies) {
      setErrorMsg(t.agreeError);
      return;
    }

    if (shippingCountry === 'US' && !/^\d{5}(-\d{4})?$/.test(form.zip.trim())) {
      setErrorMsg(
        lang === 'tr'
          ? 'Lütfen geçerli bir 5 veya 9 haneli ABD posta kodu (ZIP) girin.'
          : 'Please enter a valid 5-digit or 9-digit United States ZIP code.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/checkout/create-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lang,
          countryCode: shippingCountry,
          customer: {
            ...form,
            countryCode: shippingCountry,
            billingCountryCode: billingDifferent ? billingCountry : shippingCountry,
          },
          shippingMethod,
          discountCode: appliedDiscount?.code,
          items: cart.map((item) => ({
            productId: item.productId,
            size: item.size,
            color: item.color,
            quantity: item.quantity,
          })),
        }),
      });
      const data = (await res.json()) as {
        iframeUrl?: string;
        orderNumber?: string;
        restrictedPolicy?: boolean;
        error?: string;
      };
      if (!res.ok || !data.iframeUrl) {
        if (data.restrictedPolicy) setIsraelModalOpen(true);
        setErrorMsg(data.error || t.sessionError);
      } else {
        setPaytrIframeUrl(data.iframeUrl);
        setCreatedOrderNumber(data.orderNumber || null);
      }
    } catch {
      setErrorMsg(t.networkError);
    } finally {
      setSubmitting(false);
    }
  };

  if (cart.length === 0) {
    return (
      <div className="pt-36 pb-28 text-center px-6 bg-[var(--g-canvas)] text-[var(--g-text)] min-h-[75vh]">
        <h1 className="font-editorial text-4xl mb-3">{t.emptyTitle}</h1>
        <p className="text-sm text-[var(--g-text-muted)] mb-8">{t.emptySub}</p>
        <button
          type="button"
          onClick={() => navigate('/collections')}
          className="px-8 py-3.5 bg-[var(--g-accent)] text-[var(--g-accent-text)] text-xs uppercase tracking-[0.2em] cursor-pointer"
        >
          {t.explore}
        </button>
      </div>
    );
  }

  const displayCurr = quote?.displayCurrency || activeCurrency || 'USD';
  const formatQuoteDisplay = (usdFallback: number, displayVal?: number) => {
    if (typeof displayVal === 'number') {
      try {
        return new Intl.NumberFormat(lang === 'en' ? 'en-US' : lang, {
          style: 'currency',
          currency: displayCurr,
          minimumFractionDigits: Number.isInteger(displayVal) && (displayCurr === 'JPY' || displayCurr === 'HUF') ? 0 : 2,
          maximumFractionDigits: 2,
        }).format(displayVal);
      } catch {
        return `${displayVal.toFixed(2)} ${displayCurr}`;
      }
    }
    return formatPrice(usdFallback);
  };

  const subtotalUsd = quote?.subtotalUsd ?? cartSubtotal;
  const discountUsd = quote?.discountUsd ?? 0;
  const shippingUsd = quote?.shippingUsd ?? 18;
  const taxUsd = quote?.taxUsd ?? 0;
  const dutyUsd = quote?.dutyUsd ?? 0;
  const totalUsd = quote?.totalUsd ?? Math.max(0, subtotalUsd - discountUsd + shippingUsd);
  const availableMethods = quote?.availableMethods || [
    { id: 'std', code: 'standard' as const, label: t.standardTitle, carrier: 'DHL Express', estimatedDays: '4–7 days', rateUsd: 18, active: true },
    { id: 'exp', code: 'express' as const, label: t.expressTitle, carrier: 'DHL Express Priority', estimatedDays: '2–3 days', rateUsd: 38, active: true },
  ];

  return (
    <div className="pt-28 pb-24 bg-[var(--g-canvas)] text-[var(--g-text)] min-h-screen">
      <div className="max-w-[1280px] mx-auto px-5 md:px-10">
        <div className="mb-10 pb-6 border-b border-[var(--g-border)] flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-[11px] uppercase tracking-[0.24em] text-[var(--g-text-muted)] mb-2">
              GUTTIANS Global Checkout · {displayCurr} · PayTR Settlement USD
            </p>
            <h1 className="font-editorial text-4xl md:text-5xl text-[var(--g-text)]">{t.title}</h1>
          </div>
          <div className="flex items-center gap-2 text-xs text-[var(--g-text-secondary)]">
            <Lock className="w-3.5 h-3.5" />
            <span>{t.protectedBy}</span>
          </div>
        </div>

        {/* PayTR Credentials Warning */}
        {paytrConfigured === false && (
          <div className="mb-8 p-5 border border-[var(--g-border)] bg-[var(--g-surface)] flex items-start gap-3.5">
            <AlertCircle className="w-5 h-5 text-[var(--g-text)] shrink-0 mt-0.5" strokeWidth={1.5} />
            <div className="text-sm text-[var(--g-text)] space-y-1">
              <p className="font-medium">{t.paytrNoticeTitle}</p>
              <p className="text-xs text-[var(--g-text-secondary)] leading-relaxed">
                {t.paytrNoticePrefix}{' '}
                <code className="bg-[var(--g-canvas)] border border-[var(--g-border)] px-1.5 py-0.5 text-[11px]">PAYTR_MERCHANT_ID</code>,{' '}
                <code className="bg-[var(--g-canvas)] border border-[var(--g-border)] px-1.5 py-0.5 text-[11px]">PAYTR_MERCHANT_KEY</code>{' '}
                {lang === 'tr' ? 've' : 'and'}{' '}
                <code className="bg-[var(--g-canvas)] border border-[var(--g-border)] px-1.5 py-0.5 text-[11px]">PAYTR_MERCHANT_SALT</code>{' '}
                {t.paytrNoticeMiddle}{' '}
                <code className="bg-[var(--g-canvas)] border border-[var(--g-border)] px-1.5 py-0.5 text-[11px]">
                  https://www.guttians.com/api/checkout/paytr-callback
                </code>
                . {t.paytrNoticeSuffix}
              </p>
            </div>
          </div>
        )}

        {paytrIframeUrl ? (
          <div className="max-w-3xl mx-auto border border-[var(--g-border)] bg-white text-[#0A0A0A] p-6 md:p-8 space-y-4">
            <div className="flex items-center justify-between border-b border-neutral-200 pb-4">
              <div>
                <p className="text-[11px] uppercase tracking-[0.2em] text-neutral-500">
                  {t.paytrSecurePayment}
                </p>
                <h2 className="font-editorial text-2xl">
                  {t.orderRefPrefix} {createdOrderNumber} · {formatUSD(totalUsd)} USD
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setPaytrIframeUrl(null)}
                className="text-xs uppercase tracking-[0.16em] underline cursor-pointer"
              >
                {t.editShipping}
              </button>
            </div>
            <iframe
              src={paytrIframeUrl}
              title="PayTR Secure Payment Form"
              className="w-full min-h-[640px] border-0"
              allow="payment"
            />
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
            {/* Left Shipping & Payment Form */}
            <form onSubmit={handleCheckoutSubmit} className="lg:col-span-7 space-y-8">
              <section className="space-y-5">
                <h2 className="font-editorial text-2xl text-[var(--g-text)]">
                  1. {lang === 'tr' ? 'Alıcı ve Teslimat Adresi' : 'Client & Delivery Destination'}
                </h2>

                {/* Delivery Country Selector */}
                <div>
                  <label className="block text-[11px] uppercase tracking-[0.16em] mb-1.5">
                    {lang === 'tr' ? 'Teslimat Ülkesi *' : 'Delivery Country *'}
                  </label>
                  <select
                    value={shippingCountry}
                    onChange={(e) => {
                      const val = e.target.value;
                      setShippingCountry(val);
                      if (val === 'IL') {
                        setIsraelModalOpen(true);
                      }
                    }}
                    className="w-full px-3.5 py-3 bg-[var(--g-canvas)] border border-[var(--g-border)] text-sm focus:outline-none focus:border-[var(--g-text)]"
                  >
                    {sortedCountries.map((c) => (
                      <option key={c.code} value={c.code} disabled={!c.salesEnabled && c.code !== 'IL'}>
                        {c.name} ({c.currency}) {c.code === 'IL' ? '— Satışa Kapalı / Unavailable' : !c.salesEnabled ? '— Unavailable' : ''}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Israel Ethical Restriction Alert */}
                {(isIsraelBlocked || (quote && !quote.allowed && quote.restrictedPolicy)) && (
                  <div className="p-5 border border-[var(--g-text)] bg-[var(--g-surface)] space-y-2">
                    <div className="flex items-center gap-2 text-xs uppercase tracking-[0.16em] font-semibold">
                      <ShieldAlert className="w-4 h-4 shrink-0" />
                      <span>GUTTIANS Etik & Ticari Politikası</span>
                    </div>
                    <p className="text-xs leading-relaxed text-[var(--g-text-secondary)]">
                      {quote?.restrictionMessage || ISRAEL_POLICY_STATEMENT}
                    </p>
                  </div>
                )}

                {quote && quote.warnings.length > 0 && !quote.restrictedPolicy && (
                  <div className="p-4 border border-[var(--g-text)] bg-[var(--g-surface)] text-xs space-y-1">
                    {quote.warnings.map((w, i) => (
                      <p key={i}>{w}</p>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] uppercase tracking-[0.16em] mb-1.5">
                      {t.firstName}
                    </label>
                    <input
                      required
                      type="text"
                      value={form.firstName}
                      onChange={(e) => setForm({ ...form, firstName: e.target.value })}
                      className="w-full px-3.5 py-3 bg-transparent border border-[var(--g-border)] text-sm focus:outline-none focus:border-[var(--g-text)]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] uppercase tracking-[0.16em] mb-1.5">
                      {t.lastName}
                    </label>
                    <input
                      required
                      type="text"
                      value={form.lastName}
                      onChange={(e) => setForm({ ...form, lastName: e.target.value })}
                      className="w-full px-3.5 py-3 bg-transparent border border-[var(--g-border)] text-sm focus:outline-none focus:border-[var(--g-text)]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] uppercase tracking-[0.16em] mb-1.5">
                      {t.email}
                    </label>
                    <input
                      required
                      type="email"
                      value={form.email}
                      onBlur={handleEmailBlur}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      className="w-full px-3.5 py-3 bg-transparent border border-[var(--g-border)] text-sm focus:outline-none focus:border-[var(--g-text)]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] uppercase tracking-[0.16em] mb-1.5">
                      {t.phone}
                    </label>
                    <input
                      required
                      type="tel"
                      value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })}
                      placeholder="+1 / +44 / +90 ..."
                      className="w-full px-3.5 py-3 bg-transparent border border-[var(--g-border)] text-sm focus:outline-none focus:border-[var(--g-text)]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] uppercase tracking-[0.16em] mb-1.5">
                    {t.street}
                  </label>
                  <input
                    required
                    type="text"
                    value={form.street}
                    onChange={(e) => setForm({ ...form, street: e.target.value })}
                    className="w-full px-3.5 py-3 bg-transparent border border-[var(--g-border)] text-sm focus:outline-none focus:border-[var(--g-text)]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] uppercase tracking-[0.16em] mb-1.5">
                    {t.apartment}
                  </label>
                  <input
                    type="text"
                    value={form.apartment}
                    onChange={(e) => setForm({ ...form, apartment: e.target.value })}
                    className="w-full px-3.5 py-3 bg-transparent border border-[var(--g-border)] text-sm focus:outline-none focus:border-[var(--g-text)]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-[11px] uppercase tracking-[0.16em] mb-1.5">
                      {t.city}
                    </label>
                    <input
                      required
                      type="text"
                      value={form.city}
                      onChange={(e) => setForm({ ...form, city: e.target.value })}
                      className="w-full px-3.5 py-3 bg-transparent border border-[var(--g-border)] text-sm focus:outline-none focus:border-[var(--g-text)]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] uppercase tracking-[0.16em] mb-1.5">
                      {shippingCountry === 'US'
                        ? t.state
                        : lang === 'tr'
                        ? 'Bölge / Eyalet / İl *'
                        : 'State / Province / Region *'}
                    </label>
                    {shippingCountry === 'US' ? (
                      <select
                        value={form.state}
                        onChange={(e) => setForm({ ...form, state: e.target.value })}
                        className="w-full px-3.5 py-3 bg-[var(--g-canvas)] border border-[var(--g-border)] text-sm focus:outline-none focus:border-[var(--g-text)]"
                      >
                        {US_STATES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        required
                        type="text"
                        value={form.state}
                        onChange={(e) => setForm({ ...form, state: e.target.value })}
                        placeholder={shippingCountry === 'CA' ? 'ON / QC / BC' : ''}
                        className="w-full px-3.5 py-3 bg-transparent border border-[var(--g-border)] text-sm focus:outline-none focus:border-[var(--g-text)]"
                      />
                    )}
                  </div>
                  <div>
                    <label className="block text-[11px] uppercase tracking-[0.16em] mb-1.5">
                      {shippingCountry === 'US'
                        ? t.zip
                        : lang === 'tr'
                        ? 'Posta Kodu *'
                        : 'Postal Code *'}
                    </label>
                    <input
                      required
                      type="text"
                      value={form.zip}
                      onChange={(e) => setForm({ ...form, zip: e.target.value })}
                      placeholder={shippingCountry === 'US' ? '10012' : ''}
                      className="w-full px-3.5 py-3 bg-transparent border border-[var(--g-border)] text-sm focus:outline-none focus:border-[var(--g-text)]"
                    />
                  </div>
                </div>

                {/* Optional Different Billing Country */}
                <div className="pt-2 space-y-3">
                  <label className="flex items-center gap-2.5 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={billingDifferent}
                      onChange={(e) => setBillingDifferent(e.target.checked)}
                      className="accent-[var(--g-accent)]"
                    />
                    <span>
                      {lang === 'tr'
                        ? 'Fatura ülkesi teslimat ülkesinden farklı'
                        : 'Use a different billing country'}
                    </span>
                  </label>
                  {billingDifferent && (
                    <select
                      value={billingCountry}
                      onChange={(e) => {
                        setBillingCountry(e.target.value);
                        if (e.target.value === 'IL') setIsraelModalOpen(true);
                      }}
                      className="w-full px-3.5 py-2.5 bg-[var(--g-canvas)] border border-[var(--g-border)] text-xs"
                    >
                      {sortedCountries.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.name} ({c.code})
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </section>

              {/* Shipping Selection */}
              <section className="space-y-4 pt-6 border-t border-[var(--g-border)]">
                <h2 className="font-editorial text-2xl text-[var(--g-text)]">
                  2. {lang === 'tr' ? 'Kargo Seçimi' : 'Shipping Method'}
                </h2>
                <div className="space-y-3">
                  {availableMethods.map((m) => {
                    const selected = shippingMethod === m.code;
                    const showFree =
                      m.code === 'standard' &&
                      quote &&
                      quote.shippingUsd === 0 &&
                      quote.freeShippingEnabled;
                    return (
                      <label
                        key={m.id}
                        className={`flex items-center justify-between p-4 border cursor-pointer transition-colors ${
                          selected
                            ? 'border-[var(--g-text)] bg-[var(--g-surface)]'
                            : 'border-[var(--g-border)]'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <input
                            type="radio"
                            name="shippingMethod"
                            checked={selected}
                            onChange={() => setShippingMethod(m.code)}
                            className="accent-[var(--g-accent)]"
                          />
                          <div>
                            <p className="text-sm font-medium text-[var(--g-text)]">
                              {m.label} ({m.carrier})
                            </p>
                            <p className="text-xs text-[var(--g-text-muted)]">{m.estimatedDays}</p>
                          </div>
                        </div>
                        <span className="text-sm tabular-nums text-[var(--g-text)]">
                          {showFree
                            ? lang === 'tr'
                              ? 'Ücretsiz'
                              : 'Complimentary'
                            : formatPrice(selected && quote ? quote.shippingUsd : m.rateUsd)}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </section>

              {/* PayTR Payment & Legal Acceptance */}
              <section className="space-y-4 pt-6 border-t border-[var(--g-border)]">
                <h2 className="font-editorial text-2xl text-[var(--g-text)]">{t.paymentHeader}</h2>
                <div className="p-4 border border-[var(--g-border)] bg-[var(--g-surface)] flex items-start gap-3 text-xs text-[var(--g-text-secondary)] leading-relaxed">
                  <ShieldCheck className="w-5 h-5 text-[var(--g-text)] shrink-0" strokeWidth={1.4} />
                  <div className="space-y-1">
                    <p>{t.paymentNote}</p>
                    <p className="font-medium text-[var(--g-text)]">
                      {lang === 'tr'
                        ? `PayTR Tahsilat Tutarı (Yalnızca USD): ${formatUSD(totalUsd)} USD`
                        : `PayTR Settlement Amount (USD Only): ${formatUSD(totalUsd)} USD`}
                    </p>
                  </div>
                </div>

                <label className="flex items-start gap-3 text-xs text-[var(--g-text-secondary)] leading-relaxed cursor-pointer">
                  <input
                    type="checkbox"
                    checked={acceptedPolicies}
                    onChange={(e) => setAcceptedPolicies(e.target.checked)}
                    className="mt-0.5 accent-[var(--g-accent)]"
                  />
                  <span>
                    {t.agreePrefix}{' '}
                    <button
                      type="button"
                      onClick={() => navigate('/distance-sales-agreement')}
                      className="underline underline-offset-4 text-[var(--g-text)] cursor-pointer"
                    >
                      {t.agreeDistance}
                    </button>
                    ,{' '}
                    <button
                      type="button"
                      onClick={() => navigate('/returns')}
                      className="underline underline-offset-4 text-[var(--g-text)] cursor-pointer"
                    >
                      {t.agreeReturns}
                    </button>
                    {t.andConnector}
                    <button
                      type="button"
                      onClick={() => navigate('/terms')}
                      className="underline underline-offset-4 text-[var(--g-text)] cursor-pointer"
                    >
                      {t.agreeTerms}
                    </button>
                    {lang === 'tr' ? ' okudum ve onaylıyorum.' : '.'}
                  </span>
                </label>

                {errorMsg && (
                  <div className="p-4 border border-[var(--g-text)] bg-[var(--g-surface)] text-xs text-[var(--g-text)]">
                    {errorMsg}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting || isIsraelBlocked || (quote ? !quote.allowed : false)}
                  className="w-full py-4 bg-[var(--g-accent)] text-[var(--g-accent-text)] text-xs uppercase tracking-[0.22em] hover:opacity-90 disabled:opacity-45 transition-opacity cursor-pointer"
                >
                  {submitting ? t.submitting : t.continuePayment}
                </button>
              </section>
            </form>

            {/* Right Order Summary */}
            <aside className="lg:col-span-5">
              <div className="border border-[var(--g-border)] bg-[var(--g-surface)] p-6 md:p-8 space-y-6 lg:sticky lg:top-28">
                <h2 className="font-editorial text-2xl text-[var(--g-text)]">{t.orderSummary}</h2>

                <ul className="divide-y divide-[var(--g-border)]">
                  {cart.map((item) => (
                    <li
                      key={`${item.productId}_${item.size}_${item.color}`}
                      className="py-3.5 first:pt-0 flex gap-3.5"
                    >
                      <div className="w-16 shrink-0">
                        <EditorialImage src={item.image} alt={item.name} aspectClassName="aspect-[3/4]" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-[var(--g-text)] truncate">{item.name}</p>
                        <p className="text-xs text-[var(--g-text-muted)] mt-0.5">
                          {item.color} · {item.size} · {t.qty} {item.quantity}
                        </p>
                      </div>
                      <span className="text-sm tabular-nums text-[var(--g-text)]">
                        {formatPrice(item.price * item.quantity)}
                      </span>
                    </li>
                  ))}
                </ul>

                {/* Discount Code */}
                <div className="pt-4 border-t border-[var(--g-border)]">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={discountInput}
                      onChange={(e) => setDiscountInput(e.target.value)}
                      placeholder={t.promoPlaceholder}
                      aria-label={t.promoPlaceholder}
                      className="flex-1 px-3 py-2.5 bg-[var(--g-canvas)] border border-[var(--g-border)] text-xs uppercase tracking-[0.14em] focus:outline-none focus:border-[var(--g-text)]"
                    />
                    <button
                      type="button"
                      onClick={handleApplyDiscount}
                      className="px-5 py-2.5 border border-[var(--g-text)] text-xs uppercase tracking-[0.16em] text-[var(--g-text)] hover:bg-[var(--g-accent)] hover:text-[var(--g-accent-text)] transition-colors cursor-pointer"
                    >
                      {t.apply}
                    </button>
                  </div>
                  {discountError && <p className="mt-1.5 text-xs text-[var(--g-text)] underline">{discountError}</p>}
                  {appliedDiscount && (
                    <p className="mt-1.5 text-xs text-[var(--g-text)]">
                      {t.appliedCode} <strong>{appliedDiscount.code}</strong>
                    </p>
                  )}
                </div>

                <div className="pt-4 border-t border-[var(--g-border)] space-y-2.5 text-sm">
                  <div className="flex justify-between">
                    <span className="text-[var(--g-text-secondary)]">{t.subtotal}</span>
                    <span className="tabular-nums text-[var(--g-text)]">
                      {formatQuoteDisplay(subtotalUsd, quote?.displaySubtotal)}
                    </span>
                  </div>
                  {discountUsd > 0 && (
                    <div className="flex justify-between text-[var(--g-text)]">
                      <span>{t.discount}</span>
                      <span className="tabular-nums">
                        -{formatQuoteDisplay(discountUsd, quote?.displayDiscount)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-[var(--g-text-secondary)]">{t.shipping}</span>
                    <span className="tabular-nums text-[var(--g-text)]">
                      {shippingUsd === 0
                        ? lang === 'tr'
                          ? 'Ücretsiz'
                          : 'Complimentary'
                        : formatQuoteDisplay(shippingUsd, quote?.displayShipping)}
                    </span>
                  </div>
                  {taxUsd > 0 && (
                    <div className="flex justify-between text-xs text-[var(--g-text-secondary)]">
                      <span>
                        {quote?.taxName || 'Tax / VAT'}
                        {quote?.taxIncludedInPrice
                          ? lang === 'tr'
                            ? ' (Fiyata dahil)'
                            : ' (Included)'
                          : ''}
                      </span>
                      <span className="tabular-nums">
                        {formatQuoteDisplay(taxUsd, quote?.displayTax)}
                      </span>
                    </div>
                  )}
                  {dutyUsd > 0 && (
                    <div className="flex justify-between text-xs text-[var(--g-text-secondary)]">
                      <span>{lang === 'tr' ? 'Tahmini Gümrük Vergisi' : 'Import Duties'}</span>
                      <span className="tabular-nums">
                        {formatQuoteDisplay(dutyUsd, quote?.displayDuty)}
                      </span>
                    </div>
                  )}
                  <div className="pt-3 border-t border-[var(--g-border)] flex justify-between text-base font-medium text-[var(--g-text)]">
                    <span>
                      {lang === 'tr' ? `Toplam (${displayCurr})` : `Total (${displayCurr})`}
                    </span>
                    <span className="tabular-nums">
                      {formatQuoteDisplay(totalUsd, quote?.displayTotal)}
                    </span>
                  </div>
                  <div className="p-3 bg-[var(--g-canvas)] border border-[var(--g-border)] flex items-center justify-between text-xs">
                    <span className="uppercase tracking-[0.12em] text-[var(--g-text-muted)]">
                      {lang === 'tr' ? 'PayTR Ödeme Tutarı' : 'PayTR Settlement'}
                    </span>
                    <span className="font-mono font-semibold text-[var(--g-text)]">
                      {formatUSD(totalUsd)} USD
                    </span>
                  </div>
                </div>
              </div>
            </aside>
          </div>
        )}
      </div>
    </div>
  );
}
