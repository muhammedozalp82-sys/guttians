import { useState } from 'react';
import { Eye, RotateCcw, Upload } from 'lucide-react';
import type { BrandingAssets, ThemeConfig } from '../../types';
import { useStore } from '../../context/StoreContext';

interface AdminDesignBrandingTabProps {
  theme: ThemeConfig;
  themeHistory: ThemeConfig[];
  branding: BrandingAssets;
  lang: string;
  adminToken: string;
  authedFetch: (url: string, options?: RequestInit) => Promise<Response>;
  onRefreshDashboard: () => Promise<void>;
  onRefreshStore: () => Promise<void>;
  showToast: (msg: string) => void;
}

const PRESETS: Record<string, ThemeConfig> = {
  'Pure Monochrome Light': {
    presetName: 'Pure Monochrome Light',
    mode: 'light',
    canvasBg: '#FFFFFF',
    surfaceBg: '#FAFAFA',
    surfaceAltBg: '#F4F4F5',
    textPrimary: '#0A0A0A',
    textSecondary: '#27272A',
    textMuted: '#71717A',
    borderColor: '#E4E4E7',
    accentBg: '#0A0A0A',
    accentText: '#FFFFFF',
    editorialFont: 'Cormorant Garamond, Georgia, serif',
    bodyFont: 'Inter, -apple-system, BlinkMacSystemFont, sans-serif',
    headingScale: 1,
    bodySizePx: 14,
    buttonRadiusPx: 0,
    cardRadiusPx: 0,
    sectionSpacing: 'editorial',
  },
  'Noir Dark': {
    presetName: 'Noir Dark',
    mode: 'dark',
    canvasBg: '#0A0A0A',
    surfaceBg: '#141414',
    surfaceAltBg: '#1E1E1E',
    textPrimary: '#FAFAFA',
    textSecondary: '#D4D4D8',
    textMuted: '#A1A1AA',
    borderColor: '#27272A',
    accentBg: '#FFFFFF',
    accentText: '#0A0A0A',
    editorialFont: 'Cormorant Garamond, Georgia, serif',
    bodyFont: 'Inter, -apple-system, BlinkMacSystemFont, sans-serif',
    headingScale: 1,
    bodySizePx: 14,
    buttonRadiusPx: 0,
    cardRadiusPx: 0,
    sectionSpacing: 'editorial',
  },
  'Architectural Slate': {
    presetName: 'Architectural Slate',
    mode: 'light',
    canvasBg: '#F7F7F7',
    surfaceBg: '#EFEFEF',
    surfaceAltBg: '#E5E5E5',
    textPrimary: '#111111',
    textSecondary: '#333333',
    textMuted: '#666666',
    borderColor: '#D4D4D4',
    accentBg: '#111111',
    accentText: '#FFFFFF',
    editorialFont: 'Playfair Display, Georgia, serif',
    bodyFont: 'Inter, -apple-system, BlinkMacSystemFont, sans-serif',
    headingScale: 1.05,
    bodySizePx: 14,
    buttonRadiusPx: 0,
    cardRadiusPx: 0,
    sectionSpacing: 'airy',
  },
};

