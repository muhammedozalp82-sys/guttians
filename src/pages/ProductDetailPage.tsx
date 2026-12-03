import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Bell,
  ChevronDown,
  Heart,
  Maximize2,
  Minus,
  Plus,
  Ruler,
  Star,
  X,
} from 'lucide-react';
import type { SizeCode } from '../types';
import { useStore } from '../context/StoreContext';
import { EditorialImage } from '../components/EditorialImage';
import { ProductCard } from '../components/ProductCard';
import {
  getGlobalUiString,
  getUiText,
  localizeCategory,
  localizeColor,
  localizeProduct,
} from '../i18n';

function sanitizeHtmlClient(raw: string): string {
  if (!raw) return '';
  return raw
    .replace(/<(script|style|object|embed|form|input|button|textarea|select|meta|link|base)[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<(script|style|object|embed|form|input|button|textarea|select|meta|link|base)[^>]*\/?>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/javascript:/gi, '');
}

export function ProductDetailPage({ slug }: { slug: string }) {
  const {
    products,
    reviews,
    refreshStore,
    addToCart,
    toggleWishlist,
    isWishlisted,
    compareIds,
    toggleCompare,
    recentlyViewed,
    recordRecentlyViewed,
    navigate,
    lang,
    countryCode,
    formatPrice,
    formatUSD,
    activeCurrency,
    showToast,
  } = useStore();
  const t = getUiText(lang).product;

  const rawProduct = useMemo(() => products.find((p) => p.slug === slug), [products, slug]);
  const product = useMemo(
    () => (rawProduct ? localizeProduct(rawProduct, lang) : undefined),
    [rawProduct, lang]
  );

  const [activeImg, setActiveImg] = useState(0);
  const [selectedColorIdx, setSelectedColorIdx] = useState(0);
  const [selectedSize, setSelectedSize] = useState<SizeCode>('S');
  const [quantity, setQuantity] = useState(1);
  const [zoomed, setZoomed] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);
  const [openAccordion, setOpenAccordion] = useState<string>('description');

  // Stock alert state
  const [alertEmail, setAlertEmail] = useState('');
  const [alertSubmitting, setAlertSubmitting] = useState(false);
  const [alertSent, setAlertSent] = useState(false);

  // Review state
  const [revName, setRevName] = useState('');
  const [revRating, setRevRating] = useState(5);
  const [revComment, setRevComment] = useState('');
  const [revSubmitting, setRevSubmitting] = useState(false);
  const [revFeedback, setRevFeedback] = useState('');

  useEffect(() => {
    if (rawProduct) {
      recordRecentlyViewed(rawProduct.id);
      const firstAvail =
        rawProduct.sizes.find((s) => (rawProduct.stockBySize[s] ?? 0) > 0) ||
        rawProduct.sizes[0] ||
        'S';
      setSelectedSize(firstAvail);
      setSelectedColorIdx(0);
      setActiveImg(0);
      setQuantity(1);
      setAlertSent(false);
    }
  }, [rawProduct, recordRecentlyViewed]);

  // Product JSON-LD structured data
  useEffect(() => {
    if (!product || !rawProduct) return;
    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.id = 'guttians-product-jsonld';
    script.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: product.name,
      description: product.description,
      sku: rawProduct.sku || rawProduct.id,
      image: rawProduct.images.map((img) =>
        img.startsWith('http') ? img : window.location.origin + img
      ),
      brand: {
        '@type': 'Brand',
        name: rawProduct.brand || 'GUTTIANS',
      },
      offers: {
        '@type': 'Offer',
        priceCurrency: 'USD',
        price: rawProduct.price,
        availability:
          rawProduct.totalStock > 0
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
  }, [product, rawProduct]);

  if (!rawProduct || !product) {
    return (
      <div className="pt-36 pb-28 text-center px-6 bg-[var(--g-canvas)] text-[var(--g-text)]">
        <h1 className="font-editorial text-4xl mb-3">{t.notFound}</h1>
        <p className="text-sm text-[var(--g-text-muted)] mb-8">{t.notFoundSub}</p>
        <button
          type="button"
          onClick={() => navigate('/collections')}
          className="px-7 py-3 bg-[var(--g-accent)] text-[var(--g-accent-text)] text-xs uppercase tracking-[0.2em] cursor-pointer"
        >
          {t.browseCollections}
        </button>
      </div>
    );
  }

  const wishlisted = isWishlisted(rawProduct.id);
  const compared = compareIds.includes(rawProduct.id);
  const activeColor = rawProduct.colors[selectedColorIdx]?.name || 'Default';
  const stockForSize = rawProduct.stockBySize[selectedSize] ?? 0;
  const activeImageSrc = rawProduct.images[activeImg] || rawProduct.images[0] || '';
  const focalPoint = rawProduct.imageFocalPoints?.[activeImageSrc] || 'center';

  const productReviews = reviews.filter((r) => r.productId === rawProduct.id && r.approved);
  const avgRating =
    productReviews.length > 0
      ? (productReviews.reduce((s, r) => s + r.rating, 0) / productReviews.length).toFixed(1)
      : null;

  const related = products
    .filter(
      (p) =>
        p.status === 'active' &&
        p.id !== rawProduct.id &&
        (p.category === rawProduct.category || p.collection === rawProduct.collection)
    )
    .slice(0, 4);

  const recentProducts = recentlyViewed
    .filter((id) => id !== rawProduct.id)
    .map((id) => products.find((p) => p.id === id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p))
    .slice(0, 4);

  const detailSections = [
    {
      key: 'description',
      title: t.description,
      html: rawProduct.descriptionHtml ? sanitizeHtmlClient(rawProduct.descriptionHtml) : '',
      content: product.description,
    },
    { key: 'composition', title: t.composition, content: product.composition },
    {
      key: 'fit',
      title: t.fit,
      content: `${rawProduct.modelMeasurements} ${rawProduct.garmentMeasurements}`.trim(),
    },
    {
      key: 'shipping',
      title: t.shippingReturns,
      content: t.shippingReturnsBody,
    },
    { key: 'care', title: t.care, content: product.careInstructions },
  ];

  const handleStockAlert = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!alertEmail.trim()) return;
    setAlertSubmitting(true);
    try {
      const res = await fetch('/api/stock-alerts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId: rawProduct.id,
          size: selectedSize,
          email: alertEmail.trim(),
          lang,
        }),
      });
      if (res.ok) {
        setAlertSent(true);
        setAlertEmail('');
        showToast(getGlobalUiString(lang, 'stockAlertSuccess'));
      }
    } finally {
      setAlertSubmitting(false);
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!revName.trim() || !revComment.trim()) return;
    setRevSubmitting(true);
    setRevFeedback('');
    try {
      const res = await fetch(`/api/products/${rawProduct.id}/reviews`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          authorName: revName.trim(),
          rating: revRating,
          comment: revComment.trim(),
          countryCode,
        }),
      });
      if (res.ok) {
        setRevName('');
        setRevComment('');
        setRevRating(5);
        setRevFeedback(
          lang === 'tr' ? 'Değerlendirmeniz eklendi.' : 'Thank you. Your review has been published.'
        );
        await refreshStore();
      } else {
        const d = (await res.json()) as { error?: string };
        setRevFeedback(d.error || 'Unable to submit review.');
      }
    } finally {
      setRevSubmitting(false);
    }
  };

  return (
    <div className="pt-28 md:pt-32 bg-[var(--g-canvas)] text-[var(--g-text)]">
      {/* Breadcrumb */}
      <div className="max-w-[1440px] mx-auto px-5 md:px-10 py-4 text-xs text-[var(--g-text-muted)] flex items-center gap-2">
        <button type="button" onClick={() => navigate('/')} className="hover:text-[var(--g-text)] cursor-pointer">
          {t.home}
        </button>
        <span aria-hidden="true">/</span>
        <button
          type="button"
          onClick={() => navigate(`/collections?category=${encodeURIComponent(rawProduct.category)}`)}
          className="hover:text-[var(--g-text)] cursor-pointer"
        >
          {localizeCategory(rawProduct.category, lang)}
        </button>
        <span aria-hidden="true">/</span>
        <span className="text-[var(--g-text)] truncate">{product.name}</span>
      </div>

      {/* Main Split Gallery + Purchase Module */}
      <div className="max-w-[1440px] mx-auto px-5 md:px-10 pb-20 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
        {/* Left Gallery */}
        <div className="lg:col-span-7 flex flex-col-reverse md:flex-row gap-4">
          {rawProduct.images.length > 1 && (
            <div className="flex md:flex-col gap-3 md:w-20 shrink-0 overflow-x-auto">
              {rawProduct.images.map((img, i) => (
                <button
                  key={`${img}_${i}`}
                  type="button"
                  onClick={() => setActiveImg(i)}
                  className={`w-16 md:w-full shrink-0 border transition-all cursor-pointer ${
                    activeImg === i
                      ? 'border-[var(--g-text)]'
                      : 'border-transparent opacity-60 hover:opacity-100'
                  }`}
                >
                  <EditorialImage
                    src={img}
                    alt={`${product.name} view ${i + 1}`}
                    focalPoint={rawProduct.imageFocalPoints?.[img] || 'center'}
                    aspectClassName="aspect-[3/4]"
                  />
                </button>
              ))}
            </div>
          )}

          <div className="flex-1 relative group overflow-hidden bg-[var(--g-surface)]">
            <div
              onClick={() => setZoomed((z) => !z)}
              className={`cursor-zoom-in transition-transform duration-500 ${
                zoomed ? 'scale-150 cursor-zoom-out' : 'scale-100'
              }`}
            >
              <EditorialImage
                src={activeImageSrc}
                alt={product.name}
                focalPoint={focalPoint}
                aspectClassName="aspect-[3/4]"
                priority
              />
            </div>

            <button
              type="button"
              onClick={() => setLightboxOpen(true)}
              aria-label={t.openViewer}
              className="absolute bottom-4 right-4 w-10 h-10 bg-[var(--g-canvas)]/90 hover:bg-[var(--g-canvas)] text-[var(--g-text)] border border-[var(--g-border)] flex items-center justify-center transition-colors cursor-pointer"
            >
              <Maximize2 className="w-4 h-4" strokeWidth={1.4} />
            </button>
          </div>
        </div>

        {/* Right Sticky Purchase Module */}
        <div className="lg:col-span-5 lg:sticky lg:top-28 space-y-6">
          <div>
            <p className="text-[11px] uppercase tracking-[0.22em] text-[var(--g-text-muted)]">
              {rawProduct.collection} · {localizeCategory(rawProduct.category, lang)}
            </p>
            <h1 className="mt-2 font-editorial text-3xl sm:text-4xl text-[var(--g-text)] leading-tight">
              {product.name}
            </h1>
            <div className="mt-3 flex flex-wrap items-baseline gap-3">
              <p className="text-xl text-[var(--g-text)] tabular-nums">
                {formatPrice(rawProduct.price)}
              </p>
              {rawProduct.compareAtPrice && rawProduct.compareAtPrice > rawProduct.price && (
                <span className="text-sm text-[var(--g-text-muted)] line-through tabular-nums">
                  {formatPrice(rawProduct.compareAtPrice)}
                </span>
              )}
              {activeCurrency !== 'USD' && (
                <span className="text-xs text-[var(--g-text-muted)] tabular-nums">
                  ({formatUSD(rawProduct.price)} USD)
                </span>
              )}
            </div>
            {avgRating && (
              <p className="mt-1.5 text-xs text-[var(--g-text-secondary)] flex items-center gap-1.5">
                <Star className="w-3.5 h-3.5 fill-current" />
                <span>
                  {avgRating} / 5 ({productReviews.length})
                </span>
              </p>
            )}
          </div>

          <p className="text-sm text-[var(--g-text-secondary)] leading-relaxed">{product.description}</p>

          {/* Color Selector */}
          <div>
            <p className="text-xs uppercase tracking-[0.16em] text-[var(--g-text-secondary)] mb-2.5">
              {t.color}: <span className="text-[var(--g-text)] font-medium">{localizeColor(activeColor, lang)}</span>
            </p>
            <div className="flex items-center gap-3">
              {rawProduct.colors.map((c, idx) => (
                <button
                  key={c.name}
                  type="button"
                  onClick={() => setSelectedColorIdx(idx)}
                  aria-label={`Select color ${c.name}`}
                  className={`w-7 h-7 rounded-full border transition-transform cursor-pointer ${
                    selectedColorIdx === idx
                      ? 'border-[var(--g-text)] ring-1 ring-[var(--g-text)] ring-offset-2 ring-offset-[var(--g-canvas)] scale-105'
                      : 'border-[var(--g-border)] hover:scale-105'
                  }`}
                  style={{ backgroundColor: c.hex }}
                />
              ))}
            </div>
          </div>

          {/* Size Selector */}
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <p className="text-xs uppercase tracking-[0.16em] text-[var(--g-text-secondary)]">
                {t.usSize}: <span className="text-[var(--g-text)] font-medium">{selectedSize}</span>
              </p>
              <button
                type="button"
                onClick={() => setSizeGuideOpen(true)}
                className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.14em] text-[var(--g-text-secondary)] hover:text-[var(--g-text)] underline underline-offset-4 cursor-pointer"
              >
                <Ruler className="w-3.5 h-3.5" />
                <span>{t.sizeGuide}</span>
              </button>
            </div>

            <div className="grid grid-cols-6 gap-2">
              {rawProduct.sizes.map((size) => {
                const avail = (rawProduct.stockBySize[size] ?? 0) > 0;
                return (
                  <button
                    key={size}
                    type="button"
                    onClick={() => setSelectedSize(size)}
                    className={`py-2.5 text-xs tracking-[0.12em] border transition-colors cursor-pointer ${
                      selectedSize === size
                        ? 'bg-[var(--g-accent)] text-[var(--g-accent-text)] border-[var(--g-accent)]'
                        : avail
                        ? 'border-[var(--g-border)] text-[var(--g-text)] hover:border-[var(--g-text)]'
                        : 'border-[var(--g-border)] text-[var(--g-text-muted)] line-through opacity-55'
                    }`}
                  >
                    {size}
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-xs text-[var(--g-text-muted)] tabular-nums">
              {stockForSize > 0
                ? stockForSize <= 3
                  ? t.onlyLeft(stockForSize, selectedSize)
                  : t.inStockReady
                : t.unavailableSize(selectedSize)}
            </p>
          </div>

          {/* Back in Stock Alert when size out of stock */}
          {stockForSize <= 0 && (
            <div className="p-4 border border-[var(--g-border)] bg-[var(--g-surface)] space-y-2.5">
              <p className="text-[11px] uppercase tracking-[0.16em] text-[var(--g-text)] flex items-center gap-2">
                <Bell className="w-3.5 h-3.5" />
                <span>
                  {getGlobalUiString(lang, 'notifyMeBackInStock')} ({selectedSize})
                </span>
              </p>
              {alertSent ? (
                <p className="text-xs text-[var(--g-text-secondary)]">
                  {getGlobalUiString(lang, 'stockAlertSuccess')}
                </p>
              ) : (
                <form onSubmit={handleStockAlert} className="flex gap-2">
                  <input
                    type="email"
                    required
                    value={alertEmail}
                    onChange={(e) => setAlertEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="flex-1 px-3 py-2 bg-[var(--g-canvas)] border border-[var(--g-border)] text-xs"
                  />
                  <button
                    type="submit"
                    disabled={alertSubmitting}
                    className="px-4 py-2 bg-[var(--g-accent)] text-[var(--g-accent-text)] text-[10px] uppercase tracking-[0.16em] cursor-pointer"
                  >
                    {lang === 'tr' ? 'Kaydet' : 'Notify Me'}
                  </button>
                </form>
              )}
            </div>
          )}

          {/* Quantity + Add to Bag + Wishlist + Compare */}
          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <div className="inline-flex items-center justify-between border border-[var(--g-border)] px-2 h-12 sm:w-32">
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
              onClick={() => addToCart(rawProduct, selectedSize, activeColor, quantity)}
              className="flex-1 h-12 bg-[var(--g-accent)] text-[var(--g-accent-text)] text-xs uppercase tracking-[0.22em] hover:opacity-90 disabled:opacity-40 transition-opacity cursor-pointer"
            >
              {stockForSize > 0 ? t.addToBag : t.outOfStock}
            </button>

            <button
              type="button"
              onClick={() => toggleWishlist(rawProduct.id)}
              aria-label="Save to wishlist"
              className="w-12 h-12 border border-[var(--g-border)] flex items-center justify-center hover:border-[var(--g-text)] transition-colors cursor-pointer shrink-0"
            >
              <Heart className="w-4 h-4" strokeWidth={1.4} fill={wishlisted ? 'currentColor' : 'none'} />
            </button>

            <button
              type="button"
              onClick={() => toggleCompare(rawProduct.id)}
              aria-label={getGlobalUiString(lang, 'compare')}
              title={getGlobalUiString(lang, 'compare')}
              className={`w-12 h-12 border flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                compared
                  ? 'bg-[var(--g-accent)] text-[var(--g-accent-text)] border-[var(--g-accent)]'
                  : 'border-[var(--g-border)] hover:border-[var(--g-text)]'
              }`}
            >
              <ArrowLeftRight className="w-4 h-4" strokeWidth={1.4} />
            </button>
          </div>

          {/* Accordions (Rich HTML Description + Composition + Fit + Shipping + Care) */}
          <div className="pt-4 border-t border-[var(--g-border)] divide-y divide-[var(--g-border)]">
            {detailSections.map((sec) => {
              const isOpen = openAccordion === sec.key;
              return (
                <div key={sec.key} className="py-3.5">
                  <button
                    type="button"
                    onClick={() => setOpenAccordion(isOpen ? '' : sec.key)}
                    className="w-full flex items-center justify-between text-xs uppercase tracking-[0.18em] text-[var(--g-text)] cursor-pointer"
                  >
                    <span>{sec.title}</span>
                    <ChevronDown
                      className={`w-4 h-4 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
                    />
                  </button>
                  {isOpen && (
                    sec.html ? (
                      <div
                        className="mt-3 text-sm text-[var(--g-text-secondary)] guttians-rich-html"
                        dangerouslySetInnerHTML={{ __html: sec.html }}
                      />
                    ) : (
                      <p className="mt-3 text-sm text-[var(--g-text-secondary)] leading-relaxed">
                        {sec.content}
                      </p>
                    )
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Reviews Section */}
      <section className="border-t border-[var(--g-border)] max-w-[1440px] mx-auto px-5 md:px-10 py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-5 space-y-4">
            <p className="text-[11px] uppercase tracking-[0.22em] text-[var(--g-text-muted)]">
              GUTTIANS Client Impressions
            </p>
            <h2 className="font-editorial text-3xl text-[var(--g-text)]">
              {getGlobalUiString(lang, 'reviewsTitle')}
            </h2>
            <form onSubmit={handleReviewSubmit} className="space-y-3 border border-[var(--g-border)] bg-[var(--g-surface)] p-5">
              <p className="text-xs uppercase tracking-[0.16em] font-medium">
                {getGlobalUiString(lang, 'writeReview')}
              </p>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  value={revName}
                  onChange={(e) => setRevName(e.target.value)}
                  placeholder={lang === 'tr' ? 'Adınız' : 'Your Name'}
                  className="px-3 py-2 bg-[var(--g-canvas)] border border-[var(--g-border)] text-xs"
                />
                <select
                  value={revRating}
                  onChange={(e) => setRevRating(Number(e.target.value))}
                  className="px-3 py-2 bg-[var(--g-canvas)] border border-[var(--g-border)] text-xs"
                >
                  {[5, 4, 3, 2, 1].map((n) => (
                    <option key={n} value={n}>
                      {'★'.repeat(n)} ({n}/5)
                    </option>
                  ))}
                </select>
              </div>
              <textarea
                rows={3}
                required
                value={revComment}
                onChange={(e) => setRevComment(e.target.value)}
                placeholder={lang === 'tr' ? 'Duruş, kumaş ve kalıp hakkındaki görüşünüz...' : 'Share your impression of drape, fabric, and fit...'}
                className="w-full px-3 py-2 bg-[var(--g-canvas)] border border-[var(--g-border)] text-xs"
              />
              {revFeedback && <p className="text-xs text-[var(--g-text)]">{revFeedback}</p>}
              <button
                type="submit"
                disabled={revSubmitting}
                className="px-5 py-2.5 bg-[var(--g-accent)] text-[var(--g-accent-text)] text-[11px] uppercase tracking-[0.16em] cursor-pointer"
              >
                {getGlobalUiString(lang, 'writeReview')}
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 space-y-4">
            {productReviews.length === 0 ? (
              <p className="text-sm text-[var(--g-text-muted)] py-8">
                {getGlobalUiString(lang, 'noReviewsYet')}
              </p>
            ) : (
              productReviews.map((r) => (
                <div key={r.id} className="p-5 border border-[var(--g-border)] bg-[var(--g-canvas)] space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium">{r.authorName}</span>
                      {r.countryCode && (
                        <span className="text-[10px] font-mono border border-[var(--g-border)] px-1.5 py-0.5">
                          {r.countryCode}
                        </span>
                      )}
                      {r.verifiedPurchase && (
                        <span className="text-[10px] uppercase tracking-[0.12em] text-[var(--g-text-muted)]">
                          · {getGlobalUiString(lang, 'verifiedPurchase')}
                        </span>
                      )}
                    </div>
                    <span className="text-xs">{'★'.repeat(r.rating)}</span>
                  </div>
                  <p className="text-sm text-[var(--g-text-secondary)] leading-relaxed">{r.comment}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      {/* You May Also Like */}
      {related.length > 0 && (
        <section className="border-t border-[var(--g-border)] max-w-[1440px] mx-auto px-5 md:px-10 py-16 md:py-24">
          <h2 className="font-editorial text-3xl md:text-4xl text-[var(--g-text)] mb-10">
            {t.youMayAlsoLike}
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
        <section className="border-t border-[var(--g-border)] max-w-[1440px] mx-auto px-5 md:px-10 py-16">
          <h2 className="font-editorial text-3xl text-[var(--g-text)] mb-8">{t.recentlyViewed}</h2>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
            {recentProducts.map((p, idx) => (
              <ProductCard key={p.id} product={p} index={idx} />
            ))}
          </div>
        </section>
      )}

      {/* Full-Screen Lightbox Viewer */}
      {lightboxOpen && (
        <div className="fixed inset-0 z-50 bg-black/95 flex items-center justify-center p-6">
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            aria-label={t.closeViewer}
            className="absolute top-6 right-6 w-11 h-11 bg-white text-[#0A0A0A] flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={activeImageSrc}
            alt={product.name}
            referrerPolicy="no-referrer"
            className="max-h-[88vh] max-w-[90vw] object-contain"
          />
        </div>
      )}

      {/* Size Guide Modal */}
      {sizeGuideOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-[var(--g-canvas)] text-[var(--g-text)] border border-[var(--g-border)] max-w-2xl w-full p-6 md:p-10 relative">
            <button
              type="button"
              onClick={() => setSizeGuideOpen(false)}
              aria-label={t.closeSizeGuide}
              className="absolute top-5 right-5 p-2 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <p className="text-[11px] uppercase tracking-[0.2em] text-[var(--g-text-muted)]">
              {t.sizeGuideEyebrow}
            </p>
            <h3 className="font-editorial text-3xl mt-1 mb-6">{t.sizeGuideTitle}</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse tabular-nums">
                <thead>
                  <tr className="border-b border-[var(--g-border)] uppercase tracking-[0.14em] text-[var(--g-text-secondary)]">
                    <th className="py-3 pr-4">{t.sizeCol}</th>
                    <th className="py-3 pr-4">{t.usCol}</th>
                    <th className="py-3 pr-4">{t.bustCol}</th>
                    <th className="py-3 pr-4">{t.waistCol}</th>
                    <th className="py-3">{t.hipCol}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--g-border)]">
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
            <p className="mt-5 text-xs text-[var(--g-text-muted)] leading-relaxed">
              {rawProduct.garmentMeasurements}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
