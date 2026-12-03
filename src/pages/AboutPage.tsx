import { motion, useReducedMotion } from 'motion/react';
import { useStore } from '../context/StoreContext';
import { EditorialImage } from '../components/EditorialImage';
import { localizeAboutSections } from '../i18n';

export function AboutPage() {
  const { pages, branding, navigate, lang } = useStore();
  const about = pages.about;
  const prefersReduced = useReducedMotion();
  const brandGraphic = branding?.mainLogo || '/assets/aistudio/guttians_logo_74de7627.png';

  return (
    <div className="pt-28 bg-[var(--g-canvas)] text-[var(--g-text)]">
      {/* Opening Editorial Hero */}
      <section className="max-w-[1440px] mx-auto px-6 md:px-10 py-16 md:py-24 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
        <motion.div
          initial={prefersReduced ? undefined : { opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
          className="lg:col-span-6 space-y-6"
        >
          <p className="text-[11px] uppercase tracking-[0.26em] text-[var(--g-text-muted)]">
            {about?.subtitle || 'WHERE CIVILIZATION BEGINS.'}
          </p>
          <h1 className="font-editorial text-5xl sm:text-6xl md:text-7xl text-[var(--g-text)] leading-[1.03]">
            {lang === 'tr' ? 'GUTTIANS DÜNYASI.' : about?.title || 'THE WORLD OF GUTTIANS.'}
          </h1>
          <p className="text-base md:text-lg text-[var(--g-text-secondary)] leading-[1.8] max-w-xl">
            {lang === 'tr'
              ? 'GUTTIANS yalnızca bir giyim markası değildir; modern feminenlik, mimari oranlar ve zamansız duruş üzerine kurulu bir yaşam vizyonudur.'
              : 'GUTTIANS is not simply a label for clothing. It is a perspective on modern femininity, architectural proportion, and quiet individuality.'}
          </p>
          <div className="pt-2">
            <img
              src={brandGraphic}
              alt="GUTTIANS Official Emblem"
              className="w-56 h-auto dark:invert"
            />
          </div>
        </motion.div>

        <div className="lg:col-span-6">
          <EditorialImage
            src={about?.editorialImage || '/src/assets/images/hero_atelier_ivory_1796155629492.jpg'}
            alt="The World of GUTTIANS"
            aspectClassName="aspect-[4/3]"
            priority
          />
        </div>
      </section>

      {/* Story Sections */}
      <section className="bg-[var(--g-surface)] border-y border-[var(--g-border)] py-20 md:py-28">
        <div className="max-w-4xl mx-auto px-6 space-y-16">
          {localizeAboutSections(about?.sections ?? [], lang).map((sec, idx) => (
            <motion.article
              key={sec.heading}
              initial={prefersReduced ? undefined : { opacity: 0, y: 16 }}
              whileInView={prefersReduced ? undefined : { opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.6 }}
              className="grid grid-cols-1 md:grid-cols-12 gap-6 items-baseline pb-12 border-b border-[var(--g-border)] last:border-b-0 last:pb-0"
            >
              <div className="md:col-span-4">
                <p className="text-xs tracking-[0.2em] text-[var(--g-text-muted)] tabular-nums mb-2">
                  0{idx + 1}.
                </p>
                <h2 className="font-editorial text-3xl text-[var(--g-text)]">{sec.heading}</h2>
              </div>
              <div className="md:col-span-8">
                <p className="text-base text-[var(--g-text-secondary)] leading-[1.8]">{sec.body}</p>
              </div>
            </motion.article>
          ))}
        </div>
      </section>

      {/* Editorial Closing CTA */}
      <section className="max-w-[1440px] mx-auto px-6 md:px-10 py-20 md:py-28 grid grid-cols-1 md:grid-cols-12 gap-10 items-center">
        <div className="md:col-span-5">
          <EditorialImage
            src="/src/assets/images/lookbook_draped_dress_1796155629943.jpg"
            alt="GUTTIANS Draped Silk Silhouette"
            aspectClassName="aspect-[3/4]"
          />
        </div>
        <div className="md:col-span-7 md:pl-12 space-y-6">
          <p className="text-[11px] uppercase tracking-[0.24em] text-[var(--g-text-muted)]">
            {lang === 'tr' ? 'Koleksiyon' : 'The Collection'}
          </p>
          <h2 className="font-editorial text-4xl md:text-5xl text-[var(--g-text)] leading-tight">
            {lang === 'tr'
              ? 'Zarafeti kendi kurallarıyla tanımlayan kadınlar için tasarlandı.'
              : 'Designed for women who define elegance on their own terms.'}
          </h2>
          <p className="text-sm text-[var(--g-text-secondary)] max-w-lg leading-relaxed">
            {lang === 'tr'
              ? 'Dış giyim, ipek elbiseler, kaşmir trikolar ve özel dikim takımlardan oluşan sezon silüetlerimizi keşfedin.'
              : 'Explore our current seasonal silhouettes across outerwear, silk dresses, cashmere knitwear, and coordinated tailoring.'}
          </p>
          <button
            type="button"
            onClick={() => navigate('/collections')}
            className="px-8 py-3.5 bg-[var(--g-accent)] text-[var(--g-accent-text)] text-xs uppercase tracking-[0.2em] hover:opacity-90 transition-opacity cursor-pointer"
          >
            {lang === 'tr' ? 'Koleksiyonu Keşfet' : 'Explore Collection'}
          </button>
        </div>
      </section>
    </div>
  );
}
