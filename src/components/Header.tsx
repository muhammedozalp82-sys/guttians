import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ArrowLeftRight,
  ChevronDown,
  Globe,
  Heart,
  Menu,
  Search,
  ShoppingBag,
  User,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { EditorialImage } from './EditorialImage';
import { AnnouncementBar } from './AnnouncementBar';
import { getGlobalUiString, getUiText, LANGUAGE_LABELS, localizeCategory } from '../i18n';

const MEGA_MENU_GROUPS = [
  {
    titleKey: 'dressesTops' as const,
    links: [
      { key: 'Dresses', href: '/collections?category=Dresses' },
      { key: 'Tops', href: '/collections?category=Tops' },
      { key: 'Shirts', href: '/collections?category=Tops&q=shirt' },
      { key: 'Blouses', href: '/collections?category=Tops&q=blouse' },
      { key: 'T-Shirts', href: '/collections?category=Tops&q=tee' },
    ],
  },
  {
    titleKey: 'bottomsKnitwear' as const,
    links: [
      { key: 'Bottoms', href: '/collections?category=Bottoms' },
      { key: 'Trousers', href: '/collections?category=Bottoms&q=trouser' },
      { key: 'Jeans', href: '/collections?category=Bottoms&q=jeans' },
      { key: 'Skirts', href: '/collections?category=Bottoms&q=skirt' },
      { key: 'Shorts', href: '/collections?category=Bottoms&q=shorts' },
      { key: 'Knitwear', href: '/collections?category=Knitwear' },
      { key: 'Sweaters', href: '/collections?category=Knitwear&q=sweater' },
      { key: 'Cardigans', href: '/collections?category=Knitwear&q=cardigan' },
    ],
  },
  {
    titleKey: 'outerwearTailoring' as const,
    links: [
      { key: 'Outerwear', href: '/collections?category=Outerwear' },
      { key: 'Blazers', href: '/collections?category=Matching+Sets&q=blazer' },
      { key: 'Coats', href: '/collections?category=Outerwear&q=coat' },
      { key: 'Jackets', href: '/collections?category=Outerwear&q=jacket' },
      { key: 'Matching Sets', href: '/collections?category=Matching+Sets' },
      { key: 'Two-Piece Sets', href: '/collections?category=Two-Piece+Sets' },
      { key: 'Eveningwear', href: '/collections?category=Eveningwear' },
    ],
  },
];

