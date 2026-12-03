import { useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { useStore } from '../context/StoreContext';

export function AnnouncementBar() {
  const { announcements, countryCode, lang } = useStore();
  const [dismissed, setDismissed] = useState(false);
  const [index, setIndex] = useState(0);

  const activeItems = useMemo(() => {
    return (announcements || [])
      .filter((a) => a.active)
      .filter(
        (a) =>
          !a.countryCodes ||
          a.countryCodes.length === 0 ||
          a.countryCodes.includes(countryCode.toUpperCase())
      )
      .sort((a, b) => a.order - b.order);
  }, [announcements, countryCode]);

  useEffect(() => {
    if (activeItems.length <= 1) return;
    const id = window.setInterval(() => {
      setIndex((i) => (i + 1) % activeItems.length);
    }, 4500);
    return () => window.clearInterval(id);
  }, [activeItems.length]);

  if (dismissed || activeItems.length === 0) return null;

  const current = activeItems[index % activeItems.length];
  const displayText =
    current.translations?.[lang] ||
    current.translations?.[lang.split('-')[0]] ||
    current.translations?.en ||
    current.text;

  return (
    <div
      className="relative w-full h-8 bg-[var(--g-accent)] text-[var(--g-accent-text)] border-b border-white/10 flex items-center justify-center px-10 overflow-hidden"
      role="region"
      aria-label="Global Announcements"
    >
      <p
        key={`${current.id}-${lang}`}
        className="animate-announce-fade text-[10px] sm:text-[11px] uppercase tracking-[0.22em] font-medium truncate text-center"
      >
        {displayText}
      </p>
      <button
        type="button"
        onClick={() => setDismissed(true)}
        aria-label={lang === 'tr' ? 'Duyuruyu kapat' : 'Dismiss announcement'}
        className="absolute right-3 top-1/2 -translate-y-1/2 p-1 opacity-70 hover:opacity-100 transition-opacity cursor-pointer"
      >
        <X className="w-3.5 h-3.5" strokeWidth={1.5} />
      </button>
    </div>
  );
}
