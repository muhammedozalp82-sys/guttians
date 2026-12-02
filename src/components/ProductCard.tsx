import { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Eye, Heart } from 'lucide-react';
import type { Product, SizeCode } from '../types';
import { useStore } from '../context/StoreContext';
import { EditorialImage, formatUSD } from './EditorialImage';
import { localizeCategory, UI_TEXT } from '../i18n';

interface ProductCardProps {
  product: Product;
  index?: number;
}

export function ProductCard({ product, index = 0 }: ProductCardProps) {
  const { navigate, isWishlisted, toggleWishlist, addToCart, setQuickViewProduct, lang } = useStore();
  const t = UI_TEXT[lang].product;
  const [hovered, setHovered] = useState(false);
  const [selectedColorIdx, setSelectedColorIdx] = useState(0);
  const [sizePickerOpen, setSizePickerOpen] = useState(false);
  const prefersReduced = useReducedMotion();

  const wishlisted = isWishlisted(product.id);
  const activeColor = product.colors[selectedColorIdx]?.name || product.colors[0]?.name || 'Default';
  const defaultSize: SizeCode = product.sizes.includes('S') ? 'S' : product.sizes[0] || 'M';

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
      <div className="relative overflow-hidden bg-[#E8E1D7]">
        <a
          href={`/products/${product.slug}`}
          onClick={(e) => {
            e.preventDefault();
            navigate(`/products/${product.slug}`);
          }}
          className="block"
        >
          <EditorialImage
            src={product.images[0]}
            secondarySrc={product.images[1]}
            alt={product.name}
            hovered={hovered}
            aspectClassName="aspect-[3/4]"
          />
        </a>

        {/* Top Row: Subtle unboxed label + Wishlist toggle */}
        <div className="absolute top-3 left-3 right-3 flex items-start justify-between pointer-events-none">
          {product.isNewArrival ? (
            <span className="text-[10px] uppercase tracking-[0.2em] text-[#171717] bg-[#F5F2EC]/90 px-2 py-0.5">
              {t.newArrivalBadge}
            </span>
          ) : (
            <span />
          )}

          <motion.button
            type="button"
            whileTap={prefersReduced ? undefined : { scale: 0.86 }}
            onClick={(e) => {
              e.stopPropagation();
              toggleWishlist(product.id);
            }}
            aria-label={wishlisted ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
            className="pointer-events-auto w-9 h-9 flex items-center justify-center bg-[#F5F2EC]/85 hover:bg-[#F5F2EC] text-[#171717] transition-colors cursor-pointer"
          >
            <Heart
              className="w-4 h-4"
              strokeWidth={1.4}
              fill={wishlisted ? '#171717' : 'none'}
            />
          </motion.button>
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
            <div className="bg-[#F5F2EC]/95 backdrop-blur-sm p-2.5 border border-[#171717]/10">
              <p className="text-[10px] uppercase tracking-[0.16em] text-[#34312E] mb-2 text-center">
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
                          ? 'border-[#171717]/20 text-[#171717] hover:bg-[#171717] hover:text-[#F5F2EC] cursor-pointer'
                          : 'border-[#171717]/10 text-[#34312E]/30 line-through cursor-not-allowed'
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
                className="col-span-4 py-2.5 bg-[#171717]/95 hover:bg-[#171717] text-[#F5F2EC] text-[11px] uppercase tracking-[0.16em] transition-colors cursor-pointer whitespace-nowrap"
              >
                {t.quickAdd}
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setQuickViewProduct(product);
                }}
                aria-label={`Quick view ${product.name}`}
                className="col-span-1 py-2.5 bg-[#F5F2EC]/95 hover:bg-[#FFFFFF] text-[#171717] flex items-center justify-center transition-colors cursor-pointer"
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
            className="text-sm font-medium text-[#171717] hover:opacity-75 transition-opacity leading-snug"
          >
            {product.name}
          </a>
          <span className="text-sm text-[#34312E] tabular-nums shrink-0">
            {formatUSD(product.price)}
          </span>
        </div>

        <div className="mt-1 flex items-center justify-between gap-2">
          <span className="text-[11px] text-[#34312E]/70">
            {localizeCategory(product.category, lang)} · {activeColor}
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
                      ? 'border-[#171717] scale-110 ring-1 ring-[#171717] ring-offset-1 ring-offset-[#F5F2EC]'
                      : 'border-[#34312E]/30 hover:scale-105'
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
            className="flex-1 py-2 border border-[#171717]/25 text-[11px] uppercase tracking-[0.14em] text-[#171717]"
          >
            {t.quickView}
          </button>
          <button
            type="button"
            onClick={() => addToCart(product, defaultSize, activeColor, 1)}
            className="flex-1 py-2 bg-[#171717] text-[#F5F2EC] text-[11px] uppercase tracking-[0.14em]"
          >
            {t.quickAdd}
          </button>
        </div>
      </div>
    </motion.article>
  );
}
