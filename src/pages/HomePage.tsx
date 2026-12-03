import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion, useScroll, useTransform } from 'motion/react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { EditorialImage } from '../components/EditorialImage';
import { ProductCard } from '../components/ProductCard';
import { getUiText, localizeCategory, localizeHomepage } from '../i18n';
import type { HomepageCMS } from '../types';

function isWithinSchedule(startsAt?: string, endsAt?: string): boolean {
  const now = Date.now();
  if (startsAt && Number.isFinite(Date.parse(startsAt)) && Date.parse(startsAt) > now) return false;
  if (endsAt && Number.isFinite(Date.parse(endsAt)) && Date.parse(endsAt) < now) return false;
  return true;
}

function EditorialStorySection({
  story,
  onNavigate,
  label,
}: {
  story: HomepageCMS['editorialStory'];
  onNavigate: (to: string) => void;
  label: string;
}) {
  const storyRef = useRef<HTMLElement>(null);
  const prefersReduced = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: storyRef,
    offset: ['start end', 'end start'],
  });
  const storyImgY = useTransform(scrollYProgress, [0, 1], prefersReduced ? [0, 0] : [-24, 24]);

  return (
    <section ref={storyRef} className="bg-[var(--g-surface)] border-y border-[var(--g-border)]">
      <div className="max-w-[1440px] mx-auto grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-6 overflow-hidden relative min-h-[440px] lg:min-h-[680px]">
          <motion.div style={{ y: storyImgY }} className="h-[110%] -mt-[5%] w-full">
            <EditorialImage
              src={story.image}
              alt="GUTTIANS Editorial Story"
              aspectClassName="h-full w-full"
            />
          </motion.div>
        </div>

        <div className="lg:col-span-6 px-6 py-16 md:p-16 lg:p-24 flex flex-col justify-center">
          <motion.div
            initial={prefersReduced ? undefined : { opacity: 0, y: 20 }}
            whileInView={prefersReduced ? undefined : { opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
            className="max-w-lg"
          >
            <p className="text-[11px] uppercase tracking-[0.24em] text-[var(--g-text-muted)] mb-5">
              {label}
            </p>
            <h2 className="font-editorial text-4xl md:text-5xl text-[var(--g-text)] leading-[1.08] whitespace-pre-line [text-wrap:balance]">
              {story.headline}
            </h2>
            <p className="mt-6 text-base text-[var(--g-text-secondary)] leading-[1.75]">
              “{story.body}”
            </p>
            <button
              type="button"
              onClick={() => onNavigate(story.ctaHref)}
              className="mt-10 px-8 py-3.5 bg-[var(--g-accent)] text-[var(--g-accent-text)] text-xs uppercase tracking-[0.2em] hover:opacity-90 transition-opacity cursor-pointer"
            >
              {story.ctaLabel}
            </button>
          </motion.div>
        </div>
      </div>
    </section>
  );
}

export function HomePage() {
  const { homepage, banners, branding, products, categories, navigate, lang, countryCode } = useStore();
  const t = getUiText(lang).home;
  const [slideIdx, setSlideIdx] = useState(0);
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterState, setNewsletterState] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [newsletterMsg, setNewsletterMsg] = useState('');
  const carouselRef = useRef<HTMLDivElement>(null);
  const prefersReduced = useReducedMotion();

  const localizedHomepage = homepage ? localizeHomepage(homepage, lang) : null;

  // Prefer scheduled active Hero banners from global Banner CMS, fallback to homepage heroSlides
  const slides = useMemo(() => {
    const cmsHero = (banners || [])
      .filter((b) => b.active && b.placement === 'hero' && isWithinSchedule(b.startsAt, b.endsAt))
      .sort((a, b) => a.order - b.order);

    if (cmsHero.length > 0) {
      return cmsHero.map((b) => ({
        id: b.id,
        image: b.desktopImage,
        tabletImage: b.tabletImage,
        mobileImage: b.mobileImage,
        headline: b.title,
        subheading: b.subtitle,
        primaryCtaLabel: b.ctaLabel || (lang === 'tr' ? 'Koleksiyonu Keşfet' : 'Explore Collection'),
        primaryCtaHref: b.ctaHref || '/collections',
        secondaryCtaLabel: lang === 'tr' ? 'GUTTIANS’ı Tanıyın' : 'Discover GUTTIANS',
        secondaryCtaHref: '/about',
      }));
    }

    return (localizedHomepage?.heroSlides ?? []).filter(
      (s) => s.active !== false && isWithinSchedule(s.startsAt, s.endsAt)
    );
  }, [banners, localizedHomepage?.heroSlides, lang]);

  const activeSlide = slides[slideIdx % Math.max(1, slides.length)];

  const activeCampaignBanner = useMemo(() => {
    const b = (banners || [])
      .filter((item) => item.active && item.placement === 'campaign' && isWithinSchedule(item.startsAt, item.endsAt))
      .sort((a, b) => a.order - b.order)[0];
    if (b) {
      return {
        image: b.desktopImage,
        tabletImage: b.tabletImage,
        mobileImage: b.mobileImage,
        headline: b.title,
        description: b.subtitle,
        ctaLabel: b.ctaLabel,
        ctaHref: b.ctaHref,
      };
    }
    if (!localizedHomepage?.campaignBanner) return null;
    return {
      ...localizedHomepage.campaignBanner,
      tabletImage: undefined as string | undefined,
      mobileImage: undefined as string | undefined,
    };
  }, [banners, localizedHomepage?.campaignBanner]);

  useEffect(() => {
    if (slides.length <= 1 || prefersReduced) return;
    const timer = window.setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % slides.length);
    }, 7500);
    return () => window.clearInterval(timer);
  }, [slides.length, prefersReduced]);

  const activeProducts = products.filter((p) => p.status === 'active');
  const newArrivals = activeProducts.filter((p) => p.isNewArrival).slice(0, 4);
  const bestsellers = activeProducts.filter((p) => p.isBestseller);
  const homeCategories = categories.filter((c) => c.featuredOnHome).slice(0, 12);

  const scrollCarousel = (dir: -1 | 1) => {
    if (!carouselRef.current) return;
    carouselRef.current.scrollBy({ left: dir * 380, behavior: 'smooth' });
  };

  const handleNewsletterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newsletterEmail.trim()) return;
    setNewsletterState('loading');
    try {
      const res = await fetch('/api/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: newsletterEmail, countryCode, lang }),
      });
      const data = (await res.json()) as { message?: string; error?: string };
      if (res.ok) {
        setNewsletterState('success');
        setNewsletterMsg(
          lang === 'tr'
            ? 'Artık GUTTIANS dünyasının bir parçasısınız.'
            : data.message || 'You are now inside the world of GUTTIANS.'
        );
        setNewsletterEmail('');
      } else {
        setNewsletterState('error');
        setNewsletterMsg(
          lang === 'tr'
            ? 'Lütfen geçerli bir e-posta adresi girin.'
            : data.error || 'Please enter a valid email address.'
        );
      }
    } catch {
      setNewsletterState('error');
      setNewsletterMsg(
        lang === 'tr' ? 'Şu an bağlantı kurulamıyor.' : 'Unable to connect right now.'
      );
    }
  };

  const marqueeItems =
    lang === 'tr'
      ? [
          'GUTTIANS DÜNYASINI KEŞFEDİN.',
          'YENİ KOLEKSİYON ŞİMDİ SATIŞTA.',
          'WHERE CIVILIZATION BEGINS.',
        ]
      : localizedHomepage?.marqueeMessages ?? [
          'DISCOVER THE WORLD OF GUTTIANS.',
          'NEW COLLECTION NOW AVAILABLE.',
          'WHERE CIVILIZATION BEGINS.',
        ];

  const brandGraphic = branding?.mainLogo || '/assets/aistudio/guttians_sego_black.png';

  return (
    <div className="bg-[var(--g-canvas)] text-[var(--g-text)]">
      {/* A. CINEMATIC HERO SECTION */}
      <section className="relative h-[94dvh] min-h-[600px] max-h-[1080px] w-full overflow-hidden bg-[#0A0A0A]">
        <AnimatePresence mode="wait">
          {activeSlide && (
            <motion.div
              key={activeSlide.id}
              initial={prefersReduced ? { opacity: 1 } : { opacity: 0.4, scale: 1.04 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={prefersReduced ? { opacity: 0 } : { opacity: 0.3 }}
              transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }}
              className="absolute inset-0"
            >
              <picture className="block w-full h-full">
                {activeSlide.mobileImage && (
                  <source media="(max-width: 639px)" srcSet={activeSlide.mobileImage} />
                )}
                {activeSlide.tabletImage && (
                  <source media="(max-width: 1023px)" srcSet={activeSlide.tabletImage} />
                )}
                <img
                  src={activeSlide.image}
                  alt={activeSlide.headline}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-center"
                />
              </picture>
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-black/35" />
            </motion.div>
          )}
        </AnimatePresence>

        {/* Hero Overlay Copy */}
        {activeSlide && (
          <div className="relative z-10 h-full max-w-[1440px] mx-auto px-6 md:px-12 pb-14 md:pb-20 pt-32 flex flex-col justify-end">
            <div className="max-w-3xl">
              <motion.p
                key={`${activeSlide.id}-sub`}
                initial={prefersReduced ? undefined : { opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.7, delay: 0.12, ease: [0.16, 1, 0.3, 1] }}
                className="text-xs md:text-sm uppercase tracking-[0.26em] text-white/90 mb-4"
              >
                {activeSlide.subheading}
              </motion.p>

              <motion.h1
                key={`${activeSlide.id}-head`}
                initial={prefersReduced ? undefined : { opacity: 0, y: 22 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.85, delay: 0.24, ease: [0.16, 1, 0.3, 1] }}
                className="font-editorial text-4xl sm:text-6xl md:text-7xl font-normal tracking-[0.04em] text-white leading-[1.03] [text-wrap:balance]"
              >
                {activeSlide.headline}
              </motion.h1>

              <motion.div
                key={`${activeSlide.id}-cta`}
                initial={prefersReduced ? undefined : { opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.7, delay: 0.4, ease: [0.16, 1, 0.3, 1] }}
                className="mt-8 flex flex-wrap items-center gap-4"
              >
                <button
                  type="button"
                  onClick={() => navigate(activeSlide.primaryCtaHref)}
                  className="px-8 py-3.5 bg-white text-[#0A0A0A] text-xs uppercase tracking-[0.2em] hover:bg-neutral-200 transition-colors cursor-pointer whitespace-nowrap"
                >
                  {activeSlide.primaryCtaLabel}
                </button>
                <button
                  type="button"
                  onClick={() => navigate(activeSlide.secondaryCtaHref)}
                  className="px-8 py-3.5 border border-white/80 text-white text-xs uppercase tracking-[0.2em] hover:bg-white/15 transition-colors cursor-pointer whitespace-nowrap"
                >
                  {activeSlide.secondaryCtaLabel}
                </button>
              </motion.div>
            </div>

            {slides.length > 1 && (
              <div className="mt-8 md:mt-0 md:absolute md:right-12 md:bottom-20 flex items-center gap-4 text-xs tracking-[0.2em] text-white/85">
                {slides.map((s, idx) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSlideIdx(idx)}
                    aria-label={`View campaign slide ${idx + 1}`}
                    className={`pb-1 border-b transition-all cursor-pointer tabular-nums ${
                      slideIdx === idx
                        ? 'border-white text-white'
                        : 'border-transparent text-white/55 hover:text-white'
                    }`}
                  >
                    0{idx + 1}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* B. ANNOUNCEMENT MARQUEE */}
      <div className="bg-[#0A0A0A] text-white py-3.5 overflow-hidden border-b border-white/10">
        <div className="animate-guttians-marquee">
          {[...marqueeItems, ...marqueeItems, ...marqueeItems, ...marqueeItems].map((msg, i) => (
            <span
              key={`${msg}-${i}`}
              className="mx-8 text-[11px] uppercase tracking-[0.24em] whitespace-nowrap text-white/90"
            >
              {msg}
            </span>
          ))}
        </div>
      </div>

      {/* C. NEW ARRIVALS */}
      <section className="max-w-[1440px] mx-auto px-5 md:px-10 py-20 md:py-28">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
          <div>
            <p className="text-[11px] uppercase tracking-[0.24em] text-[var(--g-text-muted)] mb-2">
              {t.latestReleases}
            </p>
            <h2 className="font-editorial text-4xl md:text-5xl text-[var(--g-text)] tracking-[0.02em]">
              {t.newArrivalsTitle}
            </h2>
            <p className="mt-2 text-sm text-[var(--g-text-secondary)]">{t.newArrivalsDesc}</p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/collections?category=New+Arrivals')}
            className="text-xs uppercase tracking-[0.2em] text-[var(--g-text)] border-b border-[var(--g-text)] pb-1 self-start md:self-auto hover:opacity-70 transition-opacity cursor-pointer whitespace-nowrap"
          >
            {t.viewAllNewArrivals}
          </button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-5 gap-y-10 md:gap-x-7">
          {newArrivals.map((prod, idx) => (
            <ProductCard key={prod.id} product={prod} index={idx} />
          ))}
        </div>
      </section>

      {/* D. EDITORIAL BRAND STORY */}
      {localizedHomepage?.editorialStory && (
        <EditorialStorySection
          story={localizedHomepage.editorialStory}
          onNavigate={navigate}
          label={t.brandPhilosophy}
        />
      )}

      {/* E. SHOP BY CATEGORY */}
      <section className="max-w-[1440px] mx-auto px-5 md:px-10 py-20 md:py-28">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-12">
          <div>
            <p className="text-[11px] uppercase tracking-[0.24em] text-[var(--g-text-muted)] mb-2">
              {t.curatedWardrobe}
            </p>
            <h2 className="font-editorial text-4xl md:text-5xl text-[var(--g-text)]">
              {t.shopByCategory}
            </h2>
          </div>
          <p className="text-sm text-[var(--g-text-muted)] max-w-md">{t.categorySubtitle}</p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-6">
          {homeCategories.map((cat, idx) => (
            <motion.button
              key={cat.id}
              type="button"
              initial={prefersReduced ? undefined : { opacity: 0, y: 14 }}
              whileInView={prefersReduced ? undefined : { opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.1 }}
              transition={{ duration: 0.45, delay: Math.min(idx * 0.04, 0.2) }}
              onClick={() => navigate(`/collections?category=${encodeURIComponent(cat.name)}`)}
              className="group relative overflow-hidden text-left cursor-pointer bg-[var(--g-surface)]"
            >
              <EditorialImage
                src={cat.image}
                alt={cat.name}
                aspectClassName="aspect-[3/4]"
                imgClassName="group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-4 md:p-6 flex items-end justify-between">
                <p className="font-editorial text-xl md:text-2xl text-white tracking-wide">
                  {localizeCategory(cat.name, lang)}
                </p>
                <ArrowRight className="w-4 h-4 text-white opacity-75 group-hover:translate-x-1 transition-transform" />
              </div>
            </motion.button>
          ))}
        </div>
      </section>

      {/* F. CAMPAIGN BANNER */}
      {activeCampaignBanner && (
        <section className="relative min-h-[70vh] w-full overflow-hidden bg-[#0A0A0A] flex items-center">
          <picture className="absolute inset-0 block w-full h-full">
            {activeCampaignBanner.mobileImage && (
              <source media="(max-width: 639px)" srcSet={activeCampaignBanner.mobileImage} />
            )}
            {activeCampaignBanner.tabletImage && (
              <source media="(max-width: 1023px)" srcSet={activeCampaignBanner.tabletImage} />
            )}
            <img
              src={activeCampaignBanner.image}
              alt={activeCampaignBanner.headline}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-center"
            />
          </picture>
          <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/45 to-black/20" />

          <div className="relative z-10 max-w-[1440px] mx-auto w-full px-6 md:px-12 py-24">
            <motion.div
              initial={prefersReduced ? undefined : { opacity: 0, y: 20 }}
              whileInView={prefersReduced ? undefined : { opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
              className="max-w-xl"
            >
              <p className="text-[11px] uppercase tracking-[0.26em] text-white/75 mb-4">
                {t.campaignLookbook}
              </p>
              <h2 className="font-editorial text-4xl sm:text-5xl md:text-6xl text-white leading-[1.06] [text-wrap:balance]">
                {activeCampaignBanner.headline}
              </h2>
              <p className="mt-5 text-base md:text-lg text-white/85 leading-relaxed">
                {activeCampaignBanner.description}
              </p>
              <button
                type="button"
                onClick={() => navigate(activeCampaignBanner.ctaHref)}
                className="mt-8 px-8 py-3.5 bg-white text-[#0A0A0A] text-xs uppercase tracking-[0.2em] hover:bg-neutral-200 transition-colors cursor-pointer"
              >
                {activeCampaignBanner.ctaLabel}
              </button>
            </motion.div>
          </div>
        </section>
      )}

      {/* G. BESTSELLERS CAROUSEL */}
      <section className="max-w-[1440px] mx-auto px-5 md:px-10 py-20 md:py-28">
        <div className="flex items-end justify-between gap-4 mb-10">
          <div>
            <p className="text-[11px] uppercase tracking-[0.24em] text-[var(--g-text-muted)] mb-2">
              {t.signaturePieces}
            </p>
            <h2 className="font-editorial text-4xl md:text-5xl text-[var(--g-text)]">
              {t.iconsTitle}
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => scrollCarousel(-1)}
              aria-label="Scroll bestsellers left"
              className="w-11 h-11 border border-[var(--g-border)] flex items-center justify-center hover:bg-[var(--g-accent)] hover:text-[var(--g-accent-text)] transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" strokeWidth={1.4} />
            </button>
            <button
              type="button"
              onClick={() => scrollCarousel(1)}
              aria-label="Scroll bestsellers right"
              className="w-11 h-11 border border-[var(--g-border)] flex items-center justify-center hover:bg-[var(--g-accent)] hover:text-[var(--g-accent-text)] transition-colors cursor-pointer"
            >
              <ArrowRight className="w-4 h-4" strokeWidth={1.4} />
            </button>
          </div>
        </div>

        <div
          ref={carouselRef}
          className="flex gap-6 overflow-x-auto no-scrollbar scroll-smooth pb-2"
        >
          {bestsellers.map((prod, idx) => (
            <div key={prod.id} className="w-[72vw] sm:w-[44vw] lg:w-[23.5%] shrink-0">
              <ProductCard product={prod} index={idx} />
            </div>
          ))}
        </div>
      </section>

      {/* H. BRAND STATEMENT (SEGO WORDMARK ARTWORK) */}
      <section className="bg-[var(--g-surface)] border-y border-[var(--g-border)] py-24 md:py-32 px-6">
        <motion.div
          initial={prefersReduced ? undefined : { opacity: 0, y: 18 }}
          whileInView={prefersReduced ? undefined : { opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
          className="max-w-4xl mx-auto text-center flex flex-col items-center"
        >
          <img
            src={brandGraphic}
            alt="GUTTIANS — Where Civilization Begins"
            className="w-72 sm:w-[420px] md:w-[580px] h-auto object-contain dark:invert select-none mb-6"
          />
          <p className="font-editorial text-3xl sm:text-5xl md:text-6xl tracking-[0.08em] text-[var(--g-text)] leading-tight">
            {homepage?.brandStatement.subtitle || 'WHERE CIVILIZATION BEGINS.'}
          </p>
        </motion.div>
      </section>

      {/* I. NEWSLETTER */}
      <section className="max-w-3xl mx-auto px-6 py-20 md:py-28 text-center">
        <p className="text-[11px] uppercase tracking-[0.26em] text-[var(--g-text-muted)] mb-3">
          {t.privateInvitations}
        </p>
        <h2 className="font-editorial text-3xl sm:text-5xl text-[var(--g-text)]">{t.enterWorld}</h2>
        <p className="mt-4 text-sm sm:text-base text-[var(--g-text-secondary)] max-w-xl mx-auto leading-relaxed">
          {t.newsletterDesc}
        </p>

        <form
          onSubmit={handleNewsletterSubmit}
          className="mt-9 flex flex-col sm:flex-row gap-3 max-w-lg mx-auto"
        >
          <input
            type="email"
            required
            value={newsletterEmail}
            onChange={(e) => setNewsletterEmail(e.target.value)}
            placeholder={t.newsletterPlaceholder}
            aria-label={t.newsletterPlaceholder}
            className="flex-1 px-4 py-3.5 bg-transparent border border-[var(--g-border)] text-sm text-[var(--g-text)] placeholder:text-[var(--g-text-muted)] focus:outline-none focus:border-[var(--g-text)]"
          />
          <button
            type="submit"
            disabled={newsletterState === 'loading'}
            className="px-7 py-3.5 bg-[var(--g-accent)] text-[var(--g-accent-text)] text-xs uppercase tracking-[0.2em] hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap"
          >
            {newsletterState === 'loading' ? t.subscribing : t.joinWorld}
          </button>
        </form>

        {newsletterMsg && (
          <p className="mt-4 text-sm text-[var(--g-text)]">
            {newsletterMsg}
          </p>
        )}
      </section>
    </div>
  );
}
