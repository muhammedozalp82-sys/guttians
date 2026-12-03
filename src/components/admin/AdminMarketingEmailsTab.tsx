import { useState } from 'react';
import { Mail, Send } from 'lucide-react';
import type {
  AbandonedCartRecord,
  EmailLogEntry,
  EmailTemplate,
  MarketingConfig,
  Product,
  ProductReview,
} from '../../types';
import { formatUSD } from '../EditorialImage';

interface AdminMarketingEmailsTabProps {
  marketing: MarketingConfig;
  emailTemplates: EmailTemplate[];
  emailLogs: EmailLogEntry[];
  abandonedCarts: AbandonedCartRecord[];
  reviews: ProductReview[];
  products: Product[];
  translations: Record<string, Record<string, string>>;
  lang: string;
  authedFetch: (url: string, options?: RequestInit) => Promise<Response>;
  onRefreshDashboard: () => Promise<void>;
  onRefreshStore: () => Promise<void>;
  showToast: (msg: string) => void;
}

export function AdminMarketingEmailsTab({
  marketing: initialMarketing,
  emailTemplates: initialTemplates,
  emailLogs,
  abandonedCarts,
  reviews,
  products,
  translations: initialTranslations,
  lang,
  authedFetch,
  onRefreshDashboard,
  onRefreshStore,
  showToast,
}: AdminMarketingEmailsTabProps) {
  const isTr = lang === 'tr';
  const [marketing, setMarketing] = useState<MarketingConfig>(initialMarketing);
  const [templates, setTemplates] = useState<EmailTemplate[]>(initialTemplates);
  const [selectedTplKey, setSelectedTplKey] = useState<string>(initialTemplates[0]?.key || 'order_confirmation');

  // Campaign form
  const [campaignTarget, setCampaignTarget] = useState<'newsletter' | 'customers'>('newsletter');
  const [campaignSubject, setCampaignSubject] = useState('');
  const [campaignBody, setCampaignBody] = useState('');
  const [sendingCampaign, setSendingCampaign] = useState(false);

  // Translation overrides
  const [translations, setTranslations] = useState<Record<string, Record<string, string>>>(initialTranslations || {});
  const [newTrLang, setNewTrLang] = useState('tr');
  const [newTrKey, setNewTrKey] = useState('');
  const [newTrVal, setNewTrVal] = useState('');

  const selectedTpl = templates.find((t) => t.key === selectedTplKey);

  const handleSaveMarketing = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await authedFetch('/api/admin/marketing', {
      method: 'PUT',
      body: JSON.stringify({ marketing }),
    });
    if (res.ok) {
      await onRefreshStore();
      showToast(isTr ? 'SEO ve izleme ayarları kaydedildi.' : 'Marketing & analytics saved.');
    }
  };

  const handleSaveTemplates = async () => {
    const res = await authedFetch('/api/admin/email-templates', {
      method: 'PUT',
      body: JSON.stringify({ emailTemplates: templates }),
    });
    if (res.ok) {
      await onRefreshDashboard();
      showToast(isTr ? 'E-posta şablonları güncellendi.' : 'Email templates saved.');
    }
  };

  const handleSendCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    setSendingCampaign(true);
    try {
      const res = await authedFetch('/api/admin/campaigns/send', {
        method: 'POST',
        body: JSON.stringify({ target: campaignTarget, subject: campaignSubject, body: campaignBody }),
      });
      if (res.ok) {
        const out = (await res.json()) as { count?: number };
        setCampaignSubject('');
        setCampaignBody('');
        await onRefreshDashboard();
        showToast(isTr ? `${out.count ?? 0} alıcıya kampanya işlendi.` : `Dispatched to ${out.count ?? 0} recipients.`);
      }
    } finally {
      setSendingCampaign(false);
    }
  };

  const handleSaveTranslations = async (nextMap: Record<string, Record<string, string>>) => {
    const res = await authedFetch('/api/admin/translations', {
      method: 'PUT',
      body: JSON.stringify({ translations: nextMap }),
    });
    if (res.ok) {
      setTranslations(nextMap);
      await onRefreshStore();
      showToast(isTr ? 'Çeviri geçersiz kılmaları kaydedildi.' : 'Translation overrides saved.');
    }
  };

  return (
    <div className="space-y-8">
      {/* SEO, GA4, GSC, Meta Pixel, Merchant Center */}
      <form onSubmit={handleSaveMarketing} className="border border-[var(--g-border)] p-6 space-y-4 bg-[var(--g-canvas)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--g-border)] pb-3">
          <h2 className="font-editorial text-2xl">{isTr ? 'SEO, Analytics & Google Merchant' : 'SEO, Analytics & Merchant Feed'}</h2>
          <button
            type="submit"
            className="px-5 py-2 bg-[var(--g-accent)] text-[var(--g-accent-text)] text-xs uppercase tracking-[0.16em] cursor-pointer"
          >
            {isTr ? 'Kaydet' : 'Save'}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div>
            <label className="block text-[10px] uppercase tracking-[0.14em] text-[var(--g-muted)] mb-1">
              GA4 Measurement ID
            </label>
            <input
              type="text"
              value={marketing.ga4MeasurementId || ''}
              onChange={(e) => setMarketing({ ...marketing, ga4MeasurementId: e.target.value })}
              placeholder="G-XXXXXXXXXX"
              className="w-full px-3 py-2 bg-[var(--g-surface)] border border-[var(--g-border)]"
            />
          </div>
          <div>
            <label className="block text-[10px] uppercase tracking-[0.14em] text-[var(--g-muted)] mb-1">
              Google Search Console Verification
            </label>
            <input
              type="text"
              value={marketing.gscVerificationCode || ''}
              onChange={(e) => setMarketing({ ...marketing, gscVerificationCode: e.target.value })}
              placeholder="verification token"
              className="w-full px-3 py-2 bg-[var(--g-surface)] border border-[var(--g-border)]"
            />
          </div>
          <div>
            <label className="block text-[10px] uppercase tracking-[0.14em] text-[var(--g-muted)] mb-1">
              Meta Pixel ID
            </label>
            <input
              type="text"
              value={marketing.metaPixelId || ''}
              onChange={(e) => setMarketing({ ...marketing, metaPixelId: e.target.value })}
              placeholder="1234567890"
              className="w-full px-3 py-2 bg-[var(--g-surface)] border border-[var(--g-border)]"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-2 text-xs">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={marketing.merchantCenterEnabled}
              onChange={(e) => setMarketing({ ...marketing, merchantCenterEnabled: e.target.checked })}
            />
            <span>{isTr ? 'Google Merchant Center XML Akışı Aktif' : 'Google Merchant Center XML Feed Active'}</span>
          </label>
          <div className="flex flex-wrap gap-3 underline text-[11px]">
            <a href="/sitemap.xml" target="_blank" rel="noreferrer">/sitemap.xml</a>
            <a href="/robots.txt" target="_blank" rel="noreferrer">/robots.txt</a>
            <a href="/feeds/merchant.xml" target="_blank" rel="noreferrer">/feeds/merchant.xml</a>
          </div>
        </div>
      </form>

      {/* Abandoned Carts */}
      <div className="border border-[var(--g-border)] p-6 space-y-4 bg-[var(--g-canvas)]">
        <h2 className="font-editorial text-2xl">
          {isTr ? `Terk Edilen Sepetler (${abandonedCarts.length})` : `Abandoned Carts (${abandonedCarts.length})`}
        </h2>
        {abandonedCarts.length === 0 ? (
          <p className="text-xs text-[var(--g-muted)]">{isTr ? 'Terk edilmiş sepet kaydı yok.' : 'No abandoned carts recorded yet.'}</p>
        ) : (
          <div className="space-y-2 text-xs">
            {abandonedCarts.map((c) => (
              <div key={c.id} className="border border-[var(--g-border)] p-3 bg-[var(--g-surface)] flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-medium">{c.email} · {c.countryCode} ({c.displayCurrency})</p>
                  <p className="text-[var(--g-muted)] tabular-nums">
                    {formatUSD(c.subtotalUsd)} · {c.items.length} {isTr ? 'ürün' : 'items'} · {c.recovered ? (isTr ? 'Kurtarıldı' : 'Recovered') : c.reminderSentAt ? (isTr ? 'Hatırlatma gönderildi' : 'Reminder sent') : (isTr ? 'Bekliyor' : 'Pending')}
                  </p>
                </div>
                {!c.recovered && (
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await authedFetch(`/api/admin/abandoned-carts/${c.id}/remind`, { method: 'POST' });
                      if (res.ok) {
                        await onRefreshDashboard();
                        showToast(isTr ? 'Hatırlatma e-postası gönderildi.' : 'Reminder dispatched.');
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[var(--g-accent)] text-[var(--g-accent-text)] uppercase tracking-[0.12em] cursor-pointer"
                  >
                    <Mail className="w-3.5 h-3.5" />
                    <span>{isTr ? 'Hatırlatma Gönder' : 'Send Reminder'}</span>
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Email Templates & Campaigns */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="border border-[var(--g-border)] p-6 space-y-4 bg-[var(--g-canvas)]">
          <div className="flex items-center justify-between">
            <h3 className="font-editorial text-2xl">{isTr ? 'Otomatik E-Posta Şablonları' : 'Email Automation Templates'}</h3>
            <button
              type="button"
              onClick={handleSaveTemplates}
              className="px-4 py-1.5 bg-[var(--g-accent)] text-[var(--g-accent-text)] text-xs uppercase tracking-[0.14em] cursor-pointer"
            >
              {isTr ? 'Şablonları Kaydet' : 'Save Templates'}
            </button>
          </div>
          <select
            value={selectedTplKey}
            onChange={(e) => setSelectedTplKey(e.target.value)}
            className="w-full px-3 py-2 bg-[var(--g-surface)] border border-[var(--g-border)] text-xs"
          >
            {templates.map((t) => (
              <option key={t.key} value={t.key}>
                {t.label} ({t.key})
              </option>
            ))}
          </select>
          {selectedTpl && (
            <div className="space-y-3 text-xs">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={selectedTpl.active}
                  onChange={(e) =>
                    setTemplates(templates.map((t) => (t.key === selectedTpl.key ? { ...t, active: e.target.checked } : t)))
                  }
                />
                <span>{isTr ? 'Otomatik Gönderim Aktif' : 'Automation Active'}</span>
              </label>
              <input
                type="text"
                value={selectedTpl.subject}
                onChange={(e) =>
                  setTemplates(templates.map((t) => (t.key === selectedTpl.key ? { ...t, subject: e.target.value } : t)))
                }
                placeholder="Subject"
                className="w-full px-3 py-2 bg-[var(--g-surface)] border border-[var(--g-border)]"
              />
              <textarea
                rows={4}
                value={selectedTpl.body}
                onChange={(e) =>
                  setTemplates(templates.map((t) => (t.key === selectedTpl.key ? { ...t, body: e.target.value } : t)))
                }
                className="w-full px-3 py-2 bg-[var(--g-surface)] border border-[var(--g-border)]"
              />
            </div>
          )}
        </div>

        <form onSubmit={handleSendCampaign} className="border border-[var(--g-border)] p-6 space-y-4 bg-[var(--g-canvas)]">
          <h3 className="font-editorial text-2xl">{isTr ? 'Toplu Kampanya / Duyuru Gönder' : 'Dispatch Promotional Campaign'}</h3>
          <select
            value={campaignTarget}
            onChange={(e) => setCampaignTarget(e.target.value as 'newsletter' | 'customers')}
            className="w-full px-3 py-2 bg-[var(--g-surface)] border border-[var(--g-border)] text-xs"
          >
            <option value="newsletter">{isTr ? 'Bülten Aboneleri' : 'Newsletter Subscribers'}</option>
            <option value="customers">{isTr ? 'Kayıtlı Müşteriler' : 'Registered Customers'}</option>
          </select>
          <input
            required
            type="text"
            value={campaignSubject}
            onChange={(e) => setCampaignSubject(e.target.value)}
            placeholder={isTr ? 'Kampanya Konusu' : 'Campaign Subject'}
            className="w-full px-3 py-2 bg-[var(--g-surface)] border border-[var(--g-border)] text-xs"
          />
          <textarea
            required
            rows={4}
            value={campaignBody}
            onChange={(e) => setCampaignBody(e.target.value)}
            placeholder={isTr ? 'Kampanya mesajınız...' : 'Campaign message body...'}
            className="w-full px-3 py-2 bg-[var(--g-surface)] border border-[var(--g-border)] text-xs"
          />
          <button
            type="submit"
            disabled={sendingCampaign}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[var(--g-accent)] text-[var(--g-accent-text)] text-xs uppercase tracking-[0.16em] cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{sendingCampaign ? '...' : isTr ? 'Kampanyayı Gönder' : 'Send Campaign'}</span>
          </button>
        </form>
      </div>

      {/* Customer Reviews Moderation */}
      <div className="border border-[var(--g-border)] p-6 space-y-4 bg-[var(--g-canvas)]">
        <h3 className="font-editorial text-2xl">
          {isTr ? `Müşteri Değerlendirmeleri (${reviews.length})` : `Client Reviews (${reviews.length})`}
        </h3>
        {reviews.length === 0 ? (
          <p className="text-xs text-[var(--g-muted)]">{isTr ? 'Henüz müşteri yorumu yok.' : 'No customer reviews yet.'}</p>
        ) : (
          <div className="space-y-2 text-xs">
            {reviews.map((rev) => {
              const prod = products.find((p) => p.id === rev.productId);
              return (
                <div key={rev.id} className="border border-[var(--g-border)] p-3 flex flex-wrap items-center justify-between gap-3 bg-[var(--g-surface)]">
                  <div>
                    <p className="font-medium">
                      {rev.authorName} · {rev.rating}/5 · {prod?.name || rev.productId}
                    </p>
                    <p className="text-[var(--g-text-sec)] mt-0.5">{rev.comment}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={async () => {
                        await authedFetch(`/api/admin/reviews/${rev.id}`, {
                          method: 'PUT',
                          body: JSON.stringify({ approved: !rev.approved }),
                        });
                        await onRefreshDashboard();
                        await onRefreshStore();
                      }}
                      className="underline cursor-pointer"
                    >
                      {rev.approved ? (isTr ? 'Gizle' : 'Hide') : (isTr ? 'Onayla' : 'Approve')}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await authedFetch(`/api/admin/reviews/${rev.id}`, { method: 'DELETE' });
                        await onRefreshDashboard();
                        await onRefreshStore();
                      }}
                      className="underline cursor-pointer text-[var(--g-muted)]"
                    >
                      {isTr ? 'Sil' : 'Delete'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* UI Translations Override Editor */}
      <div className="border border-[var(--g-border)] p-6 space-y-4 bg-[var(--g-canvas)]">
        <h3 className="font-editorial text-2xl">{isTr ? 'Özel Arayüz Çeviri Yönetimi' : 'Custom UI Translation Overrides'}</h3>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs">
          <input
            type="text"
            value={newTrLang}
            onChange={(e) => setNewTrLang(e.target.value.toLowerCase())}
            placeholder="Lang (tr, de, ar)"
            className="px-3 py-2 bg-[var(--g-surface)] border border-[var(--g-border)]"
          />
          <input
            type="text"
            value={newTrKey}
            onChange={(e) => setNewTrKey(e.target.value)}
            placeholder="Key (e.g. selectCountry)"
            className="px-3 py-2 bg-[var(--g-surface)] border border-[var(--g-border)]"
          />
          <input
            type="text"
            value={newTrVal}
            onChange={(e) => setNewTrVal(e.target.value)}
            placeholder="Translation text"
            className="px-3 py-2 bg-[var(--g-surface)] border border-[var(--g-border)]"
          />
          <button
            type="button"
            onClick={() => {
              if (!newTrLang || !newTrKey || !newTrVal) return;
              const next = {
                ...translations,
                [newTrLang]: { ...(translations[newTrLang] || {}), [newTrKey]: newTrVal },
              };
              setNewTrKey('');
              setNewTrVal('');
              handleSaveTranslations(next);
            }}
            className="px-4 py-2 bg-[var(--g-accent)] text-[var(--g-accent-text)] uppercase tracking-[0.14em] cursor-pointer"
          >
            {isTr ? 'Ekle / Güncelle' : 'Add Override'}
          </button>
        </div>
        {Object.entries(translations).length > 0 && (
          <div className="space-y-1 text-xs">
            {Object.entries(translations).map(([lCode, entries]) =>
              Object.entries(entries).map(([k, v]) => (
                <div key={`${lCode}_${k}`} className="flex justify-between py-1.5 border-b border-[var(--g-border)]">
                  <span>
                    <strong>[{lCode}]</strong> {k} → {v}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const next = { ...translations, [lCode]: { ...entries } };
                      delete next[lCode][k];
                      handleSaveTranslations(next);
                    }}
                    className="underline cursor-pointer"
                  >
                    {isTr ? 'Sil' : 'Remove'}
                  </button>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* Email Dispatch Logs */}
      <div className="border border-[var(--g-border)] p-6 space-y-3 bg-[var(--g-canvas)]">
        <h3 className="font-editorial text-2xl">{isTr ? `Son E-Posta Kayıtları (${emailLogs.length})` : `Recent Email Logs (${emailLogs.length})`}</h3>
        <div className="max-h-56 overflow-y-auto divide-y divide-[var(--g-border)] text-xs">
          {emailLogs.slice(0, 20).map((log) => (
            <div key={log.id} className="py-2 flex flex-wrap justify-between gap-2">
              <span>
                <strong>{log.templateKey}</strong> → {log.to} ({log.subject})
              </span>
              <span className="text-[var(--g-muted)] uppercase">
                {log.status} · {new Date(log.createdAt).toLocaleString(isTr ? 'tr-TR' : 'en-US')}
              </span>
            </div>
          ))}
          {emailLogs.length === 0 && (
            <p className="text-[var(--g-muted)] py-2">{isTr ? 'E-posta kaydı yok.' : 'No emails dispatched yet.'}</p>
          )}
        </div>
      </div>
    </div>
  );
}
