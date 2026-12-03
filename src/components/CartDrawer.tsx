import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { EditorialImage } from './EditorialImage';
import { getGlobalUiString, getUiText, localizeColor } from '../i18n';

export function CartDrawer() {
  const {
    cart,
    cartCount,
    cartSubtotal,
    cartOpen,
    setCartOpen,
    updateCartQuantity,
    removeFromCart,
    navigate,
    countryRule,
    activeCurrency,
    formatPrice,
    formatUSD,
    lang,
  } = useStore();
  const prefersReduced = useReducedMotion();
  const t = getUiText(lang).cart;

  const estimatedShippingUsd = countryRule?.shipping?.flatRateUsd ?? 18;
  const freeEnabled = countryRule?.shipping?.freeShippingEnabled ?? false;
  const freeThresholdUsd = countryRule?.shipping?.freeShippingThresholdUsd ?? 500;
  const unlockedFreeShipping = freeEnabled && freeThresholdUsd > 0 && cartSubtotal >= freeThresholdUsd;
  const remainingForFreeUsd = Math.max(0, freeThresholdUsd - cartSubtotal);

  return (
    <AnimatePresence>
      {cartOpen && (
        <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label={t.title}>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            onClick={() => setCartOpen(false)}
            className="fixed inset-0 bg-black/55 backdrop-blur-[2px]"
          />

          <motion.aside
            initial={prefersReduced ? { opacity: 1 } : { x: '100%' }}
            animate={{ x: 0 }}
            exit={prefersReduced ? { opacity: 0 } : { x: '100%' }}
            transition={{ duration: 0.34, ease: [0.16, 1, 0.3, 1] }}
            className="relative w-full max-w-md bg-[var(--g-canvas)] text-[var(--g-text)] h-full flex flex-col shadow-2xl border-l border-[var(--g-border)]"
          >
            {/* Header */}
            <div className="px-6 py-5 border-b border-[var(--g-border)] flex items-center justify-between">
              <div>
                <h2 className="font-editorial text-2xl tracking-wide">{t.title}</h2>
                <p className="text-xs text-[var(--g-text-muted)] tabular-nums mt-0.5">
                  {cartCount} {cartCount === 1 ? t.item : t.items} · {countryRule?.name || 'United States'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                aria-label={t.closeBag}
                className="p-2 -mr-2 min-w-[44px] min-h-[44px] flex items-center justify-center hover:opacity-60 transition-opacity cursor-pointer"
              >
                <X className="w-5 h-5" strokeWidth={1.4} />
              </button>
            </div>

            {/* Free Shipping Progress Strip */}
            {cart.length > 0 && freeEnabled && freeThresholdUsd > 0 && (
              <div className="px-6 py-3 bg-[var(--g-surface)] border-b border-[var(--g-border)]">
                <p className="text-[11px] uppercase tracking-[0.14em] text-[var(--g-text-secondary)]">
                  {unlockedFreeShipping
                    ? getGlobalUiString(lang, 'freeShippingUnlocked')
                    : lang === 'tr'
                    ? `Ücretsiz standart kargo için ${formatPrice(remainingForFreeUsd)} daha ekleyin`
                    : `Add ${formatPrice(remainingForFreeUsd)} more for complimentary shipping`}
                </p>
                <div className="mt-2 h-1 bg-[var(--g-surface-alt)] overflow-hidden">
                  <div
                    className="h-full bg-[var(--g-accent)] transition-all duration-300"
                    style={{
                      width: `${Math.min(100, Math.round((cartSubtotal / freeThresholdUsd) * 100))}%`,
                    }}
                  />
                </div>
              </div>
            )}

            {/* Body */}
            <div className="flex-1 overflow-y-auto px-6 py-6">
              {cart.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center py-16">
                  <ShoppingBag className="w-8 h-8 text-[var(--g-text-muted)] mb-4" strokeWidth={1.2} />
                  <h3 className="font-editorial text-2xl text-[var(--g-text)] mb-2">{t.emptyTitle}</h3>
                  <p className="text-sm text-[var(--g-text-muted)] max-w-xs mb-8 leading-relaxed">
                    {t.emptyDesc}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setCartOpen(false);
                      navigate('/collections');
                    }}
                    className="px-7 py-3 bg-[var(--g-accent)] text-[var(--g-accent-text)] text-xs uppercase tracking-[0.18em] hover:opacity-90 transition-opacity cursor-pointer"
                  >
                    {t.exploreCollection}
                  </button>
                </div>
              ) : (
                <ul className="divide-y divide-[var(--g-border)]">
                  {cart.map((item) => (
                    <li
                      key={`${item.productId}_${item.size}_${item.color}`}
                      className="py-5 first:pt-0 flex gap-4"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setCartOpen(false);
                          navigate(`/products/${item.slug}`);
                        }}
                        className="w-20 shrink-0 cursor-pointer"
                      >
                        <EditorialImage
                          src={item.image}
                          alt={item.name}
                          aspectClassName="aspect-[3/4]"
                        />
                      </button>

                      <div className="flex-1 min-w-0 flex flex-col justify-between">
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setCartOpen(false);
                                navigate(`/products/${item.slug}`);
                              }}
                              className="text-sm font-medium text-[var(--g-text)] text-left hover:underline cursor-pointer"
                            >
                              {item.name}
                            </button>
                            <span className="text-sm text-[var(--g-text)] tabular-nums shrink-0">
                              {formatPrice(item.price * item.quantity)}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-[var(--g-text-muted)]">
                            {localizeColor(item.color, lang)} · {t.size} {item.size}
                          </p>
                        </div>

                        <div className="mt-4 flex items-center justify-between">
                          <div className="inline-flex items-center border border-[var(--g-border)]">
                            <button
                              type="button"
                              aria-label="Decrease quantity"
                              onClick={() =>
                                updateCartQuantity(item.productId, item.size, item.color, item.quantity - 1)
                              }
                              className="w-8 h-8 flex items-center justify-center hover:bg-[var(--g-surface)] transition-colors cursor-pointer"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="w-8 text-center text-xs tabular-nums">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              aria-label="Increase quantity"
                              onClick={() =>
                                updateCartQuantity(item.productId, item.size, item.color, item.quantity + 1)
                              }
                              className="w-8 h-8 flex items-center justify-center hover:bg-[var(--g-surface)] transition-colors cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => removeFromCart(item.productId, item.size, item.color)}
                            aria-label={`Remove ${item.name}`}
                            className="p-2 text-[var(--g-text-muted)] hover:text-[var(--g-text)] transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" strokeWidth={1.4} />
                          </button>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Footer Summary */}
            {cart.length > 0 && (
              <div className="p-6 border-t border-[var(--g-border)] bg-[var(--g-surface)] space-y-4">
                <div className="space-y-2 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-[var(--g-text-secondary)]">{t.subtotal}</span>
                    <span className="font-medium text-[var(--g-text)] tabular-nums">
                      {formatPrice(cartSubtotal)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs text-[var(--g-text-muted)]">
                    <span>{t.estimatedShipping}</span>
                    <span className="tabular-nums">
                      {unlockedFreeShipping
                        ? lang === 'tr'
                          ? 'Ücretsiz'
                          : 'Complimentary'
                        : formatPrice(estimatedShippingUsd)}
                    </span>
                  </div>
                  {activeCurrency !== 'USD' && (
                    <p className="text-[11px] text-[var(--g-text)] font-medium">
                      PayTR USD: {formatUSD(cartSubtotal)} USD · {getGlobalUiString(lang, 'settlementCurrencyNote')}
                    </p>
                  )}
                  <p className="text-[11px] text-[var(--g-text-muted)]">{t.taxNote}</p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setCartOpen(false);
                    navigate('/checkout');
                  }}
                  className="w-full py-3.5 bg-[var(--g-accent)] text-[var(--g-accent-text)] text-xs uppercase tracking-[0.2em] hover:opacity-90 transition-opacity cursor-pointer"
                >
                  {t.proceedCheckout}
                </button>
              </div>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
