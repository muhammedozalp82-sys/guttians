import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, AlertCircle, RefreshCw } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { OrderRecord } from '../types';
import { formatUSD } from '../components/EditorialImage';

export function OrderConfirmationPage() {
  const { searchParams, clearCart, navigate, lang } = useStore();
  const isTr = lang === 'tr';
  const oid = searchParams.get('oid') || '';
  const [loading, setLoading] = useState(true);
  const [order, setOrder] = useState<OrderRecord | null>(null);
  const [error, setError] = useState('');

  const checkStatus = useCallback(() => {
    if (!oid) {
      setLoading(false);
      setError(isTr ? 'Sipariş referans numarası bulunamadı.' : 'No order reference ID was provided.');
      return;
    }

    setLoading(true);
    fetch(`/api/checkout/verify-session?oid=${encodeURIComponent(oid)}`)
      .then(async (res) => {
        const data = (await res.json()) as { order?: OrderRecord; pending?: boolean; error?: string };
        if (res.status === 200 && data.order && data.order.paymentStatus === 'paid') {
          setOrder(data.order);
          setError('');
          clearCart();
        } else {
          setError(
            data.error ||
              (isTr ? 'PayTR ödeme onayı bekleniyor.' : 'Awaiting PayTR payment confirmation.')
          );
        }
      })
      .catch(() =>
        setError(
          isTr
            ? 'Sipariş doğrulama servisine ulaşılamıyor.'
            : 'Unable to reach order verification service.'
        )
      )
      .finally(() => setLoading(false));
  }, [oid, clearCart, isTr]);

  useEffect(() => {
    checkStatus();
  }, [checkStatus]);

  return (
    <div className="pt-32 pb-24 px-6 bg-[var(--g-canvas)] text-[var(--g-text)] min-h-[80vh]">
      <div className="max-w-2xl mx-auto">
        {loading ? (
          <div className="text-center py-20">
            <p className="font-editorial text-3xl text-[var(--g-text)]">
              {isTr ? 'PayTR Ödeme Onayı Doğrulanıyor...' : 'Verifying PayTR Confirmation...'}
            </p>
          </div>
        ) : error || !order ? (
          <div className="border border-[var(--g-border)] p-8 md:p-12 text-center space-y-5">
            <AlertCircle className="w-8 h-8 text-[var(--g-text)] mx-auto" strokeWidth={1.4} />
            <h1 className="font-editorial text-3xl text-[var(--g-text)]">
              {isTr ? 'Sipariş Doğrulama Beklemede' : 'Order Verification Pending'}
            </h1>
            <p className="text-sm text-[var(--g-text-muted)]">{error}</p>
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              {oid && (
                <button
                  type="button"
                  onClick={checkStatus}
                  className="inline-flex items-center gap-2 px-6 py-3 border border-[var(--g-text)] text-xs uppercase tracking-[0.18em] cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{isTr ? 'Durumu Tekrar Kontrol Et' : 'Check Status Again'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => navigate('/collections')}
                className="px-7 py-3 bg-[var(--g-accent)] text-[var(--g-accent-text)] text-xs uppercase tracking-[0.2em] cursor-pointer"
              >
                {isTr ? 'Mağazaya Dön' : 'Return to Storefront'}
              </button>
            </div>
          </div>
        ) : (
          <div className="border border-[var(--g-border)] bg-[var(--g-surface)] p-8 md:p-12 space-y-8">
            <div className="text-center space-y-3 pb-8 border-b border-[var(--g-border)]">
              <CheckCircle2 className="w-9 h-9 text-[var(--g-text)] mx-auto" strokeWidth={1.4} />
              <p className="text-[11px] uppercase tracking-[0.24em] text-[var(--g-text-muted)]">
                {isTr ? 'Sipariş Onaylandı' : 'Order Confirmed'}
              </p>
              <h1 className="font-editorial text-4xl text-[var(--g-text)]">
                {isTr ? `Teşekkürler, ${order.customer.firstName}.` : `Thank you, ${order.customer.firstName}.`}
              </h1>
              <p className="text-sm text-[var(--g-text-secondary)]">
                {isTr ? (
                  <>
                    <strong className="text-[var(--g-text)] tabular-nums">{order.orderNumber}</strong> numaralı
                    siparişiniz PayTR üzerinden onaylandı ve kargo hazırlığına alındı.
                  </>
                ) : (
                  <>
                    Order <strong className="text-[var(--g-text)] tabular-nums">{order.orderNumber}</strong> is
                    confirmed via PayTR and preparing for dispatch.
                  </>
                )}
              </p>
            </div>

            <div className="space-y-3 text-sm">
              {order.items.map((item, idx) => (
                <div key={`${item.productId}_${idx}`} className="flex justify-between">
                  <span>
                    {item.name} ({item.color}, {item.size}) × {item.quantity}
                  </span>
                  <span className="tabular-nums text-[var(--g-text)]">
                    {formatUSD(item.price * item.quantity)}
                  </span>
                </div>
              ))}
            </div>

            <div className="pt-4 border-t border-[var(--g-border)] space-y-2 text-sm">
              <div className="flex justify-between">
                <span>
                  {isTr ? 'Kargo' : 'Shipping'} ({order.shippingMethod})
                </span>
                <span className="tabular-nums">{formatUSD(order.shippingCost)}</span>
              </div>
              {order.taxAmount > 0 && (
                <div className="flex justify-between text-xs text-[var(--g-text-muted)]">
                  <span>{isTr ? 'Vergi' : 'Tax'}</span>
                  <span className="tabular-nums">{formatUSD(order.taxAmount)}</span>
                </div>
              )}
              <div className="flex justify-between font-medium text-base text-[var(--g-text)] pt-2 border-t border-[var(--g-border)]">
                <span>{isTr ? 'Ödenen Toplam (USD)' : 'Total Settled (USD)'}</span>
                <span className="tabular-nums">{formatUSD(order.total)}</span>
              </div>
              {order.displayCurrency && order.displayCurrency !== 'USD' && order.displayTotal && (
                <div className="flex justify-between text-xs text-[var(--g-text-muted)]">
                  <span>{isTr ? 'Yerel Para Birimi Karşılığı' : 'Display Currency Reference'}</span>
                  <span className="tabular-nums">
                    {order.displayTotal.toFixed(2)} {order.displayCurrency}
                  </span>
                </div>
              )}
            </div>

            <div className="text-center pt-4">
              <button
                type="button"
                onClick={() => navigate('/collections')}
                className="px-8 py-3.5 bg-[var(--g-accent)] text-[var(--g-accent-text)] text-xs uppercase tracking-[0.2em] cursor-pointer"
              >
                {isTr ? 'Koleksiyonları Keşfetmeye Devam Et' : 'Continue Exploring'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