export function AdminDesignBrandingTab({
  theme: initialTheme,
  themeHistory,
  branding: initialBranding,
  lang,
  adminToken,
  authedFetch,
  onRefreshDashboard,
  onRefreshStore,
  showToast,
}: AdminDesignBrandingTabProps) {
  const isTr = lang === 'tr';
  const { setPreviewTheme } = useStore();
  const [draftTheme, setDraftTheme] = useState<ThemeConfig>(initialTheme);
  const [draftBranding, setDraftBranding] = useState<BrandingAssets>(initialBranding);
  const [livePreview, setLivePreview] = useState(false);

  const updateThemeField = <K extends keyof ThemeConfig>(key: K, value: ThemeConfig[K]) => {
    const next = { ...draftTheme, [key]: value };
    setDraftTheme(next);
    if (livePreview) setPreviewTheme(next);
  };

  const applyPreset = (name: string) => {
    const p = PRESETS[name];
    if (!p) return;
    setDraftTheme(p);
    if (livePreview) setPreviewTheme(p);
  };

  const toggleLivePreview = () => {
    const next = !livePreview;
    setLivePreview(next);
    setPreviewTheme(next ? draftTheme : null);
  };

  const handlePublishTheme = async () => {
    const res = await authedFetch('/api/admin/theme', {
      method: 'PUT',
      body: JSON.stringify({ theme: draftTheme }),
    });
    if (res.ok) {
      setLivePreview(false);
      setPreviewTheme(null);
      await onRefreshDashboard();
      await onRefreshStore();
      showToast(isTr ? 'Tema yayınlandı.' : 'Theme published.');
    }
  };

  const handleRevertTheme = async () => {
    const res = await authedFetch('/api/admin/theme/revert', { method: 'POST' });
    if (res.ok) {
      const payload = (await res.json()) as { theme: ThemeConfig };
      setDraftTheme(payload.theme);
      setPreviewTheme(null);
      setLivePreview(false);
      await onRefreshDashboard();
      await onRefreshStore();
      showToast(isTr ? 'Önceki tema geri yüklendi.' : 'Previous theme restored.');
    }
  };

  const uploadBrandingAsset = async (field: keyof BrandingAssets, file: File) => {
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
    const res = await fetch('/api/admin/upload', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ dataUrl, filename: `${field}-${file.name}` }),
    });
    if (res.ok) {
      const out = (await res.json()) as { url?: string };
      if (out.url) {
        setDraftBranding((prev) => ({ ...prev, [field]: out.url! }));
        showToast(isTr ? 'Görsel yüklendi. Kaydetmeyi unutmayın.' : 'Uploaded. Save branding to apply.');
      }
    }
  };

  const handleSaveBranding = async () => {
    const res = await authedFetch('/api/admin/branding', {
      method: 'PUT',
      body: JSON.stringify({ branding: draftBranding }),
    });
    if (res.ok) {
      await onRefreshDashboard();
      await onRefreshStore();
      showToast(isTr ? 'Marka varlıkları kaydedildi.' : 'Branding assets saved.');
    }
  };

  const brandingFields: { key: keyof BrandingAssets; label: string }[] = [
    { key: 'mainLogo', label: isTr ? 'Ana Logo' : 'Main Logo' },
    { key: 'mobileLogo', label: isTr ? 'Mobil Logo' : 'Mobile Logo' },
    { key: 'whiteLogo', label: isTr ? 'Beyaz Logo (Koyu Zemin)' : 'White Logo (Dark BG)' },
    { key: 'blackLogo', label: isTr ? 'Siyah Logo (Açık Zemin)' : 'Black Logo (Light BG)' },
    { key: 'footerLogo', label: isTr ? 'Footer Logosu' : 'Footer Logo' },
    { key: 'favicon', label: 'Favicon' },
    { key: 'appleTouchIcon', label: 'Apple Touch Icon' },
    { key: 'pwaIcon192', label: 'PWA Icon (192×192)' },
    { key: 'pwaIcon512', label: 'PWA Icon (512×512)' },
    { key: 'ogImage', label: 'OpenGraph Share Image' },
  ];

  return (
    <div className="space-y-8">
      {/* Theme Customizer */}
      <div className="border border-[var(--g-border)] p-6 space-y-6 bg-[var(--g-canvas)]">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--g-border)] pb-4">
          <div>
            <h2 className="font-editorial text-2xl">{isTr ? 'Tema & Görünüm Özelleştirici' : 'Theme & Aesthetic Customizer'}</h2>
            <p className="text-xs text-[var(--g-muted)] mt-1">
              {isTr
                ? 'Yalnızca siyah, beyaz ve gri monokrom palet üzerinden tema, font ve oranları canlı yönetin.'
                : 'Customize monochrome colors, typography, spacing, and preview live before publishing.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              type="button"
              onClick={toggleLivePreview}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 border border-[var(--g-border)] cursor-pointer ${
                livePreview ? 'bg-[var(--g-accent)] text-[var(--g-accent-text)]' : ''
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span>{livePreview ? (isTr ? 'Önizleme Açık' : 'Preview Active') : (isTr ? 'Canlı Önizle' : 'Live Preview')}</span>
            </button>
            {themeHistory.length > 0 && (
              <button
                type="button"
                onClick={handleRevertTheme}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[var(--g-border)] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{isTr ? 'Geri Al' : 'Revert'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={handlePublishTheme}
              className="px-5 py-2 bg-[var(--g-accent)] text-[var(--g-accent-text)] uppercase tracking-[0.16em] cursor-pointer"
            >
              {isTr ? 'Temayı Yayınla' : 'Publish Theme'}
            </button>
          </div>
        </div>

        {/* Presets */}
        <div className="flex flex-wrap gap-2 text-xs">
          {Object.keys(PRESETS).map((name) => (
            <button
              key={name}
              type="button"
              onClick={() => applyPreset(name)}
              className={`px-4 py-2 border border-[var(--g-border)] cursor-pointer ${
                draftTheme.presetName === name ? 'bg-[var(--g-accent)] text-[var(--g-accent-text)]' : 'bg-[var(--g-surface)]'
              }`}
            >
              {name}
            </button>
          ))}
        </div>

        {/* Palette & Scales */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
          {(
            [
              ['canvasBg', isTr ? 'Ana Zemin' : 'Canvas BG'],
              ['surfaceBg', isTr ? 'Yüzey Zemin' : 'Surface BG'],
              ['textPrimary', isTr ? 'Ana Metin' : 'Primary Text'],
              ['textMuted', isTr ? 'İkincil Metin' : 'Muted Text'],
              ['borderColor', isTr ? 'Çizgi / Kenar' : 'Border Color'],
              ['accentBg', isTr ? 'Buton Zemin' : 'Accent BG'],
              ['accentText', isTr ? 'Buton Metin' : 'Accent Text'],
            ] as [keyof ThemeConfig, string][]
          ).map(([field, label]) => (
            <div key={field} className="border border-[var(--g-border)] p-2.5 bg-[var(--g-surface)]">
              <label className="block text-[10px] uppercase tracking-[0.14em] text-[var(--g-muted)] mb-1.5">
                {label}
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={String(draftTheme[field])}
                  onChange={(e) => updateThemeField(field, e.target.value as never)}
                  className="w-7 h-7 border border-[var(--g-border)] cursor-pointer"
                />
                <input
                  type="text"
                  value={String(draftTheme[field])}
                  onChange={(e) => updateThemeField(field, e.target.value as never)}
                  className="w-full bg-transparent text-xs font-mono"
                />
              </div>
            </div>
          ))}

          <div className="border border-[var(--g-border)] p-2.5 bg-[var(--g-surface)]">
            <label className="block text-[10px] uppercase tracking-[0.14em] text-[var(--g-muted)] mb-1.5">
              {isTr ? 'Görünüm Modu' : 'Mode'}
            </label>
            <select
              value={draftTheme.mode}
              onChange={(e) => updateThemeField('mode', e.target.value as 'light' | 'dark')}
              className="w-full px-2 py-1.5 bg-[var(--g-canvas)] border border-[var(--g-border)]"
            >
              <option value="light">{isTr ? 'Açık (Light)' : 'Light'}</option>
              <option value="dark">{isTr ? 'Koyu (Noir Dark)' : 'Dark'}</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 text-xs">
          <div>
            <label className="block text-[10px] uppercase tracking-[0.14em] text-[var(--g-muted)] mb-1">
              {isTr ? 'Başlık Ölçeği' : 'Heading Scale'}
            </label>
            <input
              type="number"
              step="0.05"
              min={0.8}
              max={1.3}
              value={draftTheme.headingScale}
              onChange={(e) => updateThemeField('headingScale', Number(e.target.value))}
              className="w-full px-3 py-2 bg-[var(--g-surface)] border border-[var(--g-border)] tabular-nums"
            />
          </div>
          <div>
            <label className="block text-[10px] uppercase tracking-[0.14em] text-[var(--g-muted)] mb-1">
              {isTr ? 'Gövde Yazı Boyutu (px)' : 'Body Font Size (px)'}
            </label>
            <input
              type="number"
              min={12}
              max={18}
              value={draftTheme.bodySizePx}
              onChange={(e) => updateThemeField('bodySizePx', Number(e.target.value))}
              className="w-full px-3 py-2 bg-[var(--g-surface)] border border-[var(--g-border)] tabular-nums"
            />
          </div>
          <div>
            <label className="block text-[10px] uppercase tracking-[0.14em] text-[var(--g-muted)] mb-1">
              {isTr ? 'Buton Köşe (px)' : 'Button Radius (px)'}
            </label>
            <input
              type="number"
              min={0}
              max={24}
              value={draftTheme.buttonRadiusPx}
              onChange={(e) => updateThemeField('buttonRadiusPx', Number(e.target.value))}
              className="w-full px-3 py-2 bg-[var(--g-surface)] border border-[var(--g-border)] tabular-nums"
            />
          </div>
          <div>
            <label className="block text-[10px] uppercase tracking-[0.14em] text-[var(--g-muted)] mb-1">
              {isTr ? 'Kart Köşe (px)' : 'Card Radius (px)'}
            </label>
            <input
              type="number"
              min={0}
              max={24}
              value={draftTheme.cardRadiusPx}
              onChange={(e) => updateThemeField('cardRadiusPx', Number(e.target.value))}
              className="w-full px-3 py-2 bg-[var(--g-surface)] border border-[var(--g-border)] tabular-nums"
            />
          </div>
        </div>
      </div>

      {/* Branding Assets */}
      <div className="border border-[var(--g-border)] p-6 space-y-5 bg-[var(--g-canvas)]">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--g-border)] pb-4">
          <div>
            <h2 className="font-editorial text-2xl">{isTr ? 'Marka Logoları, Favicon & PWA İkonları' : 'Branding Logos, Favicon & PWA Icons'}</h2>
            <p className="text-xs text-[var(--g-muted)] mt-1">
              {isTr
                ? 'Not: Projede SEGO font dosyası (.ttf/.woff2) bulunmadığı için resmi SEGO wordmark görseli kullanılmaktadır.'
                : 'Note: SEGO webfont files (.ttf/.woff2) are not in the repo; the official SEGO wordmark graphic is used.'}
            </p>
          </div>
          <button
            type="button"
            onClick={handleSaveBranding}
            className="px-5 py-2 bg-[var(--g-accent)] text-[var(--g-accent-text)] text-xs uppercase tracking-[0.16em] cursor-pointer"
          >
            {isTr ? 'Marka Varlıklarını Kaydet' : 'Save Branding'}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          {brandingFields.map(({ key, label }) => (
            <div key={key} className="border border-[var(--g-border)] p-3 bg-[var(--g-surface)] flex items-center gap-3">
              <img
                src={draftBranding[key] || '/assets/aistudio/guttians_logo_74de7627.png'}
                alt={label}
                className="w-12 h-12 object-contain border border-[var(--g-border)] bg-white p-1 shrink-0"
              />
              <div className="flex-1 min-w-0 space-y-1.5">
                <p className="text-[10px] uppercase tracking-[0.14em] text-[var(--g-muted)]">{label}</p>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={draftBranding[key] || ''}
                    onChange={(e) => setDraftBranding({ ...draftBranding, [key]: e.target.value })}
                    className="flex-1 min-w-0 px-2 py-1 bg-[var(--g-canvas)] border border-[var(--g-border)] text-[11px]"
                  />
                  <label className="inline-flex items-center gap-1 px-2.5 py-1 border border-[var(--g-border)] cursor-pointer hover:bg-[var(--g-accent)] hover:text-[var(--g-accent-text)]">
                    <Upload className="w-3 h-3" />
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) uploadBrandingAsset(key, f);
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
