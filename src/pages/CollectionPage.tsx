import { useMemo, useState } from 'react';
import { SlidersHorizontal, X } from 'lucide-react';
import type { SizeCode } from '../types';
import { useStore } from '../context/StoreContext';
import { ProductCard } from '../components/ProductCard';
import { localizeCategory, UI_TEXT } from '../i18n';

type SortOption = 'featured' | 'newest' | 'bestselling' | 'price_asc' | 'price_desc';

const ALL_SIZES: SizeCode[] = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];

export function CollectionPage({ collectionSlug }: { collectionSlug?: string }) {
  const { products, collections, categories, searchParams, navigate, lang } = useStore();
  const t = UI_TEXT[lang].collections;

  const initialCategory = searchParams.get('category') || 'All';
  const initialCollection =
    collectionSlug
      ? collections.find((c) => c.slug === collectionSlug)?.name || 'All'
      : searchParams.get('collection') || 'All';
  const initialQuery = searchParams.get('q') || '';

  const [selectedCategory, setSelectedCategory] = useState(initialCategory);
  const [selectedCollection, setSelectedCollection] = useState(initialCollection);
  const [selectedSize, setSelectedSize] = useState<SizeCode | 'All'>('All');
  const [selectedColor, setSelectedColor] = useState('All');
  const [selectedStyle, setSelectedStyle] = useState('All');
  const [onlyInStock, setOnlyInStock] = useState(false);
  const [maxPrice, setMaxPrice] = useState<number>(2000);
  const [sortBy, setSortBy] = useState<SortOption>('featured');
  const [drawerOpen, setDrawerOpen] = useState(false);

  // Sync if URL query changed externally
  const urlCat = searchParams.get('category');
  const urlCol = searchParams.get('collection');
  const urlQ = searchParams.get('q') || initialQuery;

  const activeCategory = urlCat ?? selectedCategory;
  const activeCollection = collectionSlug
    ? collections.find((c) => c.slug === collectionSlug)?.name || 'All'
    : urlCol ?? selectedCollection;

  const currentCollectionObj = collections.find(
    (c) => c.name.toLowerCase() === activeCollection.toLowerCase() || c.slug === collectionSlug
  );

  const uniqueColors = useMemo(() => {
    const map = new Map<string, string>();
    products.forEach((p) => p.colors.forEach((c) => map.set(c.name, c.hex)));
    return Array.from(map.entries());
  }, [products]);

  const uniqueStyles = useMemo(() => {
    return Array.from(new Set(products.map((p) => p.style).filter(Boolean)));
  }, [products]);

  const filtered = useMemo(() => {
    const list = products.filter((p) => {
      if (urlQ) {
        const hay = `${p.name} ${p.category} ${p.subcategory} ${p.collection} ${p.description} ${p.tags.join(' ')}`.toLowerCase();
        if (!hay.includes(urlQ.toLowerCase())) return false;
      }

      if (activeCategory !== 'All') {
        if (activeCategory === 'New Arrivals') {
          if (!p.isNewArrival) return false;
        } else {
          const catMatch =
            p.category.toLowerCase() === activeCategory.toLowerCase() ||
            p.subcategory.toLowerCase() === activeCategory.toLowerCase() ||
            p.tags.some((t) => t.toLowerCase() === activeCategory.toLowerCase());
          if (!catMatch) return false;
        }
      }

      if (activeCollection !== 'All' && p.collection.toLowerCase() !== activeCollection.toLowerCase()) {
        return false;
      }

      if (selectedSize !== 'All') {
        if (!p.sizes.includes(selectedSize)) return false;
      }

      if (selectedColor !== 'All') {
        if (!p.colors.some((c) => c.name === selectedColor)) return false;
      }

      if (selectedStyle !== 'All' && p.style !== selectedStyle) {
        return false;
      }

      if (onlyInStock && p.totalStock <= 0) {
        return false;
      }

      if (p.price > maxPrice) {
        return false;
      }

      return true;
    });

    const sorted = [...list];
    sorted.sort((a, b) => {
      if (sortBy === 'price_asc') return a.price - b.price;
      if (sortBy === 'price_desc') return b.price - a.price;
      if (sortBy === 'newest') return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      if (sortBy === 'bestselling') return Number(b.isBestseller) - Number(a.isBestseller);
      return Number(b.isFeatured) - Number(a.isFeatured);
    });
    return sorted;
  }, [
    products,
    urlQ,
    activeCategory,
    activeCollection,
    selectedSize,
    selectedColor,
    selectedStyle,
    onlyInStock,
    maxPrice,
    sortBy,
  ]);

  const clearFilters = () => {
    setSelectedCategory('All');
    setSelectedCollection('All');
    setSelectedSize('All');
    setSelectedColor('All');
    setSelectedStyle('All');
    setOnlyInStock(false);
    setMaxPrice(2000);
    navigate('/collections');
  };

  const bannerImage =
    currentCollectionObj?.bannerImage || '/src/assets/images/hero_atelier_ivory_1796155629492.jpg';

  const pageTitle = urlQ
    ? `${lang === 'tr' ? 'Arama' : 'Search'}: “${urlQ}”`
    : activeCategory !== 'All'
    ? localizeCategory(activeCategory, lang)
    : currentCollectionObj?.name || t.allCollections;

  const pageDescription = currentCollectionObj?.description || t.defaultDesc;

  const FilterPanel = (
    <div className="space-y-8 text-sm">
      {/* Category */}
      <div>
        <p className="text-[11px] uppercase tracking-[0.2em] text-[#A99A88] mb-3">{t.category}</p>
        <div className="space-y-2 max-h-60 overflow-y-auto pr-2">
          {['All', ...categories.map((c) => c.name)].map((catName) => (
            <button
              key={catName}
              type="button"
              onClick={() => {
                setSelectedCategory(catName);
                if (urlCat) navigate('/collections');
              }}
              className={`block w-full text-left py-0.5 transition-colors cursor-pointer ${
                activeCategory.toLowerCase() === catName.toLowerCase()
                  ? 'text-[#171717] font-medium underline underline-offset-4'
                  : 'text-[#34312E]/75 hover:text-[#171717]'
              }`}
            >
              {localizeCategory(catName, lang)}
            </button>
          ))}
        </div>
      </div>

      {/* Collection */}
      <div>
        <p className="text-[11px] uppercase tracking-[0.2em] text-[#A99A88] mb-3">{t.collection}</p>
        <div className="space-y-2">
          {['All', ...collections.map((c) => c.name)].map((colName) => (
            <button
              key={colName}
              type="button"
              onClick={() => {
                setSelectedCollection(colName);
                if (urlCol || collectionSlug) navigate('/collections');
              }}
              className={`block w-full text-left py-0.5 transition-colors cursor-pointer ${
                activeCollection.toLowerCase() === colName.toLowerCase()
                  ? 'text-[#171717] font-medium underline underline-offset-4'
                  : 'text-[#34312E]/75 hover:text-[#171717]'
              }`}
            >
              {colName === 'All' ? localizeCategory('All', lang) : colName}
            </button>
          ))}
        </div>
      </div>

      {/* Size */}
      <div>
        <p className="text-[11px] uppercase tracking-[0.2em] text-[#A99A88] mb-3">{t.size}</p>
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => setSelectedSize('All')}
            className={`py-1.5 text-xs border cursor-pointer ${
              selectedSize === 'All'
                ? 'bg-[#171717] text-[#F5F2EC] border-[#171717]'
                : 'border-[#171717]/20 text-[#34312E]'
            }`}
          >
            {localizeCategory('All', lang)}
          </button>
          {ALL_SIZES.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setSelectedSize(s)}
              className={`py-1.5 text-xs border cursor-pointer ${
                selectedSize === s
                  ? 'bg-[#171717] text-[#F5F2EC] border-[#171717]'
                  : 'border-[#171717]/20 text-[#34312E]'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {/* Color */}
      <div>
        <p className="text-[11px] uppercase tracking-[0.2em] text-[#A99A88] mb-3">{t.color}</p>
        <div className="space-y-2">
          <button
            type="button"
            onClick={() => setSelectedColor('All')}
            className={`block text-left text-xs cursor-pointer ${
              selectedColor === 'All' ? 'text-[#171717] font-medium underline' : 'text-[#34312E]/75'
            }`}
          >
            {t.allShades}
          </button>
          {uniqueColors.map(([name, hex]) => (
            <button
              key={name}
              type="button"
              onClick={() => setSelectedColor(name)}
              className={`flex items-center gap-2.5 text-xs cursor-pointer ${
                selectedColor === name ? 'text-[#171717] font-medium' : 'text-[#34312E]/80'
              }`}
            >
              <span
                className="w-3.5 h-3.5 rounded-full border border-[#171717]/25"
                style={{ backgroundColor: hex }}
              />
              <span>{name}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Style */}
      <div>
        <p className="text-[11px] uppercase tracking-[0.2em] text-[#A99A88] mb-3">{t.style}</p>
        <div className="space-y-1.5">
          {['All', ...uniqueStyles].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setSelectedStyle(st)}
              className={`block text-left text-xs cursor-pointer ${
                selectedStyle === st ? 'text-[#171717] font-medium underline' : 'text-[#34312E]/80'
              }`}
            >
              {st === 'All' ? localizeCategory('All', lang) : st}
            </button>
          ))}
        </div>
      </div>

      {/* Max Price */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <span className="text-[11px] uppercase tracking-[0.2em] text-[#A99A88]">{t.maxPrice}</span>
          <span className="text-xs tabular-nums text-[#171717]">${maxPrice.toLocaleString()}</span>
        </div>
        <input
          type="range"
          min={300}
          max={2000}
          step={50}
          value={maxPrice}
          onChange={(e) => setMaxPrice(Number(e.target.value))}
          className="w-full accent-[#171717] cursor-pointer"
        />
      </div>

      {/* Availability */}
      <label className="flex items-center gap-2.5 text-xs text-[#34312E] cursor-pointer">
        <input
          type="checkbox"
          checked={onlyInStock}
          onChange={(e) => setOnlyInStock(e.target.checked)}
          className="accent-[#171717]"
        />
        <span>{t.inStockOnly}</span>
      </label>

      <button
        type="button"
        onClick={clearFilters}
        className="w-full py-2.5 border border-[#171717]/25 text-xs uppercase tracking-[0.16em] text-[#171717] hover:bg-[#171717] hover:text-[#F5F2EC] transition-colors cursor-pointer"
      >
        {t.resetFilters}
      </button>
    </div>
  );

  return (
    <div className="pt-16 md:pt-20 bg-[#F5F2EC] min-h-screen">
      {/* Editorial Banner */}
      <section className="relative h-64 md:h-80 w-full overflow-hidden bg-[#171717]">
        <img
          src={bannerImage}
          alt={pageTitle}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-center opacity-75"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/35 to-black/20" />
        <div className="relative z-10 max-w-[1440px] mx-auto h-full px-6 md:px-10 pb-10 flex flex-col justify-end">
          <p className="text-[11px] uppercase tracking-[0.24em] text-[#E8E1D7] mb-2">
            {t.wardrobe}
          </p>
          <h1 className="font-editorial text-4xl md:text-5xl text-[#FFFFFF]">{pageTitle}</h1>
          <p className="mt-2 text-sm text-[#F5F2EC]/85 max-w-xl">{pageDescription}</p>
        </div>
      </section>

      {/* Toolbar */}
      <div className="border-b border-[#171717]/10">
        <div className="max-w-[1440px] mx-auto px-5 md:px-10 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setDrawerOpen((o) => !o)}
              className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.16em] text-[#171717] lg:hidden py-2 cursor-pointer"
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span>{t.filters}</span>
            </button>
            <span className="text-xs text-[#34312E]/75 tabular-nums">
              {filtered.length} {filtered.length === 1 ? t.piece : t.pieces}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <label htmlFor="sort-select" className="text-xs uppercase tracking-[0.14em] text-[#34312E]/70">
              {t.sort}
            </label>
            <select
              id="sort-select"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="bg-transparent border border-[#171717]/20 px-3 py-1.5 text-xs text-[#171717] focus:outline-none cursor-pointer"
            >
              <option value="featured">{t.featured}</option>
              <option value="newest">{t.newest}</option>
              <option value="bestselling">{t.bestselling}</option>
              <option value="price_asc">{t.priceAsc}</option>
              <option value="price_desc">{t.priceDesc}</option>
            </select>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-[1440px] mx-auto px-5 md:px-10 py-10 md:py-14 grid grid-cols-1 lg:grid-cols-12 gap-10">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:block lg:col-span-3 pr-6 border-r border-[#171717]/10">
          {FilterPanel}
        </aside>

        {/* Mobile Filter Drawer */}
        {drawerOpen && (
          <div className="fixed inset-0 z-50 bg-[#F5F2EC] p-6 overflow-y-auto lg:hidden">
            <div className="flex items-center justify-between pb-4 mb-6 border-b border-[#171717]/10">
              <h2 className="font-editorial text-2xl">{t.filterWardrobe}</h2>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="p-2"
                aria-label="Close filters"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {FilterPanel}
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="mt-6 w-full py-3.5 bg-[#171717] text-[#F5F2EC] text-xs uppercase tracking-[0.2em]"
            >
              {t.showResults(filtered.length)}
            </button>
          </div>
        )}

        {/* Product Grid */}
        <div className="lg:col-span-9">
          {filtered.length === 0 ? (
            <div className="py-24 text-center max-w-md mx-auto">
              <h2 className="font-editorial text-3xl text-[#171717] mb-3">{t.noMatch}</h2>
              <p className="text-sm text-[#34312E]/75 mb-8">{t.noMatchSub}</p>
              <button
                type="button"
                onClick={clearFilters}
                className="px-7 py-3 bg-[#171717] text-[#F5F2EC] text-xs uppercase tracking-[0.18em] cursor-pointer"
              >
                {t.resetFilters}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 gap-x-5 gap-y-10 md:gap-x-7">
              {filtered.map((prod, idx) => (
                <ProductCard key={prod.id} product={prod} index={idx} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
