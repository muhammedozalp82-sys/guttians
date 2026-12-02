import { motion, useReducedMotion } from 'motion/react';
import { useStore } from '../context/StoreContext';
import { EditorialImage } from '../components/EditorialImage';

export function AboutPage() {
  const { pages, navigate, lang } = useStore();
  const about = pages.about;
  const prefersReduced = useReducedMotion();

  return (
    <div className="pt-20 bg-[#F5F2EC] text-[#34312E]">
      {/* Opening Editorial Hero */}
      <section className="max-w-[1440px] mx-auto px-6 md:px-10 py-16 md:py-24 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
        <motion.div
          initial={prefersReduced ? undefined : { opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
          className="lg:col-span-6 space-y-6"
        >
          <p className="text-[11px] uppercase tracking-[0.26em] text-[#A99A88]">
            {about?.subtitle || 'WHERE CIVILIZATION BEGINS.'}
          </p>
          <h1 className="font-editorial text-5xl sm:text-6xl md:text-7xl text-[#171717] leading-[1.03]">
            {lang === 'tr' ? 'GUTTIANS DÜNYASI.' : about?.title || 'THE WORLD OF GUTTIANS.'}
          </h1>
          <p className="text-base md:text-lg text-[#34312E] leading-[1.8] max-w-xl">
            {lang === 'tr'
              ? 'GUTTIANS yalnızca bir giyim markası değildir; modern feminenlik, mimari oranlar ve zamansız duruş üzerine kurulu bir yaşam vizyonudur.'
              : 'GUTTIANS is not simply a label for clothing. It is a perspective on modern femininity, architectural proportion, and quiet individuality.'}
          </p>
          <div className="pt-2">
            <img
              src="/assets/aistudio/guttians_logo_74de7627.png"
              alt="GUTTIANS Official Emblem"
              className="w-56 h-auto mix-blend-multiply"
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
      <section className="bg-[#E8E1D7]/45 border-y border-[#171717]/10 py-20 md:py-28">
        <div className="max-w-4xl mx-auto px-6 space-y-16">
          {(about?.sections ?? []).map((sec, idx) => (
            <motion.article
              key={sec.heading}
              initial={prefersReduced ? undefined : { opacity: 0, y: 16 }}
              whileInView={prefersReduced ? undefined : { opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.6 }}
              className="grid grid-cols-1 md:grid-cols-12 gap-6 items-baseline pb-12 border-b border-[#171717]/10 last:border-b-0 last:pb-0"
            >
              <div className="md:col-span-4">
                <p className="text-xs tracking-[0.2em] text-[#A99A88] tabular-nums mb-2">
                  0{idx + 1}.
                </p>
                <h2 className="font-editorial text-3xl text-[#171717]">{sec.heading}</h2>
              </div>
              <div className="md:col-span-8">
                <p className="text-base text-[#34312E] leading-[1.8]">{sec.body}</p>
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
          <p className="text-[11px] uppercase tracking-[0.24em] text-[#A99A88]">
            {lang === 'tr' ? 'Koleksiyon' : 'The Collection'}
          </p>
          <h2 className="font-editorial text-4xl md:text-5xl text-[#171717] leading-tight">
            {lang === 'tr'
              ? 'Zarafeti kendi kurallarıyla tanımlayan kadınlar için tasarlandı.'
              : 'Designed for women who define elegance on their own terms.'}
          </h2>
          <p className="text-sm text-[#34312E]/85 max-w-lg leading-relaxed">
            {lang === 'tr'
              ? 'Dış giyim, ipek elbiseler, kaşmir trikolar ve özel dikim takımlardan oluşan sezon silüetlerimizi keşfedin.'
              : 'Explore our current seasonal silhouettes across outerwear, silk dresses, cashmere knitwear, and coordinated tailoring.'}
          </p>
          <button
            type="button"
            onClick={() => navigate('/collections')}
            className="px-8 py-3.5 bg-[#171717] text-[#F5F2EC] text-xs uppercase tracking-[0.2em] hover:bg-[#34312E] transition-colors cursor-pointer"
          >
            {lang === 'tr' ? 'Koleksiyonu Keşfet' : 'Explore Collection'}
          </button>
        </div>
      </section>
    </div>
  );
}
