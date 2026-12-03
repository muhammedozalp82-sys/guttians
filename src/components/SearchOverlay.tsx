import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ArrowRight, Search, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { EditorialImage } from './EditorialImage';
import { getUiText, localizeCategory, localizeColor, localizeProduct, localizeStyle } from '../i18n';

export function SearchOverlay() {
  const {
    searchOpen,
    setSearchOpen,
    products,
    categories,
    recentSearches,
    addRecentSearch,
    navigate,
    lang,
    formatPrice,
  } = useStore();
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const prefersReduced = useReducedMotion();
  const t = getUiText(lang).search;

  useEffect(() => {
    if (searchOpen) {
      window.setTimeout(() => inputRef.current?.focus(), 100);
    } else {
      setQuery('');
    }
  }, [searchOpen]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && searchOpen) setSearchOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [searchOpen, setSearchOpen]);

  const results = useMemo(() => {
    const locale = lang === 'tr' ? 'tr-TR' : lang || 'en-US';
    const q = query.trim().toLocaleLowerCase(locale);
    if (!q) return [];
    return products.filter((raw) => {
      const p = localizeProduct(raw, lang);
      const hay = [
        p.name,
        raw.name,
        p.category,
        localizeCategory(p.category, lang),
        p.subcategory,
        localizeCategory(p.subcategory, lang),
        p.collection,
        p.style,
        localizeStyle(p.style, lang),
        ...p.colors.map((c) => localizeColor(c.name, lang)),
        p.description,
        ...p.tags,
      ]
        .join(' ')
        .toLocaleLowerCase(locale);
      return hay.includes(q);
    });
  }, [query, products, lang]);

  const selectTerm = (term: string) => {
    setQuery(term);
    addRecentSearch(term);
  };

  const openProduct = (slug: string) => {
    if (query.trim()) addRecentSearch(query.trim());
    setSearchOpen(false);
    navigate(`/products/${slug}`);
  };

  const openSearchResultsPage = () => {
    const trimmed = query.trim();
    if (!trimmed) return;
    addRecentSearch(trimmed);
    setSearchOpen(false);
    navigate(`/collections?q=${encodeURIComponent(trimmed)}`);
  };

  return (
    <AnimatePresence>
      {searchOpen && (
        <motion.div
          initial={prefersReduced ? { opacity: 1 } : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={prefersReduced ? { opacity: 0 } : { opacity: 0 }}
          transition={{ duration: 0.24 }}
          className="fixed inset-0 z-50 bg-[var(--g-canvas)]/98 backdrop-blur-md text-[var(--g-text)] overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Search GUTTIANS"
        >
          <div className="max-w-[1200px] mx-auto px-6 md:px-10 py-8">
            {/* Top Bar */}
            <div className="flex items-center justify-between pb-6 border-b border-[var(--g-border)]">
              <div className="flex items-center gap-4 flex-1">
                <Search className="w-5 h-5 text-[var(--g-text-muted)] shrink-0" strokeWidth={1.5} />
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    openSearchResultsPage();
                  }}
                  className="flex-1"
                >
                  <input
                    ref={inputRef}
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={t.placeholder}
                    className="w-full bg-transparent font-editorial text-2xl md:text-4xl text-[var(--g-text)] placeholder:text-[var(--g-text-muted)]/60 focus:outline-none"
                  />
                </form>
              </div>
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                aria-label="Close search"
                className="p-2 min-w-[44px] min-h-[44px] flex items-center justify-center cursor-pointer"
              >
                <X className="w-6 h-6" strokeWidth={1.4} />
              </button>
            </div>

            {/* Body */}
            {!query.trim() ? (
              <div className="py-10 grid grid-cols-1 md:grid-cols-12 gap-10">
                <div className="md:col-span-4 space-y-8">
                  {recentSearches.length > 0 && (
                    <div>
                      <p className="text-[11px] uppercase tracking-[0.2em] text-[var(--g-text-muted)] mb-3">
                        {t.recent}
                      </p>
                      <div className="flex flex-wrap gap-x-5 gap-y-2">
                        {recentSearches.map((term) => (
                          <button
                            key={term}
                            type="button"
                            onClick={() => selectTerm(term)}
                            className="text-sm text-[var(--g-text-secondary)] hover:text-[var(--g-text)] underline underline-offset-4 cursor-pointer"
                          >
                            {term}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div>
                    <p className="text-[11px] uppercase tracking-[0.2em] text-[var(--g-text-muted)] mb-3">
                      {t.suggested}
                    </p>
                    <ul className="space-y-2">
                      {t.suggestedList.map((item) => (
                        <li key={item.query}>
                          <button
                            type="button"
                            onClick={() => selectTerm(item.query)}
                            className="text-base text-[var(--g-text)] hover:translate-x-1 transition-transform cursor-pointer flex items-center gap-2"
                          >
                            <span>{item.label}</span>
                            <ArrowRight className="w-3.5 h-3.5 opacity-50" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="md:col-span-8">
                  <p className="text-[11px] uppercase tracking-[0.2em] text-[var(--g-text-muted)] mb-4">
                    {t.popularCategories}
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                    {categories.slice(0, 6).map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => {
                          setSearchOpen(false);
                          navigate(`/collections?category=${encodeURIComponent(cat.name)}`);
                        }}
                        className="group text-left cursor-pointer"
                      >
                        <EditorialImage
                          src={cat.image}
                          alt={cat.name}
                          aspectClassName="aspect-[4/3]"
                          imgClassName="group-hover:scale-105"
                        />
                        <p className="mt-2 text-xs uppercase tracking-[0.14em] text-[var(--g-text)]">
                          {localizeCategory(cat.name, lang)}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : results.length === 0 ? (
              <div className="py-20 text-center max-w-md mx-auto">
                <h3 className="font-editorial text-3xl text-[var(--g-text)] mb-3">{t.noMatch(query)}</h3>
                <p className="text-sm text-[var(--g-text-muted)] mb-8">{t.noMatchDesc}</p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchOpen(false);
                    navigate('/collections');
                  }}
                  className="px-7 py-3 bg-[var(--g-accent)] text-[var(--g-accent-text)] text-xs uppercase tracking-[0.18em] cursor-pointer"
                >
                  {t.viewAll}
                </button>
              </div>
            ) : (
              <div className="py-8">
                <div className="flex items-center justify-between mb-6">
                  <p className="text-xs uppercase tracking-[0.16em] text-[var(--g-text-muted)] tabular-nums">
                    {t.resultsFound(results.length)}
                  </p>
                  <button
                    type="button"
                    onClick={openSearchResultsPage}
                    className="text-xs uppercase tracking-[0.16em] text-[var(--g-text)] underline underline-offset-4 cursor-pointer"
                  >
                    {t.filterAll}
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-6">
                  {results.slice(0, 8).map((raw) => {
                    const prod = localizeProduct(raw, lang);
                    return (
                      <button
                        key={prod.id}
                        type="button"
                        onClick={() => openProduct(prod.slug)}
                        className="group text-left cursor-pointer"
                      >
                        <EditorialImage
                          src={prod.images[0]}
                          alt={prod.name}
                          aspectClassName="aspect-[3/4]"
                          imgClassName="group-hover:scale-105"
                        />
                        <p className="mt-2.5 text-sm font-medium text-[var(--g-text)]">{prod.name}</p>
                        <p className="text-xs text-[var(--g-text-muted)] tabular-nums mt-0.5">
                          {formatPrice(prod.price)}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
