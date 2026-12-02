import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ChevronDown, Heart, Menu, Search, ShoppingBag, User, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { EditorialImage } from './EditorialImage';

const MEGA_MENU_GROUPS = [
  {
    title: 'Dresses & Tops',
    links: [
      { label: 'Dresses', href: '/collections?category=Dresses' },
      { label: 'Tops', href: '/collections?category=Tops' },
      { label: 'Shirts', href: '/collections?category=Tops&q=shirt' },
      { label: 'Blouses', href: '/collections?category=Tops&q=blouse' },
      { label: 'T-Shirts', href: '/collections?category=Tops&q=tee' },
    ],
  },
  {
    title: 'Bottoms & Knitwear',
    links: [
      { label: 'Bottoms', href: '/collections?category=Bottoms' },
      { label: 'Trousers', href: '/collections?category=Bottoms&q=trouser' },
      { label: 'Jeans', href: '/collections?category=Bottoms&q=jeans' },
      { label: 'Skirts', href: '/collections?category=Bottoms&q=skirt' },
      { label: 'Shorts', href: '/collections?category=Bottoms&q=shorts' },
      { label: 'Knitwear', href: '/collections?category=Knitwear' },
      { label: 'Sweaters', href: '/collections?category=Knitwear&q=sweater' },
      { label: 'Cardigans', href: '/collections?category=Knitwear&q=cardigan' },
    ],
  },
  {
    title: 'Outerwear & Tailoring',
    links: [
      { label: 'Outerwear', href: '/collections?category=Outerwear' },
      { label: 'Blazers', href: '/collections?category=Matching+Sets&q=blazer' },
      { label: 'Coats', href: '/collections?category=Outerwear&q=coat' },
      { label: 'Jackets', href: '/collections?category=Outerwear&q=jacket' },
      { label: 'Matching Sets', href: '/collections?category=Matching+Sets' },
      { label: 'Two-Piece Sets', href: '/collections?category=Two-Piece+Sets' },
      { label: 'Eveningwear', href: '/collections?category=Eveningwear' },
    ],
  },
];

export function Header() {
  const { path, navigate, cartCount, setCartOpen, setSearchOpen, wishlist, collections } = useStore();
  const [scrolled, setScrolled] = useState(false);
  const [megaOpen, setMegaOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileClothingOpen, setMobileClothingOpen] = useState(true);
  const prefersReduced = useReducedMotion();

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
            aria-label="Search catalog"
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
            <span>New Arrivals</span>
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
            <span>Clothing</span>
            <span className="absolute left-0 bottom-0 w-0 h-px bg-current transition-all duration-300 group-hover:w-full" />
          </button>

          <button
            type="button"
            onClick={() => handleLink('/collections')}
            className="relative py-1 whitespace-nowrap shrink-0 group cursor-pointer"
          >
            <span>Collections</span>
            <span className="absolute left-0 bottom-0 w-0 h-px bg-current transition-all duration-300 group-hover:w-full" />
          </button>

          <button
            type="button"
            onClick={() => handleLink('/about')}
            className="relative py-1 whitespace-nowrap shrink-0 group cursor-pointer"
          >
            <span>About</span>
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
        <div className="flex items-center gap-3 md:gap-6 text-xs tracking-[0.14em] uppercase shrink-0">
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            aria-label="Open search"
            className="hidden lg:flex items-center gap-1.5 py-1 whitespace-nowrap shrink-0 group cursor-pointer"
          >
            <Search className="w-3.5 h-3.5" strokeWidth={1.4} />
            <span>Search</span>
          </button>

          <button
            type="button"
            onClick={() => handleLink('/account')}
            aria-label="Account"
            className="hidden md:flex items-center gap-1.5 py-1 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <User className="w-3.5 h-3.5" strokeWidth={1.4} />
            <span className="hidden xl:inline">Account</span>
          </button>

          <button
            type="button"
            onClick={() => handleLink('/wishlist')}
            aria-label={`Wishlist (${wishlist.length} items)`}
            className="flex items-center gap-1.5 py-1 whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
          >
            <Heart className="w-4 h-4 md:w-3.5 md:h-3.5" strokeWidth={1.4} />
            <span className="hidden xl:inline">Wishlist</span>
            {wishlist.length > 0 && (
              <span className="tabular-nums text-[11px] opacity-80">({wishlist.length})</span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setCartOpen(true)}
            aria-label={`Shopping bag (${cartCount} items)`}
            className="flex items-center gap-1.5 py-1 whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
          >
            <ShoppingBag className="w-4 h-4 md:w-3.5 md:h-3.5" strokeWidth={1.4} />
            <span className="hidden md:inline">Bag</span>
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
                  <div key={group.title}>
                    <p className="text-[11px] uppercase tracking-[0.2em] text-[#A99A88] mb-4">
                      {group.title}
                    </p>
                    <ul className="space-y-2.5">
                      {group.links.map((item) => (
                        <li key={item.label}>
                          <button
                            type="button"
                            onClick={() => handleLink(item.href)}
                            className="text-sm text-[#34312E] hover:text-[#171717] hover:translate-x-1 transition-all duration-200 cursor-pointer text-left"
                          >
                            {item.label}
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
                  <p className="text-xs text-[#34312E]/70">Debut Architectural Collection</p>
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
                  <p className="text-xs text-[#34312E]/70">Tailoring & Outerwear</p>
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
              <button
                type="button"
                onClick={() => handleLink('/collections?category=New+Arrivals')}
                className="block w-full text-left font-editorial text-3xl text-[#171717]"
              >
                New Arrivals
              </button>

              <div className="border-t border-b border-[#171717]/10 py-4">
                <button
                  type="button"
                  onClick={() => setMobileClothingOpen((o) => !o)}
                  className="w-full flex items-center justify-between font-editorial text-3xl text-[#171717]"
                >
                  <span>Clothing</span>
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
                        key={item.label}
                        type="button"
                        onClick={() => handleLink(item.href)}
                        className="text-left text-sm text-[#34312E] py-1.5"
                      >
                        {item.label}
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
                Collections
              </button>

              <button
                type="button"
                onClick={() => handleLink('/about')}
                className="block w-full text-left font-editorial text-3xl text-[#171717]"
              >
                About GUTTIANS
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
                  <span>Search</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleLink('/account')}
                  className="flex items-center gap-3 py-2 w-full text-left"
                >
                  <User className="w-4 h-4" />
                  <span>Account</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleLink('/wishlist')}
                  className="flex items-center gap-3 py-2 w-full text-left"
                >
                  <Heart className="w-4 h-4" />
                  <span>Wishlist ({wishlist.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleLink('/contact')}
                  className="flex items-center gap-3 py-2 w-full text-left text-[#34312E]/70"
                >
                  <span>Client Care</span>
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
