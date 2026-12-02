import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ArrowRight, Search, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { EditorialImage, formatUSD } from './EditorialImage';

const SUGGESTED_TERMS = ['Silk Dress', 'Wool Coat', 'Cashmere', 'Matching Sets', 'Eveningwear'];

export function SearchOverlay() {
  const {
    searchOpen,
    setSearchOpen,
    products,
    categories,
    recentSearches,
    addRecentSearch,
    navigate,
  } = useStore();
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const prefersReduced = useReducedMotion();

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
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return products.filter((p) => {
      const hay = [
        p.name,
        p.category,
        p.subcategory,
        p.collection,
        p.style,
        p.description,
        ...p.tags,
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [query, products]);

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
          className="fixed inset-0 z-50 bg-[#F5F2EC]/98 backdrop-blur-md text-[#171717] overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Search GUTTIANS"
        >
          <div className="max-w-[1200px] mx-auto px-6 md:px-10 py-8">
            {/* Top Bar */}
            <div className="flex items-center justify-between pb-6 border-b border-[#171717]/15">
              <div className="flex items-center gap-4 flex-1">
                <Search className="w-5 h-5 text-[#A99A88] shrink-0" strokeWidth={1.5} />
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
                    placeholder="Search dresses, tailoring, silk, cashmere..."
                    className="w-full bg-transparent font-editorial text-2xl md:text-4xl text-[#171717] placeholder:text-[#34312E]/35 focus:outline-none"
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
                      <p className="text-[11px] uppercase tracking-[0.2em] text-[#A99A88] mb-3">
                        Recent Searches
                      </p>
                      <div className="flex flex-wrap gap-x-5 gap-y-2">
                        {recentSearches.map((term) => (
                          <button
                            key={term}
                            type="button"
                            onClick={() => selectTerm(term)}
                            className="text-sm text-[#34312E] hover:text-[#171717] underline underline-offset-4 cursor-pointer"
                          >
                            {term}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div>
                    <p className="text-[11px] uppercase tracking-[0.2em] text-[#A99A88] mb-3">
                      Suggested Searches
                    </p>
                    <ul className="space-y-2">
                      {SUGGESTED_TERMS.map((term) => (
                        <li key={term}>
                          <button
                            type="button"
                            onClick={() => selectTerm(term)}
                            className="text-base text-[#171717] hover:translate-x-1 transition-transform cursor-pointer flex items-center gap-2"
                          >
                            <span>{term}</span>
                            <ArrowRight className="w-3.5 h-3.5 opacity-50" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="md:col-span-8">
                  <p className="text-[11px] uppercase tracking-[0.2em] text-[#A99A88] mb-4">
                    Popular Categories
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
                        <p className="mt-2 text-xs uppercase tracking-[0.14em] text-[#171717]">
                          {cat.name}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : results.length === 0 ? (
              <div className="py-20 text-center max-w-md mx-auto">
                <h3 className="font-editorial text-3xl text-[#171717] mb-3">
                  No pieces matched “{query}”
                </h3>
                <p className="text-sm text-[#34312E]/75 mb-8">
                  Try searching by silhouette, fabric such as silk or wool, or browse all collections.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchOpen(false);
                    navigate('/collections');
                  }}
                  className="px-7 py-3 bg-[#171717] text-[#F5F2EC] text-xs uppercase tracking-[0.18em] cursor-pointer"
                >
                  View All Pieces
                </button>
              </div>
            ) : (
              <div className="py-8">
                <div className="flex items-center justify-between mb-6">
                  <p className="text-xs uppercase tracking-[0.16em] text-[#34312E]/70 tabular-nums">
                    {results.length} {results.length === 1 ? 'result' : 'results'} found
                  </p>
                  <button
                    type="button"
                    onClick={openSearchResultsPage}
                    className="text-xs uppercase tracking-[0.16em] text-[#171717] underline underline-offset-4 cursor-pointer"
                  >
                    Filter All Results
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-6">
                  {results.slice(0, 8).map((prod) => (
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
                      <p className="mt-2.5 text-sm font-medium text-[#171717]">{prod.name}</p>
                      <p className="text-xs text-[#34312E]/70 tabular-nums mt-0.5">
                        {formatUSD(prod.price)}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
