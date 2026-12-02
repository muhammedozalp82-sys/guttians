import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion, useScroll, useTransform } from 'motion/react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { EditorialImage } from '../components/EditorialImage';
import { ProductCard } from '../components/ProductCard';
import { localizeCategory, UI_TEXT } from '../i18n';
import type { HomepageCMS } from '../types';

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
    <section ref={storyRef} className="bg-[#E8E1D7]/55 border-y border-[#171717]/10">
      <div className="max-w-[1440px] mx-auto grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-6 overflow-hidden relative min-h-[460px] lg:min-h-[680px]">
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
            <p className="text-[11px] uppercase tracking-[0.24em] text-[#A99A88] mb-5">{label}</p>
            <h2 className="font-editorial text-4xl md:text-5xl text-[#171717] leading-[1.08] whitespace-pre-line [text-wrap:balance]">
              {story.headline}
            </h2>
            <p className="mt-6 text-base text-[#34312E] leading-[1.75]">
              “{story.body}”
            </p>
            <button
              type="button"
              onClick={() => onNavigate(story.ctaHref)}
              className="mt-10 px-8 py-3.5 bg-[#171717] text-[#F5F2EC] text-xs uppercase tracking-[0.2em] hover:bg-[#34312E] transition-colors cursor-pointer"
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
  const { homepage, products, categories, navigate, lang } = useStore();
  const t = UI_TEXT[lang].home;
  const [slideIdx, setSlideIdx] = useState(0);
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterState, setNewsletterState] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [newsletterMsg, setNewsletterMsg] = useState('');
  const carouselRef = useRef<HTMLDivElement>(null);
  const prefersReduced = useReducedMotion();

  const slides = homepage?.heroSlides ?? [];
  const activeSlide = slides[slideIdx % Math.max(1, slides.length)];

  useEffect(() => {
    if (slides.length <= 1 || prefersReduced) return;
    const timer = window.setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % slides.length);
    }, 7500);
    return () => window.clearInterval(timer);
  }, [slides.length, prefersReduced]);

  const newArrivals = products.filter((p) => p.isNewArrival).slice(0, 4);
  const bestsellers = products.filter((p) => p.isBestseller);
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
        body: JSON.stringify({ email: newsletterEmail }),
      });
      const data = (await res.json()) as { message?: string; error?: string };
      if (res.ok) {
        setNewsletterState('success');
        setNewsletterMsg(data.message || 'You are now inside the world of GUTTIANS.');
        setNewsletterEmail('');
      } else {
        setNewsletterState('error');
        setNewsletterMsg(data.error || 'Please enter a valid email address.');
      }
    } catch {
      setNewsletterState('error');
      setNewsletterMsg('Unable to connect right now.');
    }
  };

  const marqueeItems =
    lang === 'tr'
      ? [
          'GUTTIANS DÜNYASINI KEŞFEDİN.',
          'YENİ KOLEKSİYON ŞİMDİ SATIŞTA.',
          'GÜNDELİK ZARAFETE YENİ BİR BAKIŞ AÇISI.',
        ]
      : homepage?.marqueeMessages ?? [
          'DISCOVER THE WORLD OF GUTTIANS.',
          'NEW COLLECTION NOW AVAILABLE.',
          'A NEW PERSPECTIVE ON EVERYDAY ELEGANCE.',
        ];

  return (
    <div className="bg-[#F5F2EC] text-[#34312E]">
      {/* A. CINEMATIC HERO SECTION */}
      <section className="relative h-[94vh] min-h-[620px] max-h-[1080px] w-full overflow-hidden bg-[#171717]">
        <AnimatePresence mode="wait">
          {activeSlide && (
            <motion.div
              key={activeSlide.id}
              initial={prefersReduced ? { opacity: 1 } : { opacity: 0.4, scale: 1.06 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={prefersReduced ? { opacity: 0 } : { opacity: 0.3 }}
              transition={{ duration: 1.3, ease: [0.16, 1, 0.3, 1] }}
              className="absolute inset-0"
            >
              <img
                src={activeSlide.image}
                alt={activeSlide.headline}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-center"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/25 to-black/35" />
            </motion.div>
          )}
        </AnimatePresence>

        {/* Hero Overlay Copy */}
        {activeSlide && (
          <div className="relative z-10 h-full max-w-[1440px] mx-auto px-6 md:px-12 pb-14 md:pb-20 pt-28 flex flex-col justify-end">
            <div className="max-w-3xl">
              <motion.p
                key={`${activeSlide.id}-sub`}
                initial={prefersReduced ? undefined : { opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.7, delay: 0.12, ease: [0.16, 1, 0.3, 1] }}
                className="text-xs md:text-sm uppercase tracking-[0.26em] text-[#F5F2EC]/90 mb-4"
              >
                {activeSlide.subheading}
              </motion.p>

              <motion.h1
                key={`${activeSlide.id}-head`}
                initial={prefersReduced ? undefined : { opacity: 0, y: 22 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.85, delay: 0.24, ease: [0.16, 1, 0.3, 1] }}
                className="font-editorial text-4xl sm:text-6xl md:text-7xl font-normal tracking-[0.04em] text-[#FFFFFF] leading-[1.03] [text-wrap:balance]"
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
                  className="px-8 py-3.5 bg-[#F5F2EC] text-[#171717] text-xs uppercase tracking-[0.2em] hover:bg-[#FFFFFF] transition-colors cursor-pointer whitespace-nowrap"
                >
                  {activeSlide.primaryCtaLabel}
                </button>
                <button
                  type="button"
                  onClick={() => navigate(activeSlide.secondaryCtaHref)}
                  className="px-8 py-3.5 border border-[#F5F2EC]/75 text-[#F5F2EC] text-xs uppercase tracking-[0.2em] hover:bg-[#F5F2EC]/15 transition-colors cursor-pointer whitespace-nowrap"
                >
                  {activeSlide.secondaryCtaLabel}
                </button>
              </motion.div>
            </div>

            {/* Slide Switcher */}
            {slides.length > 1 && (
              <div className="mt-8 md:mt-0 md:absolute md:right-12 md:bottom-20 flex items-center gap-4 text-xs tracking-[0.2em] text-[#F5F2EC]/85">
                {slides.map((s, idx) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSlideIdx(idx)}
                    aria-label={`View campaign slide ${idx + 1}`}
                    className={`pb-1 border-b transition-all cursor-pointer tabular-nums ${
                      slideIdx === idx
                        ? 'border-[#FFFFFF] text-[#FFFFFF]'
                        : 'border-transparent text-[#F5F2EC]/55 hover:text-[#F5F2EC]'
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
      <div className="bg-[#171717] text-[#F5F2EC] py-3.5 overflow-hidden border-b border-[#F5F2EC]/10">
        <div className="animate-guttians-marquee">
          {[...marqueeItems, ...marqueeItems, ...marqueeItems, ...marqueeItems].map((msg, i) => (
            <span
              key={`${msg}-${i}`}
              className="mx-8 text-[11px] uppercase tracking-[0.24em] whitespace-nowrap text-[#F5F2EC]/90"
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
            <p className="text-[11px] uppercase tracking-[0.24em] text-[#A99A88] mb-2">
              {t.latestReleases}
            </p>
            <h2 className="font-editorial text-4xl md:text-5xl text-[#171717] tracking-[0.02em]">
              {t.newArrivalsTitle}
            </h2>
            <p className="mt-2 text-sm text-[#34312E]/80">{t.newArrivalsDesc}</p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/collections?category=New+Arrivals')}
            className="text-xs uppercase tracking-[0.2em] text-[#171717] border-b border-[#171717] pb-1 self-start md:self-auto hover:opacity-70 transition-opacity cursor-pointer whitespace-nowrap"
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
      {homepage?.editorialStory && (
        <EditorialStorySection
          story={homepage.editorialStory}
          onNavigate={navigate}
          label={t.brandPhilosophy}
        />
      )}

      {/* E. SHOP BY CATEGORY */}
      <section className="max-w-[1440px] mx-auto px-5 md:px-10 py-20 md:py-28">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-12">
          <div>
            <p className="text-[11px] uppercase tracking-[0.24em] text-[#A99A88] mb-2">
              {t.curatedWardrobe}
            </p>
            <h2 className="font-editorial text-4xl md:text-5xl text-[#171717]">
              {t.shopByCategory}
            </h2>
          </div>
          <p className="text-sm text-[#34312E]/75 max-w-md">{t.categorySubtitle}</p>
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
              className="group relative overflow-hidden text-left cursor-pointer bg-[#E8E1D7]"
            >
              <EditorialImage
                src={cat.image}
                alt={cat.name}
                aspectClassName="aspect-[3/4]"
                imgClassName="group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-4 md:p-6 flex items-end justify-between">
                <div>
                  <p className="font-editorial text-xl md:text-2xl text-[#FFFFFF] tracking-wide">
                    {localizeCategory(cat.name, lang)}
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-[#F5F2EC] opacity-75 group-hover:translate-x-1 transition-transform" />
              </div>
            </motion.button>
          ))}
        </div>
      </section>

      {/* F. CAMPAIGN BANNER */}
      {homepage?.campaignBanner && (
        <section className="relative min-h-[70vh] w-full overflow-hidden bg-[#171717] flex items-center">
          <img
            src={homepage.campaignBanner.image}
            alt={homepage.campaignBanner.headline}
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-black/75 via-black/40 to-black/20" />

          <div className="relative z-10 max-w-[1440px] mx-auto w-full px-6 md:px-12 py-24">
            <motion.div
              initial={prefersReduced ? undefined : { opacity: 0, y: 20 }}
              whileInView={prefersReduced ? undefined : { opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
              className="max-w-xl"
            >
              <p className="text-[11px] uppercase tracking-[0.26em] text-[#E8E1D7] mb-4">
                {t.campaignLookbook}
              </p>
              <h2 className="font-editorial text-4xl sm:text-5xl md:text-6xl text-[#FFFFFF] leading-[1.06] [text-wrap:balance]">
                {homepage.campaignBanner.headline}
              </h2>
              <p className="mt-5 text-base md:text-lg text-[#F5F2EC]/85 leading-relaxed">
                {homepage.campaignBanner.description}
              </p>
              <button
                type="button"
                onClick={() => navigate(homepage.campaignBanner.ctaHref)}
                className="mt-8 px-8 py-3.5 bg-[#F5F2EC] text-[#171717] text-xs uppercase tracking-[0.2em] hover:bg-[#FFFFFF] transition-colors cursor-pointer"
              >
                {homepage.campaignBanner.ctaLabel}
              </button>
            </motion.div>
          </div>
        </section>
      )}

      {/* G. BESTSELLERS CAROUSEL */}
      <section className="max-w-[1440px] mx-auto px-5 md:px-10 py-20 md:py-28">
        <div className="flex items-end justify-between gap-4 mb-10">
          <div>
            <p className="text-[11px] uppercase tracking-[0.24em] text-[#A99A88] mb-2">
              {t.signaturePieces}
            </p>
            <h2 className="font-editorial text-4xl md:text-5xl text-[#171717]">{t.iconsTitle}</h2>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => scrollCarousel(-1)}
              aria-label="Scroll bestsellers left"
              className="w-11 h-11 border border-[#171717]/25 flex items-center justify-center hover:bg-[#171717] hover:text-[#F5F2EC] transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" strokeWidth={1.4} />
            </button>
            <button
              type="button"
              onClick={() => scrollCarousel(1)}
              aria-label="Scroll bestsellers right"
              className="w-11 h-11 border border-[#171717]/25 flex items-center justify-center hover:bg-[#171717] hover:text-[#F5F2EC] transition-colors cursor-pointer"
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

      {/* H. BRAND STATEMENT */}
      <section className="bg-[#E8E1D7]/45 border-y border-[#171717]/10 py-24 md:py-32 px-6">
        <motion.div
          initial={prefersReduced ? undefined : { opacity: 0, y: 18 }}
          whileInView={prefersReduced ? undefined : { opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
          className="max-w-4xl mx-auto text-center flex flex-col items-center"
        >
          <img
            src="/assets/aistudio/guttians_logo_74de7627.png"
            alt="GUTTIANS — Where Civilization Begins"
            className="w-64 sm:w-80 md:w-96 h-auto mix-blend-multiply select-none mb-6"
          />
          <p className="font-editorial text-3xl sm:text-5xl md:text-6xl tracking-[0.08em] text-[#171717] leading-tight">
            {homepage?.brandStatement.subtitle || 'WHERE CIVILIZATION BEGINS.'}
          </p>
        </motion.div>
      </section>

      {/* I. NEWSLETTER */}
      <section className="max-w-3xl mx-auto px-6 py-20 md:py-28 text-center">
        <p className="text-[11px] uppercase tracking-[0.26em] text-[#A99A88] mb-3">
          {t.privateInvitations}
        </p>
        <h2 className="font-editorial text-3xl sm:text-5xl text-[#171717]">{t.enterWorld}</h2>
        <p className="mt-4 text-sm sm:text-base text-[#34312E]/80 max-w-xl mx-auto leading-relaxed">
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
            className="flex-1 px-4 py-3.5 bg-transparent border border-[#171717]/25 text-sm text-[#171717] placeholder:text-[#34312E]/45 focus:outline-none focus:border-[#171717]"
          />
          <button
            type="submit"
            disabled={newsletterState === 'loading'}
            className="px-7 py-3.5 bg-[#171717] text-[#F5F2EC] text-xs uppercase tracking-[0.2em] hover:bg-[#34312E] transition-colors cursor-pointer whitespace-nowrap"
          >
            {newsletterState === 'loading' ? t.subscribing : t.joinWorld}
          </button>
        </form>

        {newsletterMsg && (
          <p
            className={`mt-4 text-sm ${
              newsletterState === 'error' ? 'text-rose-700' : 'text-[#34312E]'
            }`}
          >
            {newsletterMsg}
          </p>
        )}
      </section>
    </div>
  );
}
