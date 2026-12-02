import { useEffect, useState } from 'react';
import { AlertCircle, Lock, ShieldCheck } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { EditorialImage, formatUSD } from '../components/EditorialImage';
import type { DiscountCode } from '../types';

const US_STATES = [
  'AL', 'AK', 'AZ', 'AR', 'CA', 'CO', 'CT', 'DE', 'DC', 'FL',
  'GA', 'HI', 'ID', 'IL', 'IN', 'IA', 'KS', 'KY', 'LA', 'ME',
  'MD', 'MA', 'MI', 'MN', 'MS', 'MO', 'MT', 'NE', 'NV', 'NH',
  'NJ', 'NM', 'NY', 'NC', 'ND', 'OH', 'OK', 'OR', 'PA', 'RI',
  'SC', 'SD', 'TN', 'TX', 'UT', 'VT', 'VA', 'WA', 'WV', 'WI', 'WY',
];

export function CheckoutPage() {
  const { cart, cartSubtotal, navigate, searchParams, settings } = useStore();
  const [paytrConfigured, setPaytrConfigured] = useState<boolean | null>(null);
  const [shippingMethod, setShippingMethod] = useState<'standard' | 'express'>('standard');
  const [discountInput, setDiscountInput] = useState('');
  const [appliedDiscount, setAppliedDiscount] = useState<DiscountCode | null>(null);
  const [discountError, setDiscountError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [paytrIframeUrl, setPaytrIframeUrl] = useState<string | null>(null);
  const [createdOrderNumber, setCreatedOrderNumber] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState(
    searchParams.get('cancelled') === '1'
      ? 'Payment was cancelled or did not complete. Your bag remains saved.'
      : ''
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

  const standardRate = settings?.standardShippingRate ?? 18;
  const expressRate = settings?.expressShippingRate ?? 38;
  const shippingCost = shippingMethod === 'express' ? expressRate : standardRate;

  const discountAmount = appliedDiscount
    ? appliedDiscount.type === 'percentage'
      ? Math.round((cartSubtotal * appliedDiscount.value) / 100)
      : Math.min(cartSubtotal, appliedDiscount.value)
    : 0;

  const estimatedTotal = Math.max(0, cartSubtotal - discountAmount + shippingCost);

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
        setDiscountError(data.error || 'Invalid discount code.');
      } else {
        setAppliedDiscount(data.discount);
      }
    } catch {
      setDiscountError('Unable to validate code.');
    }
  };

  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!/^\d{5}(-\d{4})?$/.test(form.zip.trim())) {
      setErrorMsg('Please enter a valid 5-digit or 9-digit United States ZIP code.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/checkout/create-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customer: form,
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
        error?: string;
      };
      if (!res.ok || !data.iframeUrl) {
        setErrorMsg(data.error || 'PayTR checkout session could not be created.');
      } else {
        setPaytrIframeUrl(data.iframeUrl);
        setCreatedOrderNumber(data.orderNumber || null);
      }
    } catch {
      setErrorMsg('Unable to communicate with PayTR checkout service.');
    } finally {
      setSubmitting(false);
    }
  };

  if (cart.length === 0) {
    return (
      <div className="pt-32 pb-28 text-center px-6 bg-[#F5F2EC] min-h-[75vh]">
        <h1 className="font-editorial text-4xl text-[#171717] mb-3">Your Shopping Bag is Empty</h1>
        <p className="text-sm text-[#34312E]/75 mb-8">
          Add pieces from our collections before proceeding to checkout.
        </p>
        <button
          type="button"
          onClick={() => navigate('/collections')}
          className="px-8 py-3.5 bg-[#171717] text-[#F5F2EC] text-xs uppercase tracking-[0.2em] cursor-pointer"
        >
          Explore Collection
        </button>
      </div>
    );
  }

  return (
    <div className="pt-24 pb-24 bg-[#F5F2EC] text-[#34312E] min-h-screen">
      <div className="max-w-[1280px] mx-auto px-5 md:px-10">
        <div className="mb-10 pb-6 border-b border-[#171717]/10 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-[11px] uppercase tracking-[0.24em] text-[#A99A88] mb-2">
              United States Checkout · USD
            </p>
            <h1 className="font-editorial text-4xl md:text-5xl text-[#171717]">Checkout</h1>
          </div>
          <div className="flex items-center gap-2 text-xs text-[#34312E]/80">
            <Lock className="w-3.5 h-3.5" />
            <span>Protected by PayTR Secure Payment iFrame</span>
          </div>
        </div>

        {/* Payment Provider Configuration Notice when PayTR secrets are not yet set */}
        {paytrConfigured === false && (
          <div className="mb-8 p-5 border border-[#171717]/20 bg-[#E8E1D7]/70 flex items-start gap-3.5">
            <AlertCircle className="w-5 h-5 text-[#171717] shrink-0 mt-0.5" strokeWidth={1.5} />
            <div className="text-sm text-[#171717] space-y-1">
              <p className="font-medium">
                Live Payment Processing Awaits PayTR Credentials
              </p>
              <p className="text-xs text-[#34312E]/85 leading-relaxed">
                Configure{' '}
                <code className="bg-[#F5F2EC] px-1.5 py-0.5 text-[11px]">PAYTR_MERCHANT_ID</code>,{' '}
                <code className="bg-[#F5F2EC] px-1.5 py-0.5 text-[11px]">PAYTR_MERCHANT_KEY</code>, and{' '}
                <code className="bg-[#F5F2EC] px-1.5 py-0.5 text-[11px]">PAYTR_MERCHANT_SALT</code>{' '}
                in environment secrets and set your PayTR Bildirim URL to{' '}
                <code className="bg-[#F5F2EC] px-1.5 py-0.5 text-[11px]">
                  https://www.guttians.com/api/checkout/paytr-callback
                </code>
                . GUTTIANS never simulates unverified card transactions.
              </p>
            </div>
          </div>
        )}

        {paytrIframeUrl ? (
          <div className="max-w-3xl mx-auto border border-[#171717]/15 bg-white p-6 md:p-8 space-y-4">
            <div className="flex items-center justify-between border-b border-[#171717]/10 pb-4">
              <div>
                <p className="text-[11px] uppercase tracking-[0.2em] text-[#A99A88]">
                  PayTR Secure Payment
                </p>
                <h2 className="font-editorial text-2xl text-[#171717]">
                  Order Reference {createdOrderNumber}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setPaytrIframeUrl(null)}
                className="text-xs uppercase tracking-[0.16em] underline cursor-pointer"
              >
                Edit Shipping Details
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
                <h2 className="font-editorial text-2xl text-[#171717]">
                  1. Client & Shipping Address (United States)
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] uppercase tracking-[0.16em] mb-1.5">
                      First Name *
                    </label>
                    <input
                      required
                      type="text"
                      value={form.firstName}
                      onChange={(e) => setForm({ ...form, firstName: e.target.value })}
                      className="w-full px-3.5 py-3 bg-transparent border border-[#171717]/25 text-sm text-[#171717] focus:outline-none focus:border-[#171717]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] uppercase tracking-[0.16em] mb-1.5">
                      Last Name *
                    </label>
                    <input
                      required
                      type="text"
                      value={form.lastName}
                      onChange={(e) => setForm({ ...form, lastName: e.target.value })}
                      className="w-full px-3.5 py-3 bg-transparent border border-[#171717]/25 text-sm text-[#171717] focus:outline-none focus:border-[#171717]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] uppercase tracking-[0.16em] mb-1.5">
                      Email *
                    </label>
                    <input
                      required
                      type="email"
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      className="w-full px-3.5 py-3 bg-transparent border border-[#171717]/25 text-sm text-[#171717] focus:outline-none focus:border-[#171717]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] uppercase tracking-[0.16em] mb-1.5">
                      Phone *
                    </label>
                    <input
                      required
                      type="tel"
                      value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })}
                      placeholder="(555) 000-0000"
                      className="w-full px-3.5 py-3 bg-transparent border border-[#171717]/25 text-sm text-[#171717] focus:outline-none focus:border-[#171717]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] uppercase tracking-[0.16em] mb-1.5">
                    Street Address *
                  </label>
                  <input
                    required
                    type="text"
                    value={form.street}
                    onChange={(e) => setForm({ ...form, street: e.target.value })}
                    className="w-full px-3.5 py-3 bg-transparent border border-[#171717]/25 text-sm text-[#171717] focus:outline-none focus:border-[#171717]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] uppercase tracking-[0.16em] mb-1.5">
                    Apartment / Suite (Optional)
                  </label>
                  <input
                    type="text"
                    value={form.apartment}
                    onChange={(e) => setForm({ ...form, apartment: e.target.value })}
                    className="w-full px-3.5 py-3 bg-transparent border border-[#171717]/25 text-sm text-[#171717] focus:outline-none focus:border-[#171717]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-[11px] uppercase tracking-[0.16em] mb-1.5">
                      City *
                    </label>
                    <input
                      required
                      type="text"
                      value={form.city}
                      onChange={(e) => setForm({ ...form, city: e.target.value })}
                      className="w-full px-3.5 py-3 bg-transparent border border-[#171717]/25 text-sm text-[#171717] focus:outline-none focus:border-[#171717]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] uppercase tracking-[0.16em] mb-1.5">
                      State *
                    </label>
                    <select
                      value={form.state}
                      onChange={(e) => setForm({ ...form, state: e.target.value })}
                      className="w-full px-3.5 py-3 bg-[#F5F2EC] border border-[#171717]/25 text-sm text-[#171717] focus:outline-none focus:border-[#171717]"
                    >
                      {US_STATES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] uppercase tracking-[0.16em] mb-1.5">
                      ZIP Code *
                    </label>
                    <input
                      required
                      type="text"
                      value={form.zip}
                      onChange={(e) => setForm({ ...form, zip: e.target.value })}
                      placeholder="10012"
                      className="w-full px-3.5 py-3 bg-transparent border border-[#171717]/25 text-sm text-[#171717] focus:outline-none focus:border-[#171717]"
                    />
                  </div>
                </div>
              </section>

              <section className="space-y-4 pt-6 border-t border-[#171717]/10">
                <h2 className="font-editorial text-2xl text-[#171717]">2. Shipping Selection</h2>
                <div className="space-y-3">
                  <label
                    className={`flex items-center justify-between p-4 border cursor-pointer transition-colors ${
                      shippingMethod === 'standard'
                        ? 'border-[#171717] bg-[#E8E1D7]/50'
                        : 'border-[#171717]/20'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <input
                        type="radio"
                        name="shippingMethod"
                        checked={shippingMethod === 'standard'}
                        onChange={() => setShippingMethod('standard')}
                        className="accent-[#171717]"
                      />
                      <div>
                        <p className="text-sm font-medium text-[#171717]">US Standard Ground Shipping</p>
                        <p className="text-xs text-[#34312E]/75">Insured domestic delivery</p>
                      </div>
                    </div>
                    <span className="text-sm tabular-nums text-[#171717]">{formatUSD(standardRate)}</span>
                  </label>

                  <label
                    className={`flex items-center justify-between p-4 border cursor-pointer transition-colors ${
                      shippingMethod === 'express'
                        ? 'border-[#171717] bg-[#E8E1D7]/50'
                        : 'border-[#171717]/20'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <input
                        type="radio"
                        name="shippingMethod"
                        checked={shippingMethod === 'express'}
                        onChange={() => setShippingMethod('express')}
                        className="accent-[#171717]"
                      />
                      <div>
                        <p className="text-sm font-medium text-[#171717]">US Express Priority Shipping</p>
                        <p className="text-xs text-[#34312E]/75">Priority air dispatch</p>
                      </div>
                    </div>
                    <span className="text-sm tabular-nums text-[#171717]">{formatUSD(expressRate)}</span>
                  </label>
                </div>
              </section>

              <section className="space-y-4 pt-6 border-t border-[#171717]/10">
                <h2 className="font-editorial text-2xl text-[#171717]">3. Payment via PayTR</h2>
                <div className="p-4 border border-[#171717]/15 bg-[#E8E1D7]/35 flex items-start gap-3 text-xs text-[#34312E] leading-relaxed">
                  <ShieldCheck className="w-5 h-5 text-[#171717] shrink-0" strokeWidth={1.4} />
                  <p>
                    Payment is processed inside PayTR’s PCI-DSS certified 3D Secure iFrame in USD.
                    Raw card numbers never touch GUTTIANS servers.
                  </p>
                </div>

                {errorMsg && (
                  <div className="p-4 border border-rose-800/30 bg-rose-50 text-xs text-rose-900">
                    {errorMsg}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-4 bg-[#171717] text-[#F5F2EC] text-xs uppercase tracking-[0.22em] hover:bg-[#34312E] disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {submitting
                    ? 'Initializing PayTR Checkout...'
                    : 'Continue to Secure PayTR Payment'}
                </button>
              </section>
            </form>

            {/* Right Order Summary */}
            <aside className="lg:col-span-5">
              <div className="border border-[#171717]/15 bg-[#E8E1D7]/35 p-6 md:p-8 space-y-6 lg:sticky lg:top-28">
                <h2 className="font-editorial text-2xl text-[#171717]">Order Summary</h2>

                <ul className="divide-y divide-[#171717]/10">
                  {cart.map((item) => (
                    <li
                      key={`${item.productId}_${item.size}_${item.color}`}
                      className="py-3.5 first:pt-0 flex gap-3.5"
                    >
                      <div className="w-16 shrink-0">
                        <EditorialImage src={item.image} alt={item.name} aspectClassName="aspect-[3/4]" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-[#171717] truncate">{item.name}</p>
                        <p className="text-xs text-[#34312E]/75 mt-0.5">
                          {item.color} · Size {item.size} · Qty {item.quantity}
                        </p>
                      </div>
                      <span className="text-sm tabular-nums text-[#171717]">
                        {formatUSD(item.price * item.quantity)}
                      </span>
                    </li>
                  ))}
                </ul>

                {/* Discount Code */}
                <div className="pt-4 border-t border-[#171717]/10">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={discountInput}
                      onChange={(e) => setDiscountInput(e.target.value)}
                      placeholder="Gift or promo code"
                      aria-label="Promo code"
                      className="flex-1 px-3 py-2.5 bg-[#F5F2EC] border border-[#171717]/20 text-xs uppercase tracking-[0.14em] focus:outline-none focus:border-[#171717]"
                    />
                    <button
                      type="button"
                      onClick={handleApplyDiscount}
                      className="px-5 py-2.5 border border-[#171717] text-xs uppercase tracking-[0.16em] text-[#171717] hover:bg-[#171717] hover:text-[#F5F2EC] transition-colors cursor-pointer"
                    >
                      Apply
                    </button>
                  </div>
                  {discountError && <p className="mt-1.5 text-xs text-rose-700">{discountError}</p>}
                  {appliedDiscount && (
                    <p className="mt-1.5 text-xs text-[#171717]">
                      Applied code: <strong>{appliedDiscount.code}</strong>
                    </p>
                  )}
                </div>

                <div className="pt-4 border-t border-[#171717]/10 space-y-2.5 text-sm">
                  <div className="flex justify-between">
                    <span className="text-[#34312E]">Subtotal</span>
                    <span className="tabular-nums text-[#171717]">{formatUSD(cartSubtotal)}</span>
                  </div>
                  {discountAmount > 0 && (
                    <div className="flex justify-between text-[#171717]">
                      <span>Discount</span>
                      <span className="tabular-nums">-{formatUSD(discountAmount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-[#34312E]">Shipping</span>
                    <span className="tabular-nums text-[#171717]">{formatUSD(shippingCost)}</span>
                  </div>
                  <div className="pt-3 border-t border-[#171717]/15 flex justify-between text-base font-medium text-[#171717]">
                    <span>Total (USD)</span>
                    <span className="tabular-nums">{formatUSD(estimatedTotal)}</span>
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
