import { useState } from 'react';
import { useStore } from '../context/StoreContext';
import { CORPORATE_FALLBACK, localizeCategory, UI_TEXT } from '../i18n';

export function Footer() {
  const { navigate, settings, lang, setLang } = useStore();
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
  const [feedback, setFeedback] = useState('');

  const t = UI_TEXT[lang];
  const s = { ...CORPORATE_FALLBACK, ...(settings || {}) };

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setStatus('submitting');
    try {
      const res = await fetch('/api/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = (await res.json()) as { message?: string; error?: string };
      if (res.ok) {
        setStatus('success');
        setFeedback(
          data.message ||
            (lang === 'tr' ? 'GUTTIANS dünyasına hoş geldiniz.' : 'Welcome to the world of GUTTIANS.')
        );
        setEmail('');
      } else {
        setStatus('error');
        setFeedback(
          data.error || (lang === 'tr' ? 'Lütfen geçerli bir e-posta girin.' : 'Please enter a valid email.')
        );
      }
    } catch {
      setStatus('error');
      setFeedback(lang === 'tr' ? 'Şu an kayıt yapılamıyor.' : 'Unable to subscribe right now.');
    }
  };

  return (
    <footer className="bg-[#171717] text-[#F5F2EC] border-t border-[#F5F2EC]/10">
      <div className="max-w-[1440px] mx-auto px-6 md:px-10 py-16 md:py-20">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-14 border-b border-[#F5F2EC]/15">
          {/* Brand Column */}
          <div className="md:col-span-4 space-y-5">
            <div>
              <p className="font-editorial text-3xl tracking-[0.26em] text-[#F5F2EC]">GUTTIANS</p>
              <p className="mt-2 text-xs tracking-[0.22em] uppercase text-[#A99A88]">
                WHERE CIVILIZATION BEGINS.
              </p>
            </div>
            <p className="text-sm text-[#F5F2EC]/75 max-w-sm leading-relaxed">{t.footer.desc}</p>
            <div className="pt-2">
              <p className="text-[11px] uppercase tracking-[0.18em] text-[#A99A88] mb-2">
                {t.footer.joinTitle}
              </p>
              <form onSubmit={handleSubscribe} className="flex border-b border-[#F5F2EC]/30 pb-2 max-w-sm">
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={t.footer.emailPlaceholder}
                  aria-label={t.footer.emailPlaceholder}
                  className="flex-1 bg-transparent text-sm text-[#F5F2EC] placeholder:text-[#F5F2EC]/45 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={status === 'submitting'}
                  className="text-xs uppercase tracking-[0.18em] text-[#F5F2EC] hover:text-[#A99A88] transition-colors cursor-pointer pl-3 whitespace-nowrap"
                >
                  {status === 'submitting' ? t.footer.joining : t.footer.join}
                </button>
              </form>
              {feedback && (
                <p className={`mt-2 text-xs ${status === 'error' ? 'text-rose-300' : 'text-[#A99A88]'}`}>
                  {feedback}
                </p>
              )}
            </div>
          </div>

          {/* Shop */}
          <div className="md:col-span-2">
            <p className="text-[11px] uppercase tracking-[0.2em] text-[#A99A88] mb-4">{t.footer.shop}</p>
            <ul className="space-y-2.5 text-sm text-[#F5F2EC]/80">
              {[
                ['New Arrivals', '/collections?category=New+Arrivals'],
                ['Dresses', '/collections?category=Dresses'],
                ['Tops', '/collections?category=Tops'],
                ['Bottoms', '/collections?category=Bottoms'],
                ['Knitwear', '/collections?category=Knitwear'],
                ['Outerwear', '/collections?category=Outerwear'],
                ['Collections', '/collections'],
              ].map(([key, href]) => (
                <li key={key}>
                  <button
                    type="button"
                    onClick={() => navigate(href)}
                    className="hover:text-[#F5F2EC] transition-colors cursor-pointer text-left"
                  >
                    {key === 'Collections' ? t.nav.collections : localizeCategory(key, lang)}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Customer Care & Policies */}
          <div className="md:col-span-2">
            <p className="text-[11px] uppercase tracking-[0.2em] text-[#A99A88] mb-4">
              {t.footer.customerCare}
            </p>
            <ul className="space-y-2.5 text-sm text-[#F5F2EC]/80">
              {[
                [lang === 'tr' ? 'İletişim Bilgileri' : 'Contact Us', '/contact'],
                [lang === 'tr' ? 'Teslimat ve Kargo Koşulları' : 'Delivery & Shipping', '/shipping'],
                [lang === 'tr' ? 'İptal, İade ve Geri Ödeme' : 'Cancellation & Returns', '/returns'],
                [lang === 'tr' ? 'Beden Rehberi' : 'Size Guide', '/size-guide'],
                [lang === 'tr' ? 'Sıkça Sorulan Sorular' : 'FAQs', '/faq'],
                [lang === 'tr' ? 'Erişilebilirlik' : 'Accessibility', '/accessibility'],
              ].map(([label, href]) => (
                <li key={href}>
                  <button
                    type="button"
                    onClick={() => navigate(href)}
                    className="hover:text-[#F5F2EC] transition-colors cursor-pointer text-left"
                  >
                    {label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Company & Legal */}
          <div className="md:col-span-2">
            <p className="text-[11px] uppercase tracking-[0.2em] text-[#A99A88] mb-4">
              {t.footer.corporate}
            </p>
            <ul className="space-y-2.5 text-sm text-[#F5F2EC]/80">
              {[
                [lang === 'tr' ? 'Firma ve Adres Bilgileri' : 'Company & Legal Info', '/company-info'],
                [lang === 'tr' ? 'Mesafeli Satış Sözleşmesi' : 'Distance Sales Agreement', '/distance-sales-agreement'],
                [lang === 'tr' ? 'Satış Politikaları & Şartlar' : 'Terms & Sales Policies', '/terms'],
                [lang === 'tr' ? 'Gizlilik Politikası' : 'Privacy Policy', '/privacy'],
                [lang === 'tr' ? 'Hikâyemiz' : 'Our Story', '/about'],
                [lang === 'tr' ? 'Müşteri Hesabı' : 'Client Account', '/account'],
              ].map(([label, href]) => (
                <li key={href}>
                  <button
                    type="button"
                    onClick={() => navigate(href)}
                    className="hover:text-[#F5F2EC] transition-colors cursor-pointer text-left"
                  >
                    {label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Direct Contact & Social */}
          <div className="md:col-span-2">
            <p className="text-[11px] uppercase tracking-[0.2em] text-[#A99A88] mb-4">
              {t.footer.followUs}
            </p>
            <ul className="space-y-2 text-sm text-[#F5F2EC]/80">
              <li>
                <a
                  href={s.instagramUrl || 'https://www.instagram.com/guttians/'}
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-[#F5F2EC] transition-colors"
                >
                  Instagram
                </a>
              </li>
              <li>
                <a
                  href={s.tiktokUrl || 'https://www.tiktok.com/@guttians'}
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-[#F5F2EC] transition-colors"
                >
                  TikTok
                </a>
              </li>
              <li>
                <a
                  href={s.linkedinUrl || 'https://uk.linkedin.com/in/guttians-ltd-31a662298'}
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-[#F5F2EC] transition-colors"
                >
                  LinkedIn
                </a>
              </li>
            </ul>

            <div className="mt-6 space-y-1.5 text-xs text-[#F5F2EC]/70 leading-relaxed">
              <p className="text-[#F5F2EC]/90">{s.supportEmail}</p>
              <p>+90 545 850 33 96</p>
              <p>+44 7846 861639</p>
              <p className="text-[#A99A88]">
                {lang === 'tr' ? 'Pazartesi – Pazar: 7/24 Açık' : 'Monday – Sunday: 24/7'}
              </p>
            </div>
          </div>
        </div>

        {/* Official Corporate Registry Bar (Visible Across All Pages) */}
        <div className="py-5 border-b border-[#F5F2EC]/10 text-[11px] text-[#F5F2EC]/60 leading-relaxed flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="space-y-1">
            <p>
              <span className="text-[#A99A88] uppercase tracking-[0.14em] mr-2">
                {lang === 'tr' ? 'Resmi Firma:' : 'Legal Entity:'}
              </span>
              <span className="text-[#F5F2EC]/85">{s.companyName}</span>
              <span className="mx-2 opacity-40">·</span>
              <span>
                {t.footer.taxLabel}: {s.taxOffice} / {s.taxNumber}
              </span>
            </p>
            <p>
              <span className="text-[#A99A88] uppercase tracking-[0.14em] mr-2">
                {lang === 'tr' ? 'Adres:' : 'Address:'}
              </span>
              <span>{s.studioAddress}</span>
            </p>
          </div>

          <div className="text-[11px] text-[#F5F2EC]/65 space-y-1 lg:text-right">
            <p>
              <span className="text-[#A99A88] uppercase tracking-[0.14em] mr-1.5">US:</span>
              USPS, DHL Express
              <span className="mx-2 opacity-40">|</span>
              <span className="text-[#A99A88] uppercase tracking-[0.14em] mr-1.5">TR:</span>
              HEPSİJET, SÜRAT KARGO, DHL eCommerce, Yurtiçi Kargo, UPS Express Kargo
            </p>
          </div>
        </div>

        {/* Bottom Legal & Language Bar */}
        <div className="pt-7 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#F5F2EC]/60">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <span>
              © {new Date().getFullYear()} {s.companyName} — GUTTIANS. {t.footer.rights}
            </span>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => navigate('/privacy')}
              className="hover:text-[#F5F2EC] transition-colors cursor-pointer"
            >
              {lang === 'tr' ? 'Gizlilik Politikası' : 'Privacy Policy'}
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => navigate('/distance-sales-agreement')}
              className="hover:text-[#F5F2EC] transition-colors cursor-pointer"
            >
              {lang === 'tr' ? 'Mesafeli Satış Sözleşmesi' : 'Distance Sales Agreement'}
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => navigate('/returns')}
              className="hover:text-[#F5F2EC] transition-colors cursor-pointer"
            >
              {lang === 'tr' ? 'İptal & İade' : 'Returns & Refunds'}
            </button>
          </div>

          <div className="flex items-center gap-4">
            <span>{t.footer.marketCurrency}</span>
            <div className="flex border border-[#F5F2EC]/25 text-[10px] tracking-[0.16em] uppercase">
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`px-2 py-0.5 cursor-pointer ${
                  lang === 'en' ? 'bg-[#F5F2EC] text-[#171717]' : 'text-[#F5F2EC]/70 hover:text-[#F5F2EC]'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLang('tr')}
                className={`px-2 py-0.5 cursor-pointer ${
                  lang === 'tr' ? 'bg-[#F5F2EC] text-[#171717]' : 'text-[#F5F2EC]/70 hover:text-[#F5F2EC]'
                }`}
              >
                TR
              </button>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
