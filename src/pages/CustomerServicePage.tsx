import { useState } from 'react';
import { useStore } from '../context/StoreContext';

export function CustomerServicePage({ slug }: { slug: string }) {
  const { pages, settings, navigate } = useStore();
  const pageData = pages[slug];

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
        setContactMsg(data.error || 'Please check your message details.');
      } else {
        setContactState('sent');
        setContactMsg('Your inquiry has been received by GUTTIANS Client Care.');
        setContactForm({ name: '', email: '', subject: '', message: '' });
      }
    } catch {
      setContactState('error');
      setContactMsg('Unable to submit your inquiry right now.');
    }
  };

  if (slug === 'contact') {
    return (
      <div className="pt-28 pb-24 px-6 bg-[#F5F2EC] text-[#34312E] min-h-screen">
        <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-14">
          <div className="lg:col-span-5 space-y-6">
            <p className="text-[11px] uppercase tracking-[0.24em] text-[#A99A88]">Client Care</p>
            <h1 className="font-editorial text-4xl md:text-5xl text-[#171717]">Contact Us</h1>
            <p className="text-sm leading-relaxed text-[#34312E]/85">
              For sizing guidance, order assistance, or press inquiries, our team is ready to assist you.
            </p>
            <div className="pt-4 border-t border-[#171717]/10 space-y-4 text-sm">
              <div>
                <p className="text-[11px] uppercase tracking-[0.18em] text-[#A99A88]">Client Care</p>
                <p className="mt-1 text-[#171717]">{settings?.supportEmail || 'clientcare@guttians.com'}</p>
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-[0.18em] text-[#A99A88]">Press & Editorial</p>
                <p className="mt-1 text-[#171717]">{settings?.pressEmail || 'press@guttians.com'}</p>
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-[0.18em] text-[#A99A88]">Hours</p>
                <p className="mt-1 text-[#171717]">{settings?.supportHours}</p>
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-[0.18em] text-[#A99A88]">Address</p>
                <p className="mt-1 text-[#34312E]/80">{settings?.studioAddress}</p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 border border-[#171717]/15 bg-[#E8E1D7]/30 p-6 md:p-10">
            <h2 className="font-editorial text-3xl text-[#171717] mb-6">Send a Message</h2>
            <form onSubmit={handleContactSubmit} className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] uppercase tracking-[0.16em] mb-1.5">Name *</label>
                  <input
                    required
                    type="text"
                    value={contactForm.name}
                    onChange={(e) => setContactForm({ ...contactForm, name: e.target.value })}
                    className="w-full px-3.5 py-3 bg-[#F5F2EC] border border-[#171717]/20 text-sm focus:outline-none focus:border-[#171717]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-[0.16em] mb-1.5">Email *</label>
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
                <label className="block text-[11px] uppercase tracking-[0.16em] mb-1.5">Subject *</label>
                <input
                  required
                  type="text"
                  value={contactForm.subject}
                  onChange={(e) => setContactForm({ ...contactForm, subject: e.target.value })}
                  className="w-full px-3.5 py-3 bg-[#F5F2EC] border border-[#171717]/20 text-sm focus:outline-none focus:border-[#171717]"
                />
              </div>
              <div>
                <label className="block text-[11px] uppercase tracking-[0.16em] mb-1.5">Message *</label>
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
                {contactState === 'submitting' ? 'Sending...' : 'Send Inquiry'}
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="pt-28 pb-24 px-6 bg-[#F5F2EC] text-[#34312E] min-h-screen">
      <div className="max-w-3xl mx-auto">
        <p className="text-[11px] uppercase tracking-[0.24em] text-[#A99A88] mb-2">
          {pageData?.subtitle || 'Client Information'}
        </p>
        <h1 className="font-editorial text-4xl md:text-5xl text-[#171717] mb-6">
          {pageData?.title || 'Client Care'}
        </h1>

        {pageData?.notice && (
          <div className="mb-10 p-4 border border-[#171717]/15 bg-[#E8E1D7]/55 text-xs text-[#34312E] leading-relaxed">
            {pageData.notice}
          </div>
        )}

        <div className="space-y-10 divide-y divide-[#171717]/10">
          {(pageData?.sections ?? []).map((sec) => (
            <section key={sec.heading} className="pt-8 first:pt-0">
              <h2 className="font-editorial text-2xl text-[#171717] mb-3">{sec.heading}</h2>
              <p className="text-sm md:text-base leading-[1.8] text-[#34312E]">{sec.body}</p>
            </section>
          ))}
        </div>

        {slug === 'size-guide' && (
          <div className="mt-12 pt-10 border-t border-[#171717]/15">
            <h2 className="font-editorial text-2xl text-[#171717] mb-5">
              United States Measurement Chart (Inches)
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse tabular-nums">
                <thead>
                  <tr className="border-b border-[#171717]/20 uppercase tracking-[0.14em] text-[#34312E]">
                    <th className="py-3 pr-4">Size</th>
                    <th className="py-3 pr-4">US</th>
                    <th className="py-3 pr-4">Bust</th>
                    <th className="py-3 pr-4">Waist</th>
                    <th className="py-3">Hip</th>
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
            Contact Client Care
          </button>
          <button
            type="button"
            onClick={() => navigate('/collections')}
            className="underline underline-offset-4 hover:opacity-70 cursor-pointer"
          >
            Return to Collections
          </button>
        </div>
      </div>
    </div>
  );
}
