import { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowLeftRight, Eye, Heart } from 'lucide-react';
import type { Product, SizeCode } from '../types';
import { useStore } from '../context/StoreContext';
import { EditorialImage } from './EditorialImage';
import { getGlobalUiString, getUiText, localizeCategory, localizeColor, localizeProduct } from '../i18n';

interface ProductCardProps {
  product: Product;
  index?: number;
}

export function ProductCard({ product, index = 0 }: ProductCardProps) {
  const {
    navigate,
    isWishlisted,
    toggleWishlist,
    compareIds,
    toggleCompare,
    addToCart,
    setQuickViewProduct,
    lang,
    formatPrice,
  } = useStore();
  const t = getUiText(lang).product;
  const localized = localizeProduct(product, lang);
  const [hovered, setHovered] = useState(false);
  const [selectedColorIdx, setSelectedColorIdx] = useState(0);
  const [sizePickerOpen, setSizePickerOpen] = useState(false);
  const prefersReduced = useReducedMotion();

  const wishlisted = isWishlisted(product.id);
  const compared = compareIds.includes(product.id);
  const activeColor = product.colors[selectedColorIdx]?.name || product.colors[0]?.name || 'Default';
  const defaultSize: SizeCode = product.sizes.includes('S') ? 'S' : product.sizes[0] || 'M';
  const primaryImage = product.images[0] || '';
  const focal = product.imageFocalPoints?.[primaryImage] || 'center';

  return (
    <motion.article
      initial={prefersReduced ? undefined : { opacity: 0, y: 16 }}
      whileInView={prefersReduced ? undefined : { opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration: 0.5, delay: Math.min(index * 0.06, 0.24), ease: [0.16, 1, 0.3, 1] }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => {
        setHovered(false);
        setSizePickerOpen(false);
      }}
      className="group flex flex-col"
    >
      {/* Image Stage */}
      <div
        className="relative overflow-hidden bg-[var(--g-surface)]"
        style={{ borderRadius: 'var(--g-card-radius)' }}
      >
        <a
          href={`/products/${product.slug}`}
          onClick={(e) => {
            e.preventDefault();
            navigate(`/products/${product.slug}`);
          }}
          className="block"
        >
          <EditorialImage
            src={primaryImage}
            secondarySrc={product.images[1]}
            alt={localized.name}
            hovered={hovered}
            focalPoint={focal}
            aspectClassName="aspect-[3/4]"
          />
        </a>

        {/* Top Row: Subtle label + Wishlist & Compare toggles */}
        <div className="absolute top-3 left-3 right-3 flex items-start justify-between pointer-events-none">
          {product.isNewArrival ? (
            <span className="text-[10px] uppercase tracking-[0.2em] text-[var(--g-text)] bg-[var(--g-canvas)]/90 px-2 py-0.5 border border-[var(--g-border)]">
              {t.newArrivalBadge}
            </span>
          ) : (
            <span />
          )}

          <div className="pointer-events-auto flex flex-col gap-1.5">
            <motion.button
              type="button"
              whileTap={prefersReduced ? undefined : { scale: 0.86 }}
              onClick={(e) => {
                e.stopPropagation();
                toggleWishlist(product.id);
              }}
              aria-label={wishlisted ? `Remove ${localized.name} from wishlist` : `Save ${localized.name} to wishlist`}
              className="w-9 h-9 flex items-center justify-center bg-[var(--g-canvas)]/90 hover:bg-[var(--g-canvas)] text-[var(--g-text)] border border-[var(--g-border)] transition-colors cursor-pointer"
            >
              <Heart
                className="w-4 h-4"
                strokeWidth={1.4}
                fill={wishlisted ? 'currentColor' : 'none'}
              />
            </motion.button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                toggleCompare(product.id);
              }}
              aria-label={getGlobalUiString(lang, 'compare')}
              title={getGlobalUiString(lang, 'compare')}
              className={`w-9 h-9 flex items-center justify-center border transition-colors cursor-pointer ${
                compared
                  ? 'bg-[var(--g-accent)] text-[var(--g-accent-text)] border-[var(--g-accent)]'
                  : 'bg-[var(--g-canvas)]/90 hover:bg-[var(--g-canvas)] text-[var(--g-text)] border-[var(--g-border)]'
              }`}
            >
              <ArrowLeftRight className="w-3.5 h-3.5" strokeWidth={1.4} />
            </button>
          </div>
        </div>

        {/* Bottom Hover Action Bar */}
        <div
          className={`absolute inset-x-0 bottom-0 p-3 transition-all duration-300 ${
            hovered || sizePickerOpen
              ? 'opacity-100 translate-y-0'
              : 'opacity-0 translate-y-2 pointer-events-none md:pointer-events-none'
          }`}
        >
          {sizePickerOpen ? (
            <div className="bg-[var(--g-canvas)]/95 backdrop-blur-sm p-2.5 border border-[var(--g-border)]">
              <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--g-text-secondary)] mb-2 text-center">
                {t.selectSize}
              </p>
              <div className="grid grid-cols-3 gap-1.5">
                {product.sizes.map((size) => {
                  const inStock = (product.stockBySize[size] ?? 0) > 0;
                  return (
                    <button
                      key={size}
                      type="button"
                      disabled={!inStock}
                      onClick={(e) => {
                        e.stopPropagation();
                        addToCart(product, size, activeColor, 1);
                        setSizePickerOpen(false);
                      }}
                      className={`py-1.5 text-[11px] tracking-[0.12em] border transition-colors ${
                        inStock
                          ? 'border-[var(--g-border)] text-[var(--g-text)] hover:bg-[var(--g-accent)] hover:text-[var(--g-accent-text)] cursor-pointer'
                          : 'border-[var(--g-border)] text-[var(--g-text-muted)] line-through opacity-50 cursor-not-allowed'
                      }`}
                    >
                      {size}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-5 gap-1.5">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (product.sizes.length > 1) {
                    setSizePickerOpen(true);
                  } else {
                    addToCart(product, defaultSize, activeColor, 1);
                  }
                }}
                className="col-span-4 py-2.5 bg-[var(--g-accent)] hover:opacity-90 text-[var(--g-accent-text)] text-[11px] uppercase tracking-[0.16em] transition-opacity cursor-pointer whitespace-nowrap"
              >
                {t.quickAdd}
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setQuickViewProduct(product);
                }}
                aria-label={`Quick view ${localized.name}`}
                className="col-span-1 py-2.5 bg-[var(--g-canvas)]/95 hover:bg-[var(--g-canvas)] text-[var(--g-text)] border border-[var(--g-border)] flex items-center justify-center transition-colors cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" strokeWidth={1.5} />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Product Metadata */}
      <div className="pt-3.5 flex flex-col flex-1">
        <div className="flex items-start justify-between gap-3">
          <a
            href={`/products/${product.slug}`}
            onClick={(e) => {
              e.preventDefault();
              navigate(`/products/${product.slug}`);
            }}
            className="text-sm font-medium text-[var(--g-text)] hover:opacity-75 transition-opacity leading-snug"
          >
            {localized.name}
          </a>
          <div className="text-right shrink-0">
            <span className="text-sm text-[var(--g-text)] tabular-nums">
              {formatPrice(product.price)}
            </span>
            {product.compareAtPrice && product.compareAtPrice > product.price && (
              <span className="block text-[11px] text-[var(--g-text-muted)] line-through tabular-nums">
                {formatPrice(product.compareAtPrice)}
              </span>
            )}
          </div>
        </div>

        <div className="mt-1 flex items-center justify-between gap-2">
          <span className="text-[11px] text-[var(--g-text-muted)]">
            {localizeCategory(product.category, lang)} · {localizeColor(activeColor, lang)}
          </span>

          {/* Color Swatches */}
          {product.colors.length > 1 && (
            <div className="flex items-center gap-1.5" role="group" aria-label="Available colors">
              {product.colors.map((c, i) => (
                <button
                  key={c.name}
                  type="button"
                  onClick={() => setSelectedColorIdx(i)}
                  aria-label={`Select color ${c.name}`}
                  title={c.name}
                  className={`w-3.5 h-3.5 rounded-full border transition-transform cursor-pointer ${
                    selectedColorIdx === i
                      ? 'border-[var(--g-text)] scale-110 ring-1 ring-[var(--g-text)] ring-offset-1 ring-offset-[var(--g-canvas)]'
                      : 'border-[var(--g-border)] hover:scale-105'
                  }`}
                  style={{ backgroundColor: c.hex }}
                />
              ))}
            </div>
          )}
        </div>

        {/* Mobile Quick Actions */}
        <div className="mt-2.5 flex items-center gap-2 md:hidden">
          <button
            type="button"
            onClick={() => setQuickViewProduct(product)}
            className="flex-1 py-2 border border-[var(--g-border)] text-[11px] uppercase tracking-[0.14em] text-[var(--g-text)]"
          >
            {t.quickView}
          </button>
          <button
            type="button"
            onClick={() => addToCart(product, defaultSize, activeColor, 1)}
            className="flex-1 py-2 bg-[var(--g-accent)] text-[var(--g-accent-text)] text-[11px] uppercase tracking-[0.14em]"
          >
            {t.quickAdd}
          </button>
        </div>
      </div>
    </motion.article>
  );
}
