import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Heart, X } from 'lucide-react';
import type { SizeCode } from '../types';
import { useStore } from '../context/StoreContext';
import { EditorialImage } from './EditorialImage';
import { getUiText, localizeCategory, localizeColor, localizeProduct } from '../i18n';

export function QuickViewModal() {
  const {
    quickViewProduct,
    setQuickViewProduct,
    addToCart,
    toggleWishlist,
    isWishlisted,
    navigate,
    lang,
    formatPrice,
    formatUSD,
    activeCurrency,
  } = useStore();
  const [selectedSize, setSelectedSize] = useState<SizeCode>('S');
  const [selectedColorIdx, setSelectedColorIdx] = useState(0);
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const prefersReduced = useReducedMotion();
  const t = getUiText(lang).product;

  useEffect(() => {
    if (quickViewProduct) {
      const firstInStock =
        quickViewProduct.sizes.find((s) => (quickViewProduct.stockBySize[s] ?? 0) > 0) ||
        quickViewProduct.sizes[0] ||
        'S';
      setSelectedSize(firstInStock);
      setSelectedColorIdx(0);
      setActiveImageIdx(0);
    }
  }, [quickViewProduct]);

  if (!quickViewProduct) return null;

  const localized = localizeProduct(quickViewProduct, lang);
  const activeColor = quickViewProduct.colors[selectedColorIdx]?.name || 'Default';
  const wishlisted = isWishlisted(quickViewProduct.id);
  const inStock = (quickViewProduct.stockBySize[selectedSize] ?? 0) > 0;
  const activeImg = quickViewProduct.images[activeImageIdx] || quickViewProduct.images[0] || '';
  const focal = quickViewProduct.imageFocalPoints?.[activeImg] || 'center';

  return (
    <AnimatePresence>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-4 md:p-8"
        role="dialog"
        aria-modal="true"
        aria-label={`Quick view ${localized.name}`}
      >
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => setQuickViewProduct(null)}
          className="fixed inset-0 bg-black/65 backdrop-blur-[2px]"
        />

        <motion.div
          initial={prefersReduced ? { opacity: 1 } : { opacity: 0, y: 18, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 18 }}
          transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
          className="relative z-10 w-full max-w-4xl bg-[var(--g-canvas)] text-[var(--g-text)] border border-[var(--g-border)] grid grid-cols-1 md:grid-cols-12 overflow-hidden shadow-2xl max-h-[90vh] overflow-y-auto"
        >
          <button
            type="button"
            onClick={() => setQuickViewProduct(null)}
            aria-label="Close quick view"
            className="absolute top-4 right-4 z-20 w-10 h-10 bg-[var(--g-canvas)]/90 border border-[var(--g-border)] flex items-center justify-center cursor-pointer hover:bg-[var(--g-surface)] transition-colors"
          >
            <X className="w-5 h-5" strokeWidth={1.4} />
          </button>

          {/* Left Image */}
          <div className="md:col-span-6 bg-[var(--g-surface)] flex flex-col">
            <EditorialImage
              src={activeImg}
              alt={localized.name}
              focalPoint={focal}
              aspectClassName="aspect-[3/4]"
            />
            {quickViewProduct.images.length > 1 && (
              <div className="flex gap-2 p-3 bg-[var(--g-canvas)] border-t border-[var(--g-border)]">
                {quickViewProduct.images.map((img, i) => (
                  <button
                    key={`${img}_${i}`}
                    type="button"
                    onClick={() => setActiveImageIdx(i)}
                    className={`w-14 border transition-opacity cursor-pointer ${
                      activeImageIdx === i ? 'border-[var(--g-text)]' : 'border-transparent opacity-60 hover:opacity-100'
                    }`}
                  >
                    <EditorialImage src={img} alt={`${localized.name} angle ${i + 1}`} aspectClassName="aspect-[3/4]" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right Purchase Panel */}
          <div className="md:col-span-6 p-6 md:p-10 flex flex-col justify-between">
            <div className="space-y-6">
              <div>
                <p className="text-[11px] uppercase tracking-[0.18em] text-[var(--g-text-muted)]">
                  {quickViewProduct.collection} · {localizeCategory(quickViewProduct.category, lang)}
                </p>
                <h2 className="mt-2 font-editorial text-3xl text-[var(--g-text)]">
                  {localized.name}
                </h2>
                <div className="mt-2 flex items-baseline gap-3">
                  <p className="text-lg text-[var(--g-text)] tabular-nums">
                    {formatPrice(quickViewProduct.price)}
                  </p>
                  {activeCurrency !== 'USD' && (
                    <span className="text-xs text-[var(--g-text-muted)] tabular-nums">
                      ({formatUSD(quickViewProduct.price)} USD)
                    </span>
                  )}
                </div>
              </div>

              <p className="text-sm text-[var(--g-text-secondary)] leading-relaxed">
                {localized.description}
              </p>

              {/* Color */}
              <div>
                <p className="text-xs uppercase tracking-[0.16em] text-[var(--g-text-secondary)] mb-2.5">
                  {t.color}: <span className="text-[var(--g-text)]">{localizeColor(activeColor, lang)}</span>
                </p>
                <div className="flex items-center gap-2.5">
                  {quickViewProduct.colors.map((c, idx) => (
                    <button
                      key={c.name}
                      type="button"
                      onClick={() => setSelectedColorIdx(idx)}
                      aria-label={`Select color ${c.name}`}
                      className={`w-6 h-6 rounded-full border cursor-pointer ${
                        selectedColorIdx === idx
                          ? 'border-[var(--g-text)] ring-1 ring-[var(--g-text)] ring-offset-2 ring-offset-[var(--g-canvas)]'
                          : 'border-[var(--g-border)]'
                      }`}
                      style={{ backgroundColor: c.hex }}
                    />
                  ))}
                </div>
              </div>

              {/* Size */}
              <div>
                <p className="text-xs uppercase tracking-[0.16em] text-[var(--g-text-secondary)] mb-2.5">
                  {t.usSize}: <span className="text-[var(--g-text)]">{selectedSize}</span>
                </p>
                <div className="grid grid-cols-6 gap-2">
                  {quickViewProduct.sizes.map((size) => {
                    const available = (quickViewProduct.stockBySize[size] ?? 0) > 0;
                    return (
                      <button
                        key={size}
                        type="button"
                        disabled={!available}
                        onClick={() => setSelectedSize(size)}
                        className={`py-2 text-xs tracking-[0.12em] border transition-colors ${
                          selectedSize === size
                            ? 'bg-[var(--g-accent)] text-[var(--g-accent-text)] border-[var(--g-accent)]'
                            : available
                            ? 'border-[var(--g-border)] text-[var(--g-text)] hover:border-[var(--g-text)] cursor-pointer'
                            : 'border-[var(--g-border)] text-[var(--g-text-muted)] line-through opacity-50 cursor-not-allowed'
                        }`}
                      >
                        {size}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="mt-8 space-y-3">
              <div className="flex gap-3">
                <button
                  type="button"
                  disabled={!inStock}
                  onClick={() => {
                    addToCart(quickViewProduct, selectedSize, activeColor, 1);
                    setQuickViewProduct(null);
                  }}
                  className="flex-1 py-3.5 bg-[var(--g-accent)] text-[var(--g-accent-text)] text-xs uppercase tracking-[0.2em] hover:opacity-90 disabled:opacity-40 transition-opacity cursor-pointer"
                >
                  {inStock ? t.addToBag : t.outOfStock}
                </button>
                <button
                  type="button"
                  onClick={() => toggleWishlist(quickViewProduct.id)}
                  aria-label="Toggle wishlist"
                  className="w-12 border border-[var(--g-border)] flex items-center justify-center hover:border-[var(--g-text)] transition-colors cursor-pointer"
                >
                  <Heart
                    className="w-4 h-4"
                    strokeWidth={1.4}
                    fill={wishlisted ? 'currentColor' : 'none'}
                  />
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  const slug = quickViewProduct.slug;
                  setQuickViewProduct(null);
                  navigate(`/products/${slug}`);
                }}
                className="w-full py-2 text-xs uppercase tracking-[0.16em] text-[var(--g-text-secondary)] hover:text-[var(--g-text)] underline underline-offset-4 cursor-pointer"
              >
                {t.viewFullDetails}
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
