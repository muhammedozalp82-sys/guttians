import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ChevronDown, Globe, Heart, Menu, Search, ShoppingBag, User, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { EditorialImage } from './EditorialImage';
import { localizeCategory, UI_TEXT } from '../i18n';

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
  const { path, navigate, cartCount, setCartOpen, setSearchOpen, wishlist, collections, lang, setLang } = useStore();
  const [scrolled, setScrolled] = useState(false);
  const [megaOpen, setMegaOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileClothingOpen, setMobileClothingOpen] = useState(true);
  const prefersReduced = useReducedMotion();

  const t = UI_TEXT[lang];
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

  const handleLink = (href: string) => {
    setMegaOpen(false);
    setMobileOpen(false);
    navigate(href);
  };

  const featuredCampaignA =
    collections[0]?.bannerImage || '/src/assets/images/hero_atelier_ivory_1796155629492.jpg';
  const featuredCampaignB =
    collections[1]?.bannerImage || '/src/assets/images/lookbook_black_suiting_1796155630709.jpg';

  return (
    <header
      onMouseLeave={() => setMegaOpen(false)}
      className={`fixed top-0 left-0 right-0 z-40 transition-colors duration-300 ${
        transparentMode
          ? 'bg-gradient-to-b from-black/50 to-transparent text-white'
          : 'bg-[#F5F2EC]/95 backdrop-blur-md text-[#171717] border-b border-[#171717]/10'
      }`}
    >
      <div className="max-w-[1440px] mx-auto px-5 md:px-10 h-16 md:h-20 flex items-center justify-between gap-4">
        {/* Mobile menu button */}
        <div className="flex items-center gap-3 lg:hidden">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation menu"
            className="p-2 -ml-2 min-w-[44px] min-h-[44px] flex items-center justify-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current"
          >
            <Menu className="w-5 h-5" strokeWidth={1.4} />
          </button>
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            aria-label={t.nav.search}
            className="p-2 min-w-[44px] min-h-[44px] flex items-center justify-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current"
          >
            <Search className="w-4 h-4" strokeWidth={1.4} />
          </button>
        </div>

        {/* Desktop Left Navigation */}
        <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-7 text-xs tracking-[0.16em] uppercase">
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

        {/* Center Wordmark */}
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            handleLink('/');
          }}
          className="font-editorial text-2xl md:text-[28px] tracking-[0.26em] font-medium whitespace-nowrap shrink-0 select-none text-center"
        >
          GUTTIANS
        </a>

        {/* Right Utility Actions */}
        <div className="flex items-center gap-3 md:gap-5 text-xs tracking-[0.14em] uppercase shrink-0">
          {/* Bilingual EN / TR Switcher */}
          <div
            className="flex items-center border border-current/25 text-[10px] tracking-[0.16em]"
            role="group"
            aria-label="Language selector"
          >
            <button
              type="button"
              onClick={() => setLang('en')}
              className={`px-2 py-1 transition-colors cursor-pointer ${
                lang === 'en' ? 'bg-current text-[#171717] invert' : 'opacity-70 hover:opacity-100'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => setLang('tr')}
              className={`px-2 py-1 transition-colors cursor-pointer ${
                lang === 'tr' ? 'bg-current text-[#171717] invert' : 'opacity-70 hover:opacity-100'
              }`}
            >
              TR
            </button>
          </div>

          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            aria-label={t.nav.search}
            className="hidden lg:flex items-center gap-1.5 py-1 whitespace-nowrap shrink-0 group cursor-pointer"
          >
            <Search className="w-3.5 h-3.5" strokeWidth={1.4} />
            <span>{t.nav.search}</span>
          </button>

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
            className="flex items-center gap-1.5 py-1 whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
          >
            <Heart className="w-4 h-4 md:w-3.5 md:h-3.5" strokeWidth={1.4} />
            <span className="hidden xl:inline">{t.nav.wishlist}</span>
            {wishlist.length > 0 && (
              <span className="tabular-nums text-[11px] opacity-80">({wishlist.length})</span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setCartOpen(true)}
            aria-label={`${t.nav.bag} (${cartCount})`}
            className="flex items-center gap-1.5 py-1 whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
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
            className="hidden lg:block bg-[#F5F2EC] text-[#171717] border-t border-[#171717]/10 shadow-xl"
          >
            <div className="max-w-[1440px] mx-auto px-10 py-10 grid grid-cols-12 gap-8">
              <div className="col-span-7 grid grid-cols-3 gap-8">
                {MEGA_MENU_GROUPS.map((group) => (
                  <div key={group.titleKey}>
                    <p className="text-[11px] uppercase tracking-[0.2em] text-[#A99A88] mb-4">
                      {t.nav[group.titleKey]}
                    </p>
                    <ul className="space-y-2.5">
                      {group.links.map((item) => (
                        <li key={item.key}>
                          <button
                            type="button"
                            onClick={() => handleLink(item.href)}
                            className="text-sm text-[#34312E] hover:text-[#171717] hover:translate-x-1 transition-all duration-200 cursor-pointer text-left"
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
                  <p className="mt-3 font-editorial text-lg text-[#171717]">Civilization I</p>
                  <p className="text-xs text-[#34312E]/70">{t.nav.debutCampaign}</p>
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
                  <p className="mt-3 font-editorial text-lg text-[#171717]">Monolith</p>
                  <p className="text-xs text-[#34312E]/70">{t.nav.tailoringCampaign}</p>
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
            className="fixed inset-0 z-50 bg-[#F5F2EC] text-[#171717] flex flex-col overflow-y-auto lg:hidden"
          >
            <div className="h-16 px-5 flex items-center justify-between border-b border-[#171717]/10 shrink-0">
              <span className="font-editorial text-2xl tracking-[0.26em]">GUTTIANS</span>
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
              <div className="flex items-center justify-between pb-4 border-b border-[#171717]/10">
                <span className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.16em] text-[#34312E]">
                  <Globe className="w-4 h-4" />
                  <span>{lang === 'tr' ? 'Dil / Language' : 'Language / Dil'}</span>
                </span>
                <div className="flex border border-[#171717]/25 text-xs uppercase tracking-[0.14em]">
                  <button
                    type="button"
                    onClick={() => setLang('en')}
                    className={`px-3 py-1.5 ${lang === 'en' ? 'bg-[#171717] text-[#F5F2EC]' : ''}`}
                  >
                    EN
                  </button>
                  <button
                    type="button"
                    onClick={() => setLang('tr')}
                    className={`px-3 py-1.5 ${lang === 'tr' ? 'bg-[#171717] text-[#F5F2EC]' : ''}`}
                  >
                    TR
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleLink('/collections?category=New+Arrivals')}
                className="block w-full text-left font-editorial text-3xl text-[#171717]"
              >
                {t.nav.newArrivals}
              </button>

              <div className="border-t border-b border-[#171717]/10 py-4">
                <button
                  type="button"
                  onClick={() => setMobileClothingOpen((o) => !o)}
                  className="w-full flex items-center justify-between font-editorial text-3xl text-[#171717]"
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
                        className="text-left text-sm text-[#34312E] py-1.5"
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
                className="block w-full text-left font-editorial text-3xl text-[#171717]"
              >
                {t.nav.collections}
              </button>

              <button
                type="button"
                onClick={() => handleLink('/about')}
                className="block w-full text-left font-editorial text-3xl text-[#171717]"
              >
                {lang === 'tr' ? 'GUTTIANS Hakkında' : 'About GUTTIANS'}
              </button>

              <div className="pt-6 border-t border-[#171717]/10 space-y-3 text-xs uppercase tracking-[0.16em]">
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
                  className="flex items-center gap-3 py-2 w-full text-left text-[#34312E]/70"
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
