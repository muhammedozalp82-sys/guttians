import { useState } from 'react';
import { useStore } from '../context/StoreContext';
import { CORPORATE_FALLBACK, getBilingualPolicyPage, UI_TEXT } from '../i18n';

const POLICY_NAV_SLUGS = [
  { slug: 'contact', en: 'Contact & Details', tr: 'İletişim Bilgileri' },
  { slug: 'company-info', en: 'Company & Address', tr: 'Firma & Adres Bilgileri' },
  { slug: 'shipping', en: 'Delivery & Shipping', tr: 'Teslimat & Kargo' },
  { slug: 'returns', en: 'Cancellation & Returns', tr: 'İptal & İade Koşulları' },
  { slug: 'distance-sales-agreement', en: 'Distance Sales Agreement', tr: 'Mesafeli Satış Sözleşmesi' },
  { slug: 'terms', en: 'Terms & Sales Policies', tr: 'Satış Politikaları' },
  { slug: 'privacy', en: 'Privacy Policy', tr: 'Gizlilik Politikası' },
];

export function CustomerServicePage({ slug }: { slug: string }) {
  const { pages, settings, navigate, lang } = useStore();
  const pageData = getBilingualPolicyPage(slug, lang, settings, pages[slug]);
  const t = UI_TEXT[lang];
  const s = { ...CORPORATE_FALLBACK, ...(settings || {}) };

  const [contactForm, setContactForm] = useState({
    name: '',
    email: '',
    subject: '',
    message: '',
  });
  const [contactState, setContactState] = useState<'idle' | 'submitting' | 'sent' | 'error'>('idle');
  const [contactMsg, setContactMsg] = useState('');

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setContactState('submitting');
    setContactMsg('');
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(contactForm),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setContactState('error');
        setContactMsg(
          data.error ||
            (lang === 'tr' ? 'Lütfen form bilgilerini kontrol edin.' : 'Please check your message details.')
        );
      } else {
        setContactState('sent');
        setContactMsg(t.contact.sentMsg);
        setContactForm({ name: '', email: '', subject: '', message: '' });
      }
    } catch {
      setContactState('error');
      setContactMsg(
        lang === 'tr' ? 'Mesajınız şu an gönderilemiyor.' : 'Unable to submit your inquiry right now.'
      );
    }
  };

  const PolicyQuickNav = (
    <div className="mb-10 pb-5 border-b border-[#171717]/10 flex flex-wrap gap-2">
      {POLICY_NAV_SLUGS.map((item) => {
        const active = slug === item.slug;
        return (
          <button
            key={item.slug}
            type="button"
            onClick={() => navigate(`/${item.slug}`)}
            className={`px-3 py-1.5 text-[11px] uppercase tracking-[0.14em] border transition-colors cursor-pointer ${
              active
                ? 'bg-[#171717] text-[#F5F2EC] border-[#171717]'
                : 'border-[#171717]/20 text-[#34312E] hover:border-[#171717] hover:text-[#171717]'
            }`}
          >
            {lang === 'tr' ? item.tr : item.en}
          </button>
        );
      })}
    </div>
  );

  if (slug === 'contact') {
    return (
      <div className="pt-28 pb-24 px-6 bg-[#F5F2EC] text-[#34312E] min-h-screen">
        <div className="max-w-5xl mx-auto">
          {PolicyQuickNav}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-14">
            <div className="lg:col-span-5 space-y-6">
              <p className="text-[11px] uppercase tracking-[0.24em] text-[#A99A88]">{t.contact.kicker}</p>
              <h1 className="font-editorial text-4xl md:text-5xl text-[#171717]">{t.contact.title}</h1>
              <p className="text-sm leading-relaxed text-[#34312E]/85">{t.contact.intro}</p>

              <div className="pt-4 border-t border-[#171717]/10 space-y-4 text-sm">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.18em] text-[#A99A88]">
                    {t.contact.legalTitle}
                  </p>
                  <p className="mt-1 text-[#171717] font-medium">{s.companyName} (GUTTIANS)</p>
                </div>

                <div>
                  <p className="text-[11px] uppercase tracking-[0.18em] text-[#A99A88]">
                    {t.contact.taxLabel}
                  </p>
                  <p className="mt-1 text-[#171717] tabular-nums">
                    {s.taxOffice} / {s.taxNumber}
                  </p>
                </div>

                <div>
                  <p className="text-[11px] uppercase tracking-[0.18em] text-[#A99A88]">
                    {t.contact.addressLabel}
                  </p>
                  <p className="mt-1 text-[#34312E]/85 leading-relaxed">{s.studioAddress}</p>
                </div>

                <div>
                  <p className="text-[11px] uppercase tracking-[0.18em] text-[#A99A88]">
                    {t.contact.emailLabel}
                  </p>
                  <a href={`mailto:${s.supportEmail}`} className="mt-1 inline-block text-[#171717] underline underline-offset-4">
                    {s.supportEmail}
                  </a>
                </div>

                <div>
                  <p className="text-[11px] uppercase tracking-[0.18em] text-[#A99A88]">
                    {t.contact.phoneLabel}
                  </p>
                  <p className="mt-1 text-[#171717] tabular-nums">+90 545 850 33 96</p>
                  <p className="text-[#171717] tabular-nums">+44 7846 861639</p>
                </div>

                <div>
                  <p className="text-[11px] uppercase tracking-[0.18em] text-[#A99A88]">
                    {t.contact.hoursLabel}
                  </p>
                  <p className="mt-1 text-[#171717]">
                    {lang === 'tr' ? 'Pazartesi – Pazar : 7/24 Açık' : 'Monday – Sunday : Open 24/7'}
                  </p>
                </div>

                <div>
                  <p className="text-[11px] uppercase tracking-[0.18em] text-[#A99A88]">
                    {t.contact.carriersLabel}
                  </p>
                  <p className="mt-1 text-xs text-[#34312E]/85 leading-relaxed">{t.contact.carriersUS}</p>
                  <p className="mt-1 text-xs text-[#34312E]/85 leading-relaxed">{t.contact.carriersTR}</p>
                </div>

                <div className="pt-2 flex flex-wrap gap-4 text-xs uppercase tracking-[0.14em]">
                  <a
                    href={s.instagramUrl || 'https://www.instagram.com/guttians/'}
                    target="_blank"
                    rel="noreferrer"
                    className="underline underline-offset-4 hover:opacity-70"
                  >
                    Instagram
                  </a>
                  <a
                    href={s.tiktokUrl || 'https://www.tiktok.com/@guttians'}
                    target="_blank"
                    rel="noreferrer"
                    className="underline underline-offset-4 hover:opacity-70"
                  >
                    TikTok
                  </a>
                  <a
                    href={s.linkedinUrl || 'https://uk.linkedin.com/in/guttians-ltd-31a662298'}
                    target="_blank"
                    rel="noreferrer"
                    className="underline underline-offset-4 hover:opacity-70"
                  >
                    LinkedIn
                  </a>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 border border-[#171717]/15 bg-[#E8E1D7]/30 p-6 md:p-10 h-fit">
              <h2 className="font-editorial text-3xl text-[#171717] mb-6">{t.contact.formTitle}</h2>
              <form onSubmit={handleContactSubmit} className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] uppercase tracking-[0.16em] mb-1.5">
                      {t.contact.name}
                    </label>
                    <input
                      required
                      type="text"
                      value={contactForm.name}
                      onChange={(e) => setContactForm({ ...contactForm, name: e.target.value })}
                      className="w-full px-3.5 py-3 bg-[#F5F2EC] border border-[#171717]/20 text-sm focus:outline-none focus:border-[#171717]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] uppercase tracking-[0.16em] mb-1.5">
                      {t.contact.email}
                    </label>
                    <input
                      required
                      type="email"
                      value={contactForm.email}
                      onChange={(e) => setContactForm({ ...contactForm, email: e.target.value })}
                      className="w-full px-3.5 py-3 bg-[#F5F2EC] border border-[#171717]/20 text-sm focus:outline-none focus:border-[#171717]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-[0.16em] mb-1.5">
                    {t.contact.subject}
                  </label>
                  <input
                    required
                    type="text"
                    value={contactForm.subject}
                    onChange={(e) => setContactForm({ ...contactForm, subject: e.target.value })}
                    className="w-full px-3.5 py-3 bg-[#F5F2EC] border border-[#171717]/20 text-sm focus:outline-none focus:border-[#171717]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-[0.16em] mb-1.5">
                    {t.contact.message}
                  </label>
                  <textarea
                    required
                    rows={5}
                    value={contactForm.message}
                    onChange={(e) => setContactForm({ ...contactForm, message: e.target.value })}
                    className="w-full px-3.5 py-3 bg-[#F5F2EC] border border-[#171717]/20 text-sm focus:outline-none focus:border-[#171717]"
                  />
                </div>
                {contactMsg && (
                  <p className={`text-xs ${contactState === 'error' ? 'text-rose-700' : 'text-[#171717]'}`}>
                    {contactMsg}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={contactState === 'submitting'}
                  className="px-8 py-3.5 bg-[#171717] text-[#F5F2EC] text-xs uppercase tracking-[0.2em] hover:bg-[#34312E] transition-colors cursor-pointer"
                >
                  {contactState === 'submitting' ? t.contact.sending : t.contact.send}
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="pt-28 pb-24 px-6 bg-[#F5F2EC] text-[#34312E] min-h-screen">
      <div className="max-w-4xl mx-auto">
        {PolicyQuickNav}

        <p className="text-[11px] uppercase tracking-[0.24em] text-[#A99A88] mb-2">
          {pageData?.subtitle || (lang === 'tr' ? 'Müşteri Bilgilendirme' : 'Client Information')}
        </p>
        <h1 className="font-editorial text-4xl md:text-5xl text-[#171717] mb-8">
          {pageData?.title || (lang === 'tr' ? 'Müşteri Hizmetleri' : 'Client Care')}
        </h1>

        {pageData?.notice && (
          <div className="mb-10 p-4 border border-[#171717]/15 bg-[#E8E1D7]/55 text-xs text-[#34312E] leading-relaxed">
            {pageData.notice}
          </div>
        )}

        <div className="space-y-8 divide-y divide-[#171717]/10">
          {(pageData?.sections ?? []).map((sec) => (
            <section key={sec.heading} className="pt-8 first:pt-0">
              <h2 className="font-editorial text-2xl text-[#171717] mb-3">{sec.heading}</h2>
              <p className="text-sm md:text-base leading-[1.85] text-[#34312E] whitespace-pre-line">
                {sec.body}
              </p>
            </section>
          ))}
        </div>

        {/* Highlighted Corporate Summary Box on Policy Pages */}
        <div className="mt-12 p-6 border border-[#171717]/15 bg-[#E8E1D7]/35 space-y-2 text-xs text-[#34312E] leading-relaxed">
          <p className="uppercase tracking-[0.18em] text-[#A99A88]">
            {lang === 'tr' ? 'Resmi Satıcı & 7/24 İletişim Özeti' : 'Official Seller & 24/7 Support Summary'}
          </p>
          <p className="text-[#171717] font-medium">
            {s.companyName} (GUTTIANS) · {s.taxOffice} / {s.taxNumber}
          </p>
          <p>{s.studioAddress}</p>
          <p>
            {s.supportEmail} · +90 545 850 33 96 / +44 7846 861639 ·{' '}
            {lang === 'tr' ? 'Pazartesi – Pazar: 7/24 Açık' : 'Monday – Sunday: Open 24/7'}
          </p>
        </div>

        {slug === 'size-guide' && (
          <div className="mt-12 pt-10 border-t border-[#171717]/15">
            <h2 className="font-editorial text-2xl text-[#171717] mb-5">
              {lang === 'tr'
                ? 'ABD Kadın Giyim Ölçü Tablosu (İnç)'
                : 'United States Measurement Chart (Inches)'}
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse tabular-nums">
                <thead>
                  <tr className="border-b border-[#171717]/20 uppercase tracking-[0.14em] text-[#34312E]">
                    <th className="py-3 pr-4">{lang === 'tr' ? 'Beden' : 'Size'}</th>
                    <th className="py-3 pr-4">US</th>
                    <th className="py-3 pr-4">{lang === 'tr' ? 'Göğüs' : 'Bust'}</th>
                    <th className="py-3 pr-4">{lang === 'tr' ? 'Bel' : 'Waist'}</th>
                    <th className="py-3">{lang === 'tr' ? 'Kalça' : 'Hip'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#171717]/10">
                  {[
                    ['XS', '0–2', '31.5–32.5"', '24.5–25.5"', '34.5–35.5"'],
                    ['S', '4', '33.5"', '26.5"', '36.5"'],
                    ['M', '6–8', '35–36"', '28–29"', '38–39"'],
                    ['L', '10', '37.5"', '30.5"', '40.5"'],
                    ['XL', '12–14', '39.5–41"', '32.5–34"', '42.5–44"'],
                    ['XXL', '16', '43"', '36"', '46"'],
                  ].map((r) => (
                    <tr key={r[0]}>
                      <td className="py-3 pr-4 font-medium">{r[0]}</td>
                      <td className="py-3 pr-4">{r[1]}</td>
                      <td className="py-3 pr-4">{r[2]}</td>
                      <td className="py-3 pr-4">{r[3]}</td>
                      <td className="py-3">{r[4]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <div className="mt-14 pt-8 border-t border-[#171717]/10 flex flex-wrap gap-6 text-xs uppercase tracking-[0.16em]">
          <button
            type="button"
            onClick={() => navigate('/contact')}
            className="underline underline-offset-4 hover:opacity-70 cursor-pointer"
          >
            {lang === 'tr' ? 'Müşteri Hizmetleri ile İletişim' : 'Contact Client Care'}
          </button>
          <button
            type="button"
            onClick={() => navigate('/collections')}
            className="underline underline-offset-4 hover:opacity-70 cursor-pointer"
          >
            {lang === 'tr' ? 'Koleksiyonlara Dön' : 'Return to Collections'}
          </button>
        </div>
      </div>
    </div>
  );
}
