import { useState } from 'react';
import { useStore } from '../context/StoreContext';

export function Footer() {
  const { navigate, settings } = useStore();
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
  const [feedback, setFeedback] = useState('');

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
        setFeedback(data.message || 'Welcome to the world of GUTTIANS.');
        setEmail('');
      } else {
        setStatus('error');
        setFeedback(data.error || 'Please enter a valid email.');
      }
    } catch {
      setStatus('error');
      setFeedback('Unable to subscribe right now.');
    }
  };

  return (
    <footer className="bg-[#171717] text-[#F5F2EC] border-t border-[#F5F2EC]/10">
      <div className="max-w-[1440px] mx-auto px-6 md:px-10 py-16 md:py-20">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-12 pb-16 border-b border-[#F5F2EC]/15">
          {/* Brand Column */}
          <div className="md:col-span-4 space-y-5">
            <div>
              <p className="font-editorial text-3xl tracking-[0.26em] text-[#F5F2EC]">GUTTIANS</p>
              <p className="mt-2 text-xs tracking-[0.22em] uppercase text-[#A99A88]">
                WHERE CIVILIZATION BEGINS.
              </p>
            </div>
            <p className="text-sm text-[#F5F2EC]/75 max-w-sm leading-relaxed">
              Contemporary luxury womenswear defined by architectural poise, quiet restraint, and timeless femininity.
            </p>
            <div className="pt-2">
              <p className="text-[11px] uppercase tracking-[0.18em] text-[#A99A88] mb-2">
                Join the GUTTIANS World
              </p>
              <form onSubmit={handleSubscribe} className="flex border-b border-[#F5F2EC]/30 pb-2 max-w-sm">
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email address"
                  aria-label="Newsletter email address"
                  className="flex-1 bg-transparent text-sm text-[#F5F2EC] placeholder:text-[#F5F2EC]/45 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={status === 'submitting'}
                  className="text-xs uppercase tracking-[0.18em] text-[#F5F2EC] hover:text-[#A99A88] transition-colors cursor-pointer pl-3 whitespace-nowrap"
                >
                  {status === 'submitting' ? 'Joining...' : 'Join'}
                </button>
              </form>
              {feedback && (
                <p
                  className={`mt-2 text-xs ${
                    status === 'error' ? 'text-rose-300' : 'text-[#A99A88]'
                  }`}
                >
                  {feedback}
                </p>
              )}
            </div>
          </div>

          {/* Shop */}
          <div className="md:col-span-2">
            <p className="text-[11px] uppercase tracking-[0.2em] text-[#A99A88] mb-4">Shop</p>
            <ul className="space-y-2.5 text-sm text-[#F5F2EC]/80">
              {[
                ['New Arrivals', '/collections?category=New+Arrivals'],
                ['Dresses', '/collections?category=Dresses'],
                ['Tops', '/collections?category=Tops'],
                ['Bottoms', '/collections?category=Bottoms'],
                ['Knitwear', '/collections?category=Knitwear'],
                ['Outerwear', '/collections?category=Outerwear'],
                ['Collections', '/collections'],
              ].map(([label, href]) => (
                <li key={label}>
                  <button
                    type="button"
                    onClick={() => navigate(href)}
                    className="hover:text-[#F5F2EC] transition-colors cursor-pointer"
                  >
                    {label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Customer Care */}
          <div className="md:col-span-2">
            <p className="text-[11px] uppercase tracking-[0.2em] text-[#A99A88] mb-4">
              Customer Care
            </p>
            <ul className="space-y-2.5 text-sm text-[#F5F2EC]/80">
              {[
                ['Contact Us', '/contact'],
                ['Shipping', '/shipping'],
                ['Returns & Exchanges', '/returns'],
                ['Size Guide', '/size-guide'],
                ['FAQs', '/faq'],
                ['Accessibility', '/accessibility'],
              ].map(([label, href]) => (
                <li key={label}>
                  <button
                    type="button"
                    onClick={() => navigate(href)}
                    className="hover:text-[#F5F2EC] transition-colors cursor-pointer"
                  >
                    {label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* About */}
          <div className="md:col-span-2">
            <p className="text-[11px] uppercase tracking-[0.2em] text-[#A99A88] mb-4">About</p>
            <ul className="space-y-2.5 text-sm text-[#F5F2EC]/80">
              {[
                ['Our Story', '/about'],
                ['Our Philosophy', '/about'],
                ['Client Account', '/account'],
                ['Administration Studio', '/admin'],
              ].map(([label, href]) => (
                <li key={label}>
                  <button
                    type="button"
                    onClick={() => navigate(href)}
                    className="hover:text-[#F5F2EC] transition-colors cursor-pointer"
                  >
                    {label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Follow Us */}
          <div className="md:col-span-2">
            <p className="text-[11px] uppercase tracking-[0.2em] text-[#A99A88] mb-4">Follow Us</p>
            <ul className="space-y-2.5 text-sm text-[#F5F2EC]/80">
              <li>
                <a
                  href="https://www.instagram.com"
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-[#F5F2EC] transition-colors"
                >
                  Instagram
                </a>
              </li>
              <li>
                <a
                  href="https://www.pinterest.com"
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-[#F5F2EC] transition-colors"
                >
                  Pinterest
                </a>
              </li>
              <li>
                <a
                  href="https://www.tiktok.com"
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-[#F5F2EC] transition-colors"
                >
                  TikTok
                </a>
              </li>
            </ul>
            {settings && (
              <p className="mt-6 text-xs text-[#F5F2EC]/55 leading-relaxed">
                {settings.supportEmail}
              </p>
            )}
          </div>
        </div>

        {/* Bottom Legal & Market Bar */}
        <div className="pt-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#F5F2EC]/60">
          <div className="flex flex-wrap items-center gap-4">
            <span>© {new Date().getFullYear()} GUTTIANS. All rights reserved.</span>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => navigate('/privacy')}
              className="hover:text-[#F5F2EC] transition-colors cursor-pointer"
            >
              Privacy Policy
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => navigate('/terms')}
              className="hover:text-[#F5F2EC] transition-colors cursor-pointer"
            >
              Terms & Conditions
            </button>
          </div>

          <div className="flex items-center gap-3">
            <span>Market: United States</span>
            <span aria-hidden="true">·</span>
            <span>Currency: USD ($)</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