export function Header() {
  const {
    path,
    navigate,
    cartCount,
    setCartOpen,
    setSearchOpen,
    wishlist,
    compareIds,
    setCompareOpen,
    collections,
    lang,
    setLang,
    countryCode,
    countryRule,
    activeCurrency,
    setCountrySelectorOpen,
    branding,
    showCountrySuggestion,
    suggestedCountryCode,
    countries,
    setCountryCode,
    dismissCountrySuggestion,
  } = useStore();

  const [scrolled, setScrolled] = useState(false);
  const [megaOpen, setMegaOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileClothingOpen, setMobileClothingOpen] = useState(true);
  const prefersReduced = useReducedMotion();

  const isAdminRoute = path === '/admin' || path === '/studio-manage';
  const t = getUiText(lang);
  const isHome = path === '/';
  const transparentMode = isHome && !scrolled && !megaOpen && !mobileOpen;

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 32);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setMegaOpen(false);
    setMobileOpen(false);
  }, [path]);

  if (isAdminRoute) {
    return null;
  }

  const handleLink = (href: string) => {
    setMegaOpen(false);
    setMobileOpen(false);
    navigate(href);
  };

  const featuredCampaignA =
    collections[0]?.bannerImage || '/src/assets/images/hero_atelier_ivory_1796155629492.jpg';
  const featuredCampaignB =
    collections[1]?.bannerImage || '/src/assets/images/lookbook_black_suiting_1796155630709.jpg';

  const suggestedCountry = suggestedCountryCode
    ? countries.find((c) => c.code === suggestedCountryCode)
    : null;

  const langBadge = (LANGUAGE_LABELS[lang]?.code || lang.toUpperCase()).slice(0, 2);
  const countrySupportedLangs = Array.from(
    new Set([...(countryRule?.supportedLangs || ['en']), 'en', 'tr'])
  );

  return (
    <header
      onMouseLeave={() => setMegaOpen(false)}
      className={`fixed top-0 left-0 right-0 z-40 transition-colors duration-300 ${
        transparentMode
          ? 'bg-gradient-to-b from-black/70 via-black/35 to-transparent text-white'
          : 'bg-[var(--g-canvas)]/95 backdrop-blur-md text-[var(--g-text)] border-b border-[var(--g-border)]'
      }`}
    >
      <AnnouncementBar />

      {/* Non-intrusive Suggested Country Strip (never forces selection) */}
      {showCountrySuggestion && suggestedCountry && (
        <div className="bg-[var(--g-surface)] text-[var(--g-text)] border-b border-[var(--g-border)] px-5 py-2 text-[11px] flex flex-wrap items-center justify-center gap-3">
          <span>
            {getGlobalUiString(lang, 'suggestedCountryPrompt')}{' '}
            <strong>{suggestedCountry.name}</strong> ({suggestedCountry.currency})
          </span>
          <button
            type="button"
            onClick={() => setCountryCode(suggestedCountry.code, { syncLang: true })}
            className="px-2.5 py-0.5 bg-[var(--g-accent)] text-[var(--g-accent-text)] uppercase tracking-[0.14em] text-[10px] cursor-pointer"
          >
            {getGlobalUiString(lang, 'switchToSuggested')}
          </button>
          <button
            type="button"
            onClick={dismissCountrySuggestion}
            className="underline text-[10px] uppercase tracking-[0.14em] text-[var(--g-text-muted)] hover:text-[var(--g-text)] cursor-pointer"
          >
            {getGlobalUiString(lang, 'stayWithCurrent')}
          </button>
        </div>
      )}

      <div className="max-w-[1440px] mx-auto px-4 md:px-10 h-16 md:h-20 flex items-center justify-between gap-3">
        {/* Mobile Left Controls */}
        <div className="flex items-center gap-1 lg:hidden">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation menu"
            className="p-2 -ml-1 min-w-[40px] min-h-[40px] flex items-center justify-center focus-visible:outline-2 focus-visible:outline-current"
          >
            <Menu className="w-5 h-5" strokeWidth={1.4} />
          </button>
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            aria-label={t.nav.search}
            className="p-2 min-w-[40px] min-h-[40px] flex items-center justify-center focus-visible:outline-2 focus-visible:outline-current"
          >
            <Search className="w-4 h-4" strokeWidth={1.4} />
          </button>
        </div>

        {/* Desktop Left Navigation */}
        <nav
          aria-label="Primary navigation"
          className="hidden lg:flex items-center gap-6 text-xs tracking-[0.16em] uppercase"
        >
          <button
            type="button"
            onClick={() => handleLink('/collections?category=New+Arrivals')}
            className="relative py-1 whitespace-nowrap shrink-0 group cursor-pointer"
          >
            <span>{t.nav.newArrivals}</span>
            <span className="absolute left-0 bottom-0 w-0 h-px bg-current transition-all duration-300 group-hover:w-full" />
          </button>

          <button
            type="button"
            onMouseEnter={() => setMegaOpen(true)}
            onFocus={() => setMegaOpen(true)}
            onClick={() => handleLink('/collections')}
            aria-expanded={megaOpen}
            className="relative py-1 whitespace-nowrap shrink-0 group cursor-pointer flex items-center gap-1"
          >
            <span>{t.nav.clothing}</span>
            <span className="absolute left-0 bottom-0 w-0 h-px bg-current transition-all duration-300 group-hover:w-full" />
          </button>

          <button
            type="button"
            onClick={() => handleLink('/collections')}
            className="relative py-1 whitespace-nowrap shrink-0 group cursor-pointer"
          >
            <span>{t.nav.collections}</span>
            <span className="absolute left-0 bottom-0 w-0 h-px bg-current transition-all duration-300 group-hover:w-full" />
          </button>

          <button
            type="button"
            onClick={() => handleLink('/about')}
            className="relative py-1 whitespace-nowrap shrink-0 group cursor-pointer"
          >
            <span>{t.nav.about}</span>
            <span className="absolute left-0 bottom-0 w-0 h-px bg-current transition-all duration-300 group-hover:w-full" />
          </button>
        </nav>

        {/* Center SEGO Wordmark */}
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            handleLink('/');
          }}
          aria-label="GUTTIANS"
          className="whitespace-nowrap shrink-0 select-none text-center flex items-center justify-center"
        >
          {transparentMode ? (
            <img
              src={branding?.whiteLogo || '/assets/aistudio/guttians_sego_white.png'}
              alt="GUTTIANS"
              className="h-7 sm:h-9 md:h-11 w-auto max-w-[180px] sm:max-w-none object-contain select-none"
            />
          ) : (
            <img
              src={branding?.blackLogo || branding?.mainLogo || '/assets/aistudio/guttians_sego_black.png'}
              alt="GUTTIANS"
              className="h-7 sm:h-9 md:h-11 w-auto max-w-[180px] sm:max-w-none object-contain dark:invert select-none"
            />
          )}
        </a>

        {/* Right Utility Actions */}
        <div className="flex items-center gap-2.5 md:gap-4 text-xs tracking-[0.14em] uppercase shrink-0">
          {/* Country / Currency / Language Selector */}
          <button
            type="button"
            onClick={() => setCountrySelectorOpen(true)}
            aria-label={getGlobalUiString(lang, 'countryLanguageCurrency')}
            className="flex items-center gap-1.5 px-2.5 py-1 border border-current/25 text-[10px] tracking-[0.14em] hover:border-current transition-colors cursor-pointer shrink-0"
          >
            <Globe className="w-3.5 h-3.5 shrink-0" strokeWidth={1.4} />
            <span className="font-mono whitespace-nowrap">
              {countryCode} · {activeCurrency} · {langBadge}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            aria-label={t.nav.search}
            className="hidden lg:flex items-center gap-1.5 py-1 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Search className="w-3.5 h-3.5" strokeWidth={1.4} />
            <span className="hidden xl:inline">{t.nav.search}</span>
          </button>

          {compareIds.length > 0 && (
            <button
              type="button"
              onClick={() => setCompareOpen(true)}
              aria-label={`${getGlobalUiString(lang, 'compare')} (${compareIds.length})`}
              className="hidden sm:flex items-center gap-1 py-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" strokeWidth={1.4} />
              <span className="tabular-nums text-[11px]">({compareIds.length})</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => handleLink('/account')}
            aria-label={t.nav.account}
            className="hidden md:flex items-center gap-1.5 py-1 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <User className="w-3.5 h-3.5" strokeWidth={1.4} />
            <span className="hidden xl:inline">{t.nav.account}</span>
          </button>

          <button
            type="button"
            onClick={() => handleLink('/wishlist')}
            aria-label={`${t.nav.wishlist} (${wishlist.length})`}
            className="flex items-center gap-1 py-1 whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
          >
            <Heart className="w-4 h-4 md:w-3.5 md:h-3.5" strokeWidth={1.4} />
            {wishlist.length > 0 && (
              <span className="tabular-nums text-[11px] opacity-80">({wishlist.length})</span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setCartOpen(true)}
            aria-label={`${t.nav.bag} (${cartCount})`}
            className="flex items-center gap-1 py-1 whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
          >
            <ShoppingBag className="w-4 h-4 md:w-3.5 md:h-3.5" strokeWidth={1.4} />
            <span className="hidden md:inline">{t.nav.bag}</span>
            <span className="tabular-nums text-[11px]">({cartCount})</span>
          </button>
        </div>
      </div>

      {/* Desktop Mega Menu */}
      <AnimatePresence>
        {megaOpen && (
          <motion.div
            initial={prefersReduced ? { opacity: 1 } : { opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -8 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="hidden lg:block bg-[var(--g-canvas)] text-[var(--g-text)] border-t border-[var(--g-border)] shadow-xl"
          >
            <div className="max-w-[1440px] mx-auto px-10 py-10 grid grid-cols-12 gap-8">
              <div className="col-span-7 grid grid-cols-3 gap-8">
                {MEGA_MENU_GROUPS.map((group) => (
                  <div key={group.titleKey}>
                    <p className="text-[11px] uppercase tracking-[0.2em] text-[var(--g-text-muted)] mb-4">
                      {t.nav[group.titleKey]}
                    </p>
                    <ul className="space-y-2.5">
                      {group.links.map((item) => (
                        <li key={item.key}>
                          <button
                            type="button"
                            onClick={() => handleLink(item.href)}
                            className="text-sm text-[var(--g-text-secondary)] hover:text-[var(--g-text)] hover:translate-x-1 transition-all duration-200 cursor-pointer text-left"
                          >
                            {localizeCategory(item.key, lang)}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>

              <div className="col-span-5 grid grid-cols-2 gap-5">
                <button
                  type="button"
                  onClick={() => handleLink('/collections?collection=Civilization+I')}
                  className="group text-left cursor-pointer"
                >
                  <EditorialImage
                    src={featuredCampaignA}
                    alt="Civilization I Campaign"
                    aspectClassName="aspect-[4/3]"
                    imgClassName="group-hover:scale-105"
                  />
                  <p className="mt-3 font-editorial text-lg text-[var(--g-text)]">Civilization I</p>
                  <p className="text-xs text-[var(--g-text-muted)]">{t.nav.debutCampaign}</p>
                </button>

                <button
                  type="button"
                  onClick={() => handleLink('/collections?collection=Monolith')}
                  className="group text-left cursor-pointer"
                >
                  <EditorialImage
                    src={featuredCampaignB}
                    alt="Monolith Tailoring Campaign"
                    aspectClassName="aspect-[4/3]"
                    imgClassName="group-hover:scale-105"
                  />
                  <p className="mt-3 font-editorial text-lg text-[var(--g-text)]">Monolith</p>
                  <p className="text-xs text-[var(--g-text-muted)]">{t.nav.tailoringCampaign}</p>
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mobile Full-Screen Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={prefersReduced ? { opacity: 1 } : { opacity: 0, x: '-100%' }}
            animate={{ opacity: 1, x: 0 }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, x: '-100%' }}
            transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
            className="fixed inset-0 z-50 bg-[var(--g-canvas)] text-[var(--g-text)] flex flex-col overflow-y-auto lg:hidden"
          >
            <div className="h-16 px-5 flex items-center justify-between border-b border-[var(--g-border)] shrink-0">
              <img
                src={branding?.blackLogo || branding?.mainLogo || '/assets/aistudio/guttians_sego_black.png'}
                alt="GUTTIANS"
                className="h-7 w-auto object-contain dark:invert select-none"
              />
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation menu"
                className="p-2 -mr-2 min-w-[44px] min-h-[44px] flex items-center justify-center"
              >
                <X className="w-5 h-5" strokeWidth={1.4} />
              </button>
            </div>

            <div className="p-6 flex-1 space-y-6">
              {/* Country + Language Quick Bar */}
              <div className="pb-4 border-b border-[var(--g-border)] space-y-3">
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    setCountrySelectorOpen(true);
                  }}
                  className="w-full flex items-center justify-between px-3 py-2.5 border border-[var(--g-border)] bg-[var(--g-surface)] text-xs uppercase tracking-[0.14em]"
                >
                  <span className="inline-flex items-center gap-2">
                    <Globe className="w-4 h-4" />
                    <span>{countryRule?.name || 'United States'}</span>
                  </span>
                  <span className="font-mono text-[var(--g-text-muted)]">
                    {activeCurrency} ▾
                  </span>
                </button>

                <div className="flex flex-wrap gap-1.5">
                  {countrySupportedLangs.map((code) => (
                    <button
                      key={code}
                      type="button"
                      onClick={() => setLang(code)}
                      className={`px-3 py-1.5 text-[11px] uppercase tracking-[0.14em] border ${
                        lang === code
                          ? 'bg-[var(--g-accent)] text-[var(--g-accent-text)] border-[var(--g-accent)]'
                          : 'border-[var(--g-border)]'
                      }`}
                    >
                      {LANGUAGE_LABELS[code]?.native || code.toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleLink('/collections?category=New+Arrivals')}
                className="block w-full text-left font-editorial text-3xl text-[var(--g-text)]"
              >
                {t.nav.newArrivals}
              </button>

              <div className="border-t border-b border-[var(--g-border)] py-4">
                <button
                  type="button"
                  onClick={() => setMobileClothingOpen((o) => !o)}
                  className="w-full flex items-center justify-between font-editorial text-3xl text-[var(--g-text)]"
                >
                  <span>{t.nav.clothing}</span>
                  <ChevronDown
                    className={`w-5 h-5 transition-transform duration-200 ${
                      mobileClothingOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {mobileClothingOpen && (
                  <div className="mt-4 grid grid-cols-2 gap-3 pl-1">
                    {MEGA_MENU_GROUPS.flatMap((g) => g.links).map((item) => (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => handleLink(item.href)}
                        className="text-left text-sm text-[var(--g-text-secondary)] py-1.5"
                      >
                        {localizeCategory(item.key, lang)}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => handleLink('/collections')}
                className="block w-full text-left font-editorial text-3xl text-[var(--g-text)]"
              >
                {t.nav.collections}
              </button>

              <button
                type="button"
                onClick={() => handleLink('/about')}
                className="block w-full text-left font-editorial text-3xl text-[var(--g-text)]"
              >
                {t.nav.about}
              </button>

              <div className="pt-6 border-t border-[var(--g-border)] space-y-3 text-xs uppercase tracking-[0.16em]">
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    setSearchOpen(true);
                  }}
                  className="flex items-center gap-3 py-2 w-full text-left"
                >
                  <Search className="w-4 h-4" />
                  <span>{t.nav.search}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleLink('/account')}
                  className="flex items-center gap-3 py-2 w-full text-left"
                >
                  <User className="w-4 h-4" />
                  <span>{t.nav.account}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleLink('/wishlist')}
                  className="flex items-center gap-3 py-2 w-full text-left"
                >
                  <Heart className="w-4 h-4" />
                  <span>
                    {t.nav.wishlist} ({wishlist.length})
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => handleLink('/contact')}
                  className="flex items-center gap-3 py-2 w-full text-left text-[var(--g-text-muted)]"
                >
                  <span>{t.nav.clientCare}</span>
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
