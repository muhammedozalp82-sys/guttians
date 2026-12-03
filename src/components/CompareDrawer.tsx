import { AnimatePresence, motion } from 'motion/react';
import { Trash2, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { getGlobalUiString, localizeCategory, localizeProduct } from '../i18n';
import { EditorialImage } from './EditorialImage';

export function CompareDrawer() {
  const {
    compareIds,
    compareOpen,
    setCompareOpen,
    toggleCompare,
    clearCompare,
    products,
    lang,
    formatPrice,
    formatUSD,
    activeCurrency,
    navigate,
  } = useStore();

  if (!compareOpen) return null;

  const selected = products.filter((p) => compareIds.includes(p.id)).slice(0, 4);

  return (
    <AnimatePresence>
      <div
        className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-6"
        role="dialog"
        aria-modal="true"
        aria-label={getGlobalUiString(lang, 'compareSelected')}
      >
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => setCompareOpen(false)}
          className="fixed inset-0 bg-black/65"
        />

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 20 }}
          className="relative z-10 w-full max-w-5xl max-h-[88vh] flex flex-col bg-[var(--g-canvas)] text-[var(--g-text)] border border-[var(--g-border)] shadow-2xl"
        >
          <div className="px-6 py-4 border-b border-[var(--g-border)] flex items-center justify-between">
            <div>
              <p className="text-[10px] uppercase tracking-[0.22em] text-[var(--g-text-muted)]">
                GUTTIANS Archive
              </p>
              <h2 className="font-editorial text-xl">
                {getGlobalUiString(lang, 'compareSelected')} ({selected.length}/4)
              </h2>
            </div>

            <div className="flex items-center gap-3">
              {selected.length > 0 && (
                <button
                  type="button"
                  onClick={clearCompare}
                  className="text-xs uppercase tracking-[0.14em] text-[var(--g-text-muted)] hover:text-[var(--g-text)] cursor-pointer"
                >
                  {lang === 'tr' ? 'Temizle' : 'Clear All'}
                </button>
              )}
              <button
                type="button"
                onClick={() => setCompareOpen(false)}
                className="p-2 hover:bg-[var(--g-surface)] cursor-pointer"
                aria-label={getGlobalUiString(lang, 'dismiss')}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-auto p-6">
            {selected.length === 0 ? (
              <p className="text-sm text-[var(--g-text-muted)] py-12 text-center">
                {lang === 'tr'
                  ? 'Karşılaştırmak için ürün kartlarından ürün seçin.'
                  : 'Select pieces from collections to compare proportions, fabric, and pricing side by side.'}
              </p>
            ) : (
              <table className="w-full text-left border-collapse min-w-[640px]">
                <thead>
                  <tr className="border-b border-[var(--g-border)]">
                    <th className="py-3 pr-4 text-[11px] uppercase tracking-[0.18em] text-[var(--g-text-muted)] w-36 align-top">
                      {lang === 'tr' ? 'Özellik' : 'Attribute'}
                    </th>
                    {selected.map((raw) => {
                      const p = localizeProduct(raw, lang);
                      return (
                        <th key={p.id} className="pb-4 px-3 align-top w-52">
                          <div className="relative">
                            <button
                              type="button"
                              onClick={() => {
                                setCompareOpen(false);
                                navigate(`/products/${p.slug}`);
                              }}
                              className="block w-full text-left cursor-pointer"
                            >
                              <EditorialImage
                                src={p.images[0] || ''}
                                alt={p.name}
                                aspectClassName="aspect-[3/4]"
                              />
                              <p className="mt-2 font-editorial text-base text-[var(--g-text)]">
                                {p.name}
                              </p>
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleCompare(p.id)}
                              aria-label="Remove from comparison"
                              className="mt-1 inline-flex items-center gap-1 text-[10px] uppercase tracking-[0.14em] text-[var(--g-text-muted)] hover:text-[var(--g-text)] cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                              {lang === 'tr' ? 'Kaldır' : 'Remove'}
                            </button>
                          </div>
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--g-border)] text-xs">
                  <tr>
                    <td className="py-3 pr-4 uppercase tracking-[0.14em] text-[var(--g-text-muted)]">
                      {lang === 'tr' ? 'Fiyat' : 'Price'}
                    </td>
                    {selected.map((p) => (
                      <td key={p.id} className="py-3 px-3">
                        <div className="font-medium text-sm">{formatPrice(p.price)}</div>
                        {activeCurrency !== 'USD' && (
                          <div className="text-[11px] text-[var(--g-text-muted)]">
                            {formatUSD(p.price)} USD
                          </div>
                        )}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 uppercase tracking-[0.14em] text-[var(--g-text-muted)]">
                      {lang === 'tr' ? 'Kategori' : 'Category'}
                    </td>
                    {selected.map((p) => (
                      <td key={p.id} className="py-3 px-3">
                        {localizeCategory(p.category, lang)}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 uppercase tracking-[0.14em] text-[var(--g-text-muted)]">
                      {lang === 'tr' ? 'Koleksiyon' : 'Collection'}
                    </td>
                    {selected.map((p) => (
                      <td key={p.id} className="py-3 px-3">
                        {p.collection}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 uppercase tracking-[0.14em] text-[var(--g-text-muted)]">
                      {lang === 'tr' ? 'Materyal' : 'Composition'}
                    </td>
                    {selected.map((raw) => {
                      const p = localizeProduct(raw, lang);
                      return (
                        <td key={p.id} className="py-3 px-3 text-[var(--g-text-secondary)]">
                          {p.composition}
                        </td>
                      );
                    })}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 uppercase tracking-[0.14em] text-[var(--g-text-muted)]">
                      {lang === 'tr' ? 'Bedenler' : 'Sizes'}
                    </td>
                    {selected.map((p) => (
                      <td key={p.id} className="py-3 px-3 font-mono">
                        {p.sizes.join(' · ')}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 uppercase tracking-[0.14em] text-[var(--g-text-muted)]">
                      {lang === 'tr' ? 'Stok' : 'Availability'}
                    </td>
                    {selected.map((p) => (
                      <td key={p.id} className="py-3 px-3">
                        {p.totalStock > 0
                          ? lang === 'tr'
                            ? `Stokta (${p.totalStock})`
                            : `In Stock (${p.totalStock})`
                          : lang === 'tr'
                          ? 'Tükendi'
                          : 'Out of Stock'}
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
