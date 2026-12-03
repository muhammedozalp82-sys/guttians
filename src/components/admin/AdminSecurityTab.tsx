import { useState } from 'react';
import { KeyRound, ShieldCheck } from 'lucide-react';
import type { AuditLogEntry, ErrorLogEntry } from '../../types';

interface AdminSecurityTabProps {
  totpEnabled: boolean;
  auditLogs: AuditLogEntry[];
  errorLogs: ErrorLogEntry[];
  lang: string;
  authedFetch: (url: string, options?: RequestInit) => Promise<Response>;
  onRefreshDashboard: () => Promise<void>;
  showToast: (msg: string) => void;
}

export function AdminSecurityTab({
  totpEnabled,
  auditLogs,
  errorLogs,
  lang,
  authedFetch,
  onRefreshDashboard,
  showToast,
}: AdminSecurityTabProps) {
  const isTr = lang === 'tr';
  const [setupData, setSetupData] = useState<{ secret: string; otpauthUri: string } | null>(null);
  const [totpCode, setTotpCode] = useState('');
  const [disablePw, setDisablePw] = useState('');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const handleInit2fa = async () => {
    const res = await authedFetch('/api/admin/security/2fa/setup', { method: 'POST' });
    if (res.ok) {
      setSetupData((await res.json()) as { secret: string; otpauthUri: string });
    } else {
      const err = (await res.json()) as { error?: string };
      showToast(err.error || 'Error');
    }
  };

  const handleEnable2fa = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await authedFetch('/api/admin/security/2fa/enable', {
      method: 'POST',
      body: JSON.stringify({ code: totpCode }),
    });
    if (res.ok) {
      setSetupData(null);
      setTotpCode('');
      await onRefreshDashboard();
      showToast(isTr ? '2FA doğrulaması etkinleştirildi.' : '2FA enabled.');
    } else {
      const err = (await res.json()) as { error?: string };
      showToast(err.error || 'Invalid code');
    }
  };

  const handleDisable2fa = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await authedFetch('/api/admin/security/2fa/disable', {
      method: 'POST',
      body: JSON.stringify({ password: disablePw }),
    });
    if (res.ok) {
      setDisablePw('');
      await onRefreshDashboard();
      showToast(isTr ? '2FA devre dışı bırakıldı.' : '2FA disabled.');
    } else {
      const err = (await res.json()) as { error?: string };
      showToast(err.error || 'Error');
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await authedFetch('/api/admin/security/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    if (res.ok) {
      setCurrentPassword('');
      setNewPassword('');
      await onRefreshDashboard();
      showToast(isTr ? 'Yönetici parolası güncellendi.' : 'Admin password updated.');
    } else {
      const err = (await res.json()) as { error?: string };
      showToast(err.error || 'Password update failed');
    }
  };

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 2FA TOTP Management */}
        <div className="border border-[var(--g-border)] p-6 space-y-4 bg-[var(--g-canvas)]">
          <div className="flex items-center justify-between">
            <h2 className="font-editorial text-2xl flex items-center gap-2">
              <ShieldCheck className="w-5 h-5" />
              <span>{isTr ? 'İki Aşamalı Doğrulama (2FA / TOTP)' : 'Two-Factor Authentication (2FA)'}</span>
            </h2>
            <span className="text-[10px] uppercase tracking-[0.14em] px-2.5 py-1 border border-[var(--g-border)]">
              {totpEnabled ? (isTr ? 'Aktif' : 'Enabled') : (isTr ? 'Kapalı' : 'Disabled')}
            </span>
          </div>

          {!totpEnabled ? (
            !setupData ? (
              <div className="space-y-3 text-xs">
                <p className="text-[var(--g-text-sec)]">
                  {isTr
                    ? 'Google Authenticator veya 1Password ile yönetici girişlerini koruyun.'
                    : 'Protect studio access with Google Authenticator or 1Password TOTP.'}
                </p>
                <button
                  type="button"
                  onClick={handleInit2fa}
                  className="px-5 py-2.5 bg-[var(--g-accent)] text-[var(--g-accent-text)] uppercase tracking-[0.16em] cursor-pointer"
                >
                  {isTr ? '2FA Kurulumunu Başlat' : 'Start 2FA Setup'}
                </button>
              </div>
            ) : (
              <form onSubmit={handleEnable2fa} className="space-y-3 text-xs">
                <div className="p-3 bg-[var(--g-surface)] border border-[var(--g-border)] space-y-1.5">
                  <p className="text-[10px] uppercase tracking-[0.14em] text-[var(--g-muted)]">
                    {isTr ? 'Authenticator Gizli Anahtarı' : 'Authenticator Secret Key'}
                  </p>
                  <p className="font-mono text-sm select-all">{setupData.secret}</p>
                  <p className="text-[10px] break-all text-[var(--g-muted)]">{setupData.otpauthUri}</p>
                </div>
                <input
                  required
                  maxLength={6}
                  value={totpCode}
                  onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ''))}
                  placeholder={isTr ? '6 haneli doğrulama kodu' : '6-digit verification code'}
                  className="w-full px-3 py-2 bg-[var(--g-surface)] border border-[var(--g-border)] tabular-nums"
                />
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-[var(--g-accent)] text-[var(--g-accent-text)] uppercase tracking-[0.16em] cursor-pointer"
                >
                  {isTr ? 'Doğrula ve Etkinleştir' : 'Verify & Enable 2FA'}
                </button>
              </form>
            )
          ) : (
            <form onSubmit={handleDisable2fa} className="space-y-3 text-xs">
              <p className="text-[var(--g-text-sec)]">
                {isTr ? 'Devre dışı bırakmak için mevcut yönetici şifrenizi girin.' : 'Enter current password to disable 2FA.'}
              </p>
              <input
                required
                type="password"
                value={disablePw}
                onChange={(e) => setDisablePw(e.target.value)}
                placeholder={isTr ? 'Mevcut parola' : 'Current password'}
                className="w-full px-3 py-2 bg-[var(--g-surface)] border border-[var(--g-border)]"
              />
              <button
                type="submit"
                className="px-5 py-2 border border-[var(--g-border)] hover:bg-[var(--g-accent)] hover:text-[var(--g-accent-text)] uppercase tracking-[0.14em] cursor-pointer"
              >
                {isTr ? '2FA Korumasını Kapat' : 'Disable 2FA'}
              </button>
            </form>
          )}
        </div>

        {/* Password Update */}
        <form onSubmit={handleChangePassword} className="border border-[var(--g-border)] p-6 space-y-4 bg-[var(--g-canvas)]">
          <h2 className="font-editorial text-2xl flex items-center gap-2">
            <KeyRound className="w-5 h-5" />
            <span>{isTr ? 'Yönetici Parolasını Güncelle' : 'Change Studio Password'}</span>
          </h2>
          <p className="text-xs text-[var(--g-muted)]">
            {isTr
              ? 'En az 10 karakter; büyük harf, küçük harf ve rakam içermelidir.'
              : 'Minimum 10 characters including uppercase, lowercase, and a digit.'}
          </p>
          <input
            required
            type="password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            placeholder={isTr ? 'Mevcut parola' : 'Current password'}
            className="w-full px-3 py-2 bg-[var(--g-surface)] border border-[var(--g-border)] text-xs"
          />
          <input
            required
            minLength={10}
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder={isTr ? 'Yeni güçlü parola' : 'New strong password'}
            className="w-full px-3 py-2 bg-[var(--g-surface)] border border-[var(--g-border)] text-xs"
          />
          <button
            type="submit"
            className="px-5 py-2.5 bg-[var(--g-accent)] text-[var(--g-accent-text)] text-xs uppercase tracking-[0.16em] cursor-pointer"
          >
            {isTr ? 'Parolayı Güncelle' : 'Update Password'}
          </button>
        </form>
      </div>

      {/* Audit Logs */}
      <div className="border border-[var(--g-border)] p-6 space-y-3 bg-[var(--g-canvas)]">
        <h3 className="font-editorial text-2xl">
          {isTr ? `Denetim Kayıtları (${auditLogs.length})` : `Security Audit Logs (${auditLogs.length})`}
        </h3>
        <div className="max-h-72 overflow-y-auto divide-y divide-[var(--g-border)] text-xs">
          {auditLogs.slice(0, 60).map((log) => (
            <div key={log.id} className="py-2 flex flex-wrap justify-between gap-2">
              <span>
                <strong>{log.action}</strong> · {log.actor} · {log.target} {log.details ? `(${log.details})` : ''}
              </span>
              <span className="text-[var(--g-muted)] tabular-nums">
                {log.ip} · {new Date(log.timestamp).toLocaleString(isTr ? 'tr-TR' : 'en-US')}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* System Error Logs */}
      {errorLogs.length > 0 && (
        <div className="border border-[var(--g-border)] p-6 space-y-3 bg-[var(--g-canvas)]">
          <h3 className="font-editorial text-2xl">
            {isTr ? `Sistem Hata Kayıtları (${errorLogs.length})` : `System Error Logs (${errorLogs.length})`}
          </h3>
          <div className="max-h-56 overflow-y-auto divide-y divide-[var(--g-border)] text-xs">
            {errorLogs.slice(0, 30).map((err) => (
              <div key={err.id} className="py-2 flex flex-wrap justify-between gap-2">
                <span>
                  <strong>{err.route}</strong>: {err.message}
                </span>
                <span className="text-[var(--g-muted)] tabular-nums">
                  {new Date(err.timestamp).toLocaleString(isTr ? 'tr-TR' : 'en-US')}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
