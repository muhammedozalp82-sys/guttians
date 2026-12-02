import { useEffect, useMemo, useState } from 'react';
import { ChevronDown, Heart, Maximize2, Minus, Plus, Ruler, X } from 'lucide-react';
import type { SizeCode } from '../types';
import { useStore } from '../context/StoreContext';
import { EditorialImage, formatUSD } from '../components/EditorialImage';
import { ProductCard } from '../components/ProductCard';

export function ProductDetailPage({ slug }: { slug: string }) {
  const {
    products,
    addToCart,
    toggleWishlist,
    isWishlisted,
    recentlyViewed,
    recordRecentlyViewed,
    navigate,
  } = useStore();

  const product = useMemo(() => products.find((p) => p.slug === slug), [products, slug]);

  const [activeImg, setActiveImg] = useState(0);
  const [selectedColorIdx, setSelectedColorIdx] = useState(0);
  const [selectedSize, setSelectedSize] = useState<SizeCode>('S');
  const [quantity, setQuantity] = useState(1);
  const [zoomed, setZoomed] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);
  const [openAccordion, setOpenAccordion] = useState<string>('description');

  useEffect(() => {
    if (product) {
      recordRecentlyViewed(product.id);
      const firstAvail =
        product.sizes.find((s) => (product.stockBySize[s] ?? 0) > 0) || product.sizes[0] || 'S';
      setSelectedSize(firstAvail);
      setSelectedColorIdx(0);
      setActiveImg(0);
      setQuantity(1);
    }
  }, [product, recordRecentlyViewed]);

  // Inject Product JSON-LD structured data
  useEffect(() => {
    if (!product) return;
    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.id = 'guttians-product-jsonld';
    script.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: product.name,
      description: product.description,
      image: product.images.map((img) =>
        img.startsWith('http') ? img : window.location.origin + img
      ),
      brand: {
        '@type': 'Brand',
        name: 'GUTTIANS',
      },
      offers: {
        '@type': 'Offer',
        priceCurrency: 'USD',
        price: product.price,
        availability:
          product.totalStock > 0
            ? 'https://schema.org/InStock'
            : 'https://schema.org/OutOfStock',
        url: window.location.href,
      },
    });
    const prev = document.getElementById('guttians-product-jsonld');
    if (prev) prev.remove();
    document.head.appendChild(script);
    return () => {
      script.remove();
    };
  }, [product]);

  if (!product) {
    return (
      <div className="pt-32 pb-28 text-center px-6">
        <h1 className="font-editorial text-4xl text-[#171717] mb-3">Piece Not Found</h1>
        <p className="text-sm text-[#34312E]/75 mb-8">
          This garment may have moved to another seasonal archive.
        </p>
        <button
          type="button"
          onClick={() => navigate('/collections')}
          className="px-7 py-3 bg-[#171717] text-[#F5F2EC] text-xs uppercase tracking-[0.2em] cursor-pointer"
        >
          Browse Collections
        </button>
      </div>
    );
  }

  const wishlisted = isWishlisted(product.id);
  const activeColor = product.colors[selectedColorIdx]?.name || 'Default';
  const stockForSize = product.stockBySize[selectedSize] ?? 0;

  const related = products
    .filter((p) => p.id !== product.id && (p.category === product.category || p.collection === product.collection))
    .slice(0, 4);

  const recentProducts = recentlyViewed
    .filter((id) => id !== product.id)
    .map((id) => products.find((p) => p.id === id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p))
    .slice(0, 4);

  const detailSections = [
    { key: 'description', title: 'Description', content: product.description },
    { key: 'composition', title: 'Details & Composition', content: product.composition },
    {
      key: 'fit',
      title: 'Size & Fit',
      content: `${product.modelMeasurements} ${product.garmentMeasurements}`.trim(),
    },
    {
      key: 'shipping',
      title: 'Shipping & Returns',
      content:
        'Dispatched within the United States with standard ground or express two-day options selectable at checkout. Unworn garments with original tags may be returned per our Returns & Exchanges guidelines.',
    },
    { key: 'care', title: 'Care Instructions', content: product.careInstructions },
  ];

  return (
    <div className="pt-20 md:pt-24 bg-[#F5F2EC] text-[#34312E]">
      {/* Breadcrumb */}
      <div className="max-w-[1440px] mx-auto px-5 md:px-10 py-4 text-xs text-[#34312E]/70 flex items-center gap-2">
        <button type="button" onClick={() => navigate('/')} className="hover:text-[#171717] cursor-pointer">
          Home
        </button>
        <span aria-hidden="true">/</span>
        <button
          type="button"
          onClick={() => navigate(`/collections?category=${encodeURIComponent(product.category)}`)}
          className="hover:text-[#171717] cursor-pointer"
        >
          {product.category}
        </button>
        <span aria-hidden="true">/</span>
        <span className="text-[#171717] truncate">{product.name}</span>
      </div>

      {/* Main Split Gallery + Purchase Module */}
      <div className="max-w-[1440px] mx-auto px-5 md:px-10 pb-20 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
        {/* Left Gallery */}
        <div className="lg:col-span-7 flex flex-col-reverse md:flex-row gap-4">
          {product.images.length > 1 && (
            <div className="flex md:flex-col gap-3 md:w-20 shrink-0">
              {product.images.map((img, i) => (
                <button
                  key={`${img}_${i}`}
                  type="button"
                  onClick={() => setActiveImg(i)}
                  className={`w-16 md:w-full border transition-all cursor-pointer ${
                    activeImg === i
                      ? 'border-[#171717]'
                      : 'border-transparent opacity-60 hover:opacity-100'
                  }`}
                >
                  <EditorialImage
                    src={img}
                    alt={`${product.name} view ${i + 1}`}
                    aspectClassName="aspect-[3/4]"
                  />
                </button>
              ))}
            </div>
          )}

          <div className="flex-1 relative group overflow-hidden bg-[#E8E1D7]">
            <div
              onClick={() => setZoomed((z) => !z)}
              className={`cursor-zoom-in transition-transform duration-500 ${
                zoomed ? 'scale-150 cursor-zoom-out' : 'scale-100'
              }`}
            >
              <EditorialImage
                src={product.images[activeImg] || product.images[0]}
                alt={product.name}
                aspectClassName="aspect-[3/4]"
                priority
              />
            </div>

            <button
              type="button"
              onClick={() => setLightboxOpen(true)}
              aria-label="Open full-screen image viewer"
              className="absolute bottom-4 right-4 w-10 h-10 bg-[#F5F2EC]/90 hover:bg-white text-[#171717] flex items-center justify-center transition-colors cursor-pointer"
            >
              <Maximize2 className="w-4 h-4" strokeWidth={1.4} />
            </button>
          </div>
        </div>

        {/* Right Sticky Purchase Module */}
        <div className="lg:col-span-5 lg:sticky lg:top-28 space-y-6">
          <div>
            <p className="text-[11px] uppercase tracking-[0.22em] text-[#A99A88]">
              {product.collection} · {product.category}
            </p>
            <h1 className="mt-2 font-editorial text-3xl sm:text-4xl text-[#171717] leading-tight">
              {product.name}
            </h1>
            <p className="mt-3 text-xl text-[#171717] tabular-nums">
              {formatUSD(product.price)}
            </p>
          </div>

          <p className="text-sm text-[#34312E] leading-relaxed">{product.description}</p>

          {/* Color Selector */}
          <div>
            <p className="text-xs uppercase tracking-[0.16em] text-[#34312E] mb-2.5">
              Color: <span className="text-[#171717] font-medium">{activeColor}</span>
            </p>
            <div className="flex items-center gap-3">
              {product.colors.map((c, idx) => (
                <button
                  key={c.name}
                  type="button"
                  onClick={() => setSelectedColorIdx(idx)}
                  aria-label={`Select color ${c.name}`}
                  className={`w-7 h-7 rounded-full border transition-transform cursor-pointer ${
                    selectedColorIdx === idx
                      ? 'border-[#171717] ring-1 ring-[#171717] ring-offset-2 ring-offset-[#F5F2EC] scale-105'
                      : 'border-[#34312E]/30 hover:scale-105'
                  }`}
                  style={{ backgroundColor: c.hex }}
                />
              ))}
            </div>
          </div>

          {/* Size Selector */}
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <p className="text-xs uppercase tracking-[0.16em] text-[#34312E]">
                US Size: <span className="text-[#171717] font-medium">{selectedSize}</span>
              </p>
              <button
                type="button"
                onClick={() => setSizeGuideOpen(true)}
                className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.14em] text-[#34312E] hover:text-[#171717] underline underline-offset-4 cursor-pointer"
              >
                <Ruler className="w-3.5 h-3.5" />
                <span>Size Guide</span>
              </button>
            </div>

            <div className="grid grid-cols-6 gap-2">
              {product.sizes.map((size) => {
                const avail = (product.stockBySize[size] ?? 0) > 0;
                return (
                  <button
                    key={size}
                    type="button"
                    disabled={!avail}
                    onClick={() => setSelectedSize(size)}
                    className={`py-2.5 text-xs tracking-[0.12em] border transition-colors ${
                      selectedSize === size
                        ? 'bg-[#171717] text-[#F5F2EC] border-[#171717]'
                        : avail
                        ? 'border-[#171717]/20 text-[#171717] hover:border-[#171717] cursor-pointer'
                        : 'border-[#171717]/10 text-[#34312E]/30 line-through cursor-not-allowed'
                    }`}
                  >
                    {size}
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-xs text-[#34312E]/70 tabular-nums">
              {stockForSize > 0
                ? stockForSize <= 3
                  ? `Only ${stockForSize} remaining in size ${selectedSize}`
                  : `In stock — ready for dispatch`
                : `Size ${selectedSize} currently unavailable`}
            </p>
          </div>

          {/* Quantity + Add to Bag */}
          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <div className="inline-flex items-center justify-between border border-[#171717]/25 px-2 h-12 sm:w-32">
              <button
                type="button"
                aria-label="Decrease quantity"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="p-2 cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="text-sm tabular-nums">{quantity}</span>
              <button
                type="button"
                aria-label="Increase quantity"
                onClick={() => setQuantity((q) => Math.min(Math.max(1, stockForSize), q + 1))}
                className="p-2 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              type="button"
              disabled={stockForSize <= 0}
              onClick={() => addToCart(product, selectedSize, activeColor, quantity)}
              className="flex-1 h-12 bg-[#171717] text-[#F5F2EC] text-xs uppercase tracking-[0.22em] hover:bg-[#34312E] disabled:opacity-40 transition-colors cursor-pointer"
            >
              {stockForSize > 0 ? 'Add to Bag' : 'Out of Stock'}
            </button>

            <button
              type="button"
              onClick={() => toggleWishlist(product.id)}
              aria-label="Save to wishlist"
              className="w-12 h-12 border border-[#171717]/25 flex items-center justify-center hover:border-[#171717] transition-colors cursor-pointer shrink-0"
            >
              <Heart className="w-4 h-4" strokeWidth={1.4} fill={wishlisted ? '#171717' : 'none'} />
            </button>
          </div>

          {/* Accordions */}
          <div className="pt-4 border-t border-[#171717]/15 divide-y divide-[#171717]/10">
            {detailSections.map((sec) => {
              const isOpen = openAccordion === sec.key;
              return (
                <div key={sec.key} className="py-3.5">
                  <button
                    type="button"
                    onClick={() => setOpenAccordion(isOpen ? '' : sec.key)}
                    className="w-full flex items-center justify-between text-xs uppercase tracking-[0.18em] text-[#171717] cursor-pointer"
                  >
                    <span>{sec.title}</span>
                    <ChevronDown
                      className={`w-4 h-4 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
                    />
                  </button>
                  {isOpen && (
                    <p className="mt-3 text-sm text-[#34312E]/85 leading-relaxed">
                      {sec.content}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* You May Also Like */}
      {related.length > 0 && (
        <section className="border-t border-[#171717]/10 max-w-[1440px] mx-auto px-5 md:px-10 py-16 md:py-24">
          <h2 className="font-editorial text-3xl md:text-4xl text-[#171717] mb-10">
            YOU MAY ALSO LIKE
          </h2>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
            {related.map((p, idx) => (
              <ProductCard key={p.id} product={p} index={idx} />
            ))}
          </div>
        </section>
      )}

      {/* Recently Viewed */}
      {recentProducts.length > 0 && (
        <section className="border-t border-[#171717]/10 max-w-[1440px] mx-auto px-5 md:px-10 py-16">
          <h2 className="font-editorial text-3xl text-[#171717] mb-8">RECENTLY VIEWED</h2>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
            {recentProducts.map((p, idx) => (
              <ProductCard key={p.id} product={p} index={idx} />
            ))}
          </div>
        </section>
      )}

      {/* Full-Screen Lightbox Viewer */}
      {lightboxOpen && (
        <div className="fixed inset-0 z-50 bg-[#171717]/95 flex items-center justify-center p-6">
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            aria-label="Close full-screen viewer"
            className="absolute top-6 right-6 w-11 h-11 bg-[#F5F2EC] text-[#171717] flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={product.images[activeImg] || product.images[0]}
            alt={product.name}
            referrerPolicy="no-referrer"
            className="max-h-[88vh] max-w-[90vw] object-contain"
          />
        </div>
      )}

      {/* US Size Guide Modal */}
      {sizeGuideOpen && (
        <div className="fixed inset-0 z-50 bg-[#171717]/55 flex items-center justify-center p-4">
          <div className="bg-[#F5F2EC] text-[#171717] max-w-2xl w-full p-6 md:p-10 relative">
            <button
              type="button"
              onClick={() => setSizeGuideOpen(false)}
              aria-label="Close size guide"
              className="absolute top-5 right-5 p-2 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <p className="text-[11px] uppercase tracking-[0.2em] text-[#A99A88]">
              United States Women’s Sizing
            </p>
            <h3 className="font-editorial text-3xl mt-1 mb-6">GUTTIANS Size Guide</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse tabular-nums">
                <thead>
                  <tr className="border-b border-[#171717]/20 uppercase tracking-[0.14em] text-[#34312E]">
                    <th className="py-3 pr-4">Size</th>
                    <th className="py-3 pr-4">US</th>
                    <th className="py-3 pr-4">Bust (in)</th>
                    <th className="py-3 pr-4">Waist (in)</th>
                    <th className="py-3">Hip (in)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#171717]/10">
                  {[
                    ['XS', '0–2', '31.5–32.5', '24.5–25.5', '34.5–35.5'],
                    ['S', '4', '33.5', '26.5', '36.5'],
                    ['M', '6–8', '35–36', '28–29', '38–39'],
                    ['L', '10', '37.5', '30.5', '40.5'],
                    ['XL', '12–14', '39.5–41', '32.5–34', '42.5–44'],
                    ['XXL', '16', '43', '36', '46'],
                  ].map((row) => (
                    <tr key={row[0]}>
                      <td className="py-3 pr-4 font-medium">{row[0]}</td>
                      <td className="py-3 pr-4">{row[1]}</td>
                      <td className="py-3 pr-4">{row[2]}</td>
                      <td className="py-3 pr-4">{row[3]}</td>
                      <td className="py-3">{row[4]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-5 text-xs text-[#34312E]/80 leading-relaxed">
              {product.garmentMeasurements}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
