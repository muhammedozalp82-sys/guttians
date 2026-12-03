import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, Globe, Search, ShieldAlert, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { getGlobalUiString, LANGUAGE_LABELS } from '../i18n';

export function CountrySelectorModal() {
  const {
    countrySelectorOpen,
    setCountrySelectorOpen,
    countries,
    countryCode,
    setCountryCode,
    lang,
    setLang,
    setIsraelModalOpen,
  } = useStore();

  const [query, setQuery] = useState('');

  const sortedCountries = useMemo(() => {
    const clean = query.trim().toLowerCase();
    return [...countries]
      .sort((a, b) => a.name.localeCompare(b.name))
      .filter((c) => {
        if (!clean) return true;
        return (
          c.name.toLowerCase().includes(clean) ||
          c.code.toLowerCase().includes(clean) ||
          c.currency.toLowerCase().includes(clean)
        );
      });
  }, [countries, query]);

  const activeCountry = useMemo(
    () => countries.find((c) => c.code === countryCode) || null,
    [countries, countryCode]
  );

  if (!countrySelectorOpen) return null;

  return (
    <AnimatePresence>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-4"
        role="dialog"
        aria-modal="true"
        aria-label={getGlobalUiString(lang, 'selectCountry')}
      >
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => setCountrySelectorOpen(false)}
          className="fixed inset-0 bg-black/60 backdrop-blur-[2px]"
        />

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 12 }}
          transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
          className="relative z-10 w-full max-w-2xl max-h-[88vh] flex flex-col bg-[var(--g-canvas)] text-[var(--g-text)] border border-[var(--g-border)] shadow-2xl"
        >
          {/* Header */}
          <div className="px-6 py-5 border-b border-[var(--g-border)] flex items-center justify-between gap-4">
            <div>
              <p className="text-[10px] uppercase tracking-[0.22em] text-[var(--g-text-muted)]">
                GUTTIANS Global Flagship
              </p>
              <h2 className="font-editorial text-2xl mt-1">
                {getGlobalUiString(lang, 'countryLanguageCurrency')}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setCountrySelectorOpen(false)}
              aria-label={getGlobalUiString(lang, 'dismiss')}
              className="p-2 min-w-[40px] min-h-[40px] flex items-center justify-center hover:bg-[var(--g-surface)] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" strokeWidth={1.5} />
            </button>
          </div>

          {/* Active Language Controls & Settlement Clarity Note */}
          <div className="px-6 py-4 bg-[var(--g-surface)] border-b border-[var(--g-border)] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs">
                <span className="uppercase tracking-[0.16em] text-[var(--g-text-muted)]">
                  {lang === 'tr' ? 'Aktif Ülke:' : 'Active Country:'}
                </span>{' '}
                <strong className="font-medium">
                  {activeCountry ? `${activeCountry.name} (${activeCountry.currency})` : 'United States (USD)'}
                </strong>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {Array.from(
                  new Set([
                    ...(activeCountry?.supportedLangs || ['en']),
                    'en',
                    'tr',
                  ])
                ).map((code) => {
                  const meta = LANGUAGE_LABELS[code] || {
                    native: code.toUpperCase(),
                    code: code.toUpperCase(),
                  };
                  const active = lang === code;
                  return (
                    <button
                      key={code}
                      type="button"
                      onClick={() => setLang(code)}
                      className={`px-2.5 py-1 text-[11px] uppercase tracking-[0.14em] border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[var(--g-accent)] text-[var(--g-accent-text)] border-[var(--g-accent)]'
                          : 'border-[var(--g-border)] bg-[var(--g-canvas)] hover:border-[var(--g-accent)]'
                      }`}
                    >
                      {meta.native}
                    </button>
                  );
                })}
              </div>
            </div>

            <p className="text-[11px] text-[var(--g-text-muted)] leading-relaxed">
              {getGlobalUiString(lang, 'displayCurrencyNote')}{' '}
              <span className="text-[var(--g-text)] font-medium">
                {getGlobalUiString(lang, 'settlementCurrencyNote')}
              </span>
            </p>
          </div>

          {/* Search Input */}
          <div className="px-6 py-3 border-b border-[var(--g-border)]">
            <div className="relative flex items-center">
              <Search className="w-4 h-4 text-[var(--g-text-muted)] absolute left-3" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={
                  lang === 'tr'
                    ? 'Ülke, ISO kodu veya para birimi ara...'
                    : 'Search country, ISO code or currency...'
                }
                className="w-full pl-9 pr-3 py-2.5 text-sm bg-[var(--g-surface)] border border-[var(--g-border)] focus:outline-none focus:border-[var(--g-accent)]"
              />
            </div>
          </div>

          {/* Alphabetical Country List */}
          <div className="flex-1 overflow-y-auto px-6 py-4 divide-y divide-[var(--g-border)]">
            {sortedCountries.map((c) => {
              const isSelected = c.code === countryCode;
              const isIsrael = c.code === 'IL' || Boolean(c.restrictedPolicy);
              const disabled = !c.salesEnabled || isIsrael;

              return (
                <div
                  key={c.code}
                  className="py-3 flex items-center justify-between gap-4"
                >
                  <button
                    type="button"
                    onClick={() => {
                      if (isIsrael) {
                        setCountrySelectorOpen(false);
                        setIsraelModalOpen(true);
                        return;
                      }
                      if (!c.salesEnabled) return;
                      setCountryCode(c.code, { syncLang: true });
                      setCountrySelectorOpen(false);
                    }}
                    className={`flex-1 text-left flex items-center justify-between gap-3 group cursor-pointer ${
                      disabled && !isIsrael ? 'opacity-50 cursor-not-allowed' : ''
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="inline-flex items-center justify-center w-8 h-6 border border-[var(--g-border)] text-[10px] font-mono uppercase tracking-wider shrink-0">
                        {c.code}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate group-hover:underline">
                          {c.name}
                        </p>
                        <p className="text-[11px] text-[var(--g-text-muted)]">
                          {c.supportedLangs
                            .map((l) => LANGUAGE_LABELS[l]?.native || l.toUpperCase())
                            .join(' / ')}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      {isIsrael ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 border border-[var(--g-text)] text-[10px] uppercase tracking-[0.14em]">
                          <ShieldAlert className="w-3 h-3" />
                          {getGlobalUiString(lang, 'israelBadge')}
                        </span>
                      ) : !c.salesEnabled ? (
                        <span className="px-2 py-0.5 border border-[var(--g-border)] text-[10px] uppercase tracking-[0.14em] text-[var(--g-text-muted)]">
                          {lang === 'tr' ? 'Kapalı' : 'Paused'}
                        </span>
                      ) : (
                        <span className="text-xs font-mono tracking-wider text-[var(--g-text-secondary)]">
                          {c.currency}
                        </span>
                      )}

                      {isSelected && !disabled && (
                        <Check className="w-4 h-4 text-[var(--g-text)]" strokeWidth={2} />
                      )}
                    </div>
                  </button>
                </div>
              );
            })}

            {sortedCountries.length === 0 && (
              <div className="py-10 text-center text-sm text-[var(--g-text-muted)] flex flex-col items-center gap-2">
                <Globe className="w-5 h-5 opacity-40" />
                <span>{lang === 'tr' ? 'Eşleşen ülke bulunamadı.' : 'No countries matched your search.'}</span>
              </div>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
