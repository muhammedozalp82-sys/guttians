import { useEffect, useState } from 'react';
import { useStore } from '../context/StoreContext';
import { ProductCard } from '../components/ProductCard';
import type { OrderRecord } from '../types';
import { formatUSD } from '../components/EditorialImage';

export function WishlistPage() {
  const { wishlist, products, navigate, lang } = useStore();
  const savedProducts = products.filter((p) => wishlist.includes(p.id));
  const isTr = lang === 'tr';

  return (
    <div className="pt-32 pb-24 px-5 md:px-10 max-w-[1440px] mx-auto min-h-[75vh] bg-[var(--g-canvas)] text-[var(--g-text)]">
      <div className="mb-10 pb-6 border-b border-[var(--g-border)] flex items-end justify-between">
        <div>
          <p className="text-[11px] uppercase tracking-[0.24em] text-[var(--g-text-muted)] mb-2">
            {isTr ? 'Kaydedilen Parçalar' : 'Saved Pieces'}
          </p>
          <h1 className="font-editorial text-4xl md:text-5xl text-[var(--g-text)]">
            {isTr ? 'Favorilerim' : 'Wishlist'}
          </h1>
        </div>
        <span className="text-xs text-[var(--g-text-muted)] tabular-nums">
          {savedProducts.length}{' '}
          {isTr ? 'parça' : savedProducts.length === 1 ? 'piece' : 'pieces'}
        </span>
      </div>

      {savedProducts.length === 0 ? (
        <div className="py-20 text-center max-w-md mx-auto">
          <h2 className="font-editorial text-3xl text-[var(--g-text)] mb-3">
            {isTr ? 'Favori listeniz şu an boş' : 'Your wishlist is currently empty'}
          </h2>
          <p className="text-sm text-[var(--g-text-muted)] mb-8">
            {isTr
              ? 'Daha sonra incelemek üzere beğendiğiniz silüetleri favorilerinize ekleyebilirsiniz.'
              : 'Save silhouettes while browsing to keep them close for later consideration.'}
          </p>
          <button
            type="button"
            onClick={() => navigate('/collections')}
            className="px-7 py-3 bg-[var(--g-accent)] text-[var(--g-accent-text)] text-xs uppercase tracking-[0.2em] cursor-pointer"
          >
            {isTr ? 'Koleksiyonu Keşfet' : 'Explore Collection'}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
          {savedProducts.map((p, idx) => (
            <ProductCard key={p.id} product={p} index={idx} />
          ))}
        </div>
      )}
    </div>
  );
}

export function AccountPage() {
  const { customerToken, customerUser, setCustomerAuth, navigate, lang, countryCode } = useStore();
  const isTr = lang === 'tr';
  const [mode, setMode] = useState<'login' | 'register' | 'reset'>('login');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [resetRequested, setResetRequested] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [error, setError] = useState('');
  const [orders, setOrders] = useState<OrderRecord[]>([]);

  useEffect(() => {
    if (!customerToken) return;
    fetch('/api/account/me', {
      headers: { Authorization: `Bearer ${customerToken}` },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { orders?: OrderRecord[] } | null) => {
        if (data?.orders) setOrders(data.orders);
      })
      .catch(() => {});
  }, [customerToken]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setStatusMsg('');

    if (mode === 'reset') {
      try {
        if (!resetRequested) {
          const res = await fetch('/api/auth/reset-request', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, lang }),
          });
          const data = (await res.json()) as { error?: string };
          if (!res.ok) {
            setError(data.error || 'Unable to send reset code.');
            return;
          }
          setResetRequested(true);
          setStatusMsg(
            isTr
              ? 'E-posta adresiniz kayıtlıysa doğrulama kodu gönderildi.'
              : 'If this email is registered, a verification code has been sent.'
          );
        } else {
          const res = await fetch('/api/auth/reset-confirm', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, code: resetCode, newPassword: password }),
          });
          const data = (await res.json()) as { error?: string };
          if (!res.ok) {
            setError(data.error || 'Unable to reset password.');
            return;
          }
          setMode('login');
          setResetRequested(false);
          setResetCode('');
          setPassword('');
          setStatusMsg(isTr ? 'Şifreniz güncellendi, giriş yapabilirsiniz.' : 'Password updated. Please sign in.');
        }
      } catch {
        setError(isTr ? 'İşlem tamamlanamadı.' : 'Request failed.');
      }
      return;
    }

    const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
    const body =
      mode === 'login'
        ? { email, password }
        : { firstName, lastName, email, password, preferredCountry: countryCode, preferredLang: lang };
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = (await res.json()) as {
        token?: string;
        user?: { id: string; email: string; firstName: string; lastName: string; role: 'customer' };
        error?: string;
      };
      if (!res.ok || !data.token || !data.user) {
        setError(data.error || (isTr ? 'Kimlik doğrulama başarısız oldu.' : 'Authentication failed.'));
        return;
      }
      setCustomerAuth(data.token, data.user);
    } catch {
      setError(isTr ? 'Hesap servisine şu an ulaşılamıyor.' : 'Unable to reach account service.');
    }
  };

  if (customerUser && customerToken) {
    return (
      <div className="pt-32 pb-24 px-6 max-w-4xl mx-auto min-h-[75vh] bg-[var(--g-canvas)] text-[var(--g-text)]">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 mb-8 border-b border-[var(--g-border)]">
          <div>
            <p className="text-[11px] uppercase tracking-[0.24em] text-[var(--g-text-muted)] mb-2">
              {isTr ? 'Müşteri Hesabı' : 'Client Account'}
            </p>
            <h1 className="font-editorial text-4xl text-[var(--g-text)]">
              {isTr ? 'Hoş Geldiniz' : 'Welcome'}, {customerUser.firstName} {customerUser.lastName}
            </h1>
            <p className="text-xs text-[var(--g-text-muted)] mt-1">{customerUser.email}</p>
          </div>
          <button
            type="button"
            onClick={() => setCustomerAuth(null, null)}
            className="px-5 py-2 border border-[var(--g-border)] text-xs uppercase tracking-[0.16em] cursor-pointer self-start hover:border-[var(--g-text)]"
          >
            {isTr ? 'Çıkış Yap' : 'Sign Out'}
          </button>
        </div>

        <h2 className="font-editorial text-2xl text-[var(--g-text)] mb-4">
          {isTr ? 'Sipariş Geçmişi' : 'Order History'}
        </h2>
        {orders.length === 0 ? (
          <div className="border border-[var(--g-border)] p-8 text-center">
            <p className="text-sm text-[var(--g-text-muted)] mb-4">
              {isTr ? 'Henüz bir sipariş oluşturmadınız.' : 'You have not placed any orders yet.'}
            </p>
            <button
              type="button"
              onClick={() => navigate('/collections')}
              className="px-6 py-2.5 bg-[var(--g-accent)] text-[var(--g-accent-text)] text-xs uppercase tracking-[0.18em] cursor-pointer"
            >
              {isTr ? 'Koleksiyonları İncele' : 'Browse Collections'}
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {orders.map((ord) => (
              <div key={ord.id} className="border border-[var(--g-border)] p-5 flex justify-between items-center">
                <div>
                  <p className="font-medium text-sm text-[var(--g-text)] tabular-nums">{ord.orderNumber}</p>
                  <p className="text-xs text-[var(--g-text-muted)]">
                    {new Date(ord.createdAt).toLocaleDateString(isTr ? 'tr-TR' : 'en-US')} ·{' '}
                    {isTr ? 'Durum' : 'Status'}: {ord.status}
                    {ord.trackingNumber ? ` · ${ord.carrierName || 'Track'}: ${ord.trackingNumber}` : ''}
                  </p>
                </div>
                <span className="text-sm tabular-nums text-[var(--g-text)]">{formatUSD(ord.total)}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="pt-32 pb-24 px-6 max-w-md mx-auto min-h-[75vh] bg-[var(--g-canvas)] text-[var(--g-text)]">
      <p className="text-[11px] uppercase tracking-[0.24em] text-[var(--g-text-muted)] mb-2 text-center">
        {isTr ? 'Müşteri Girişi' : 'Client Access'}
      </p>
      <h1 className="font-editorial text-4xl text-[var(--g-text)] text-center mb-8">
        {mode === 'login'
          ? isTr
            ? 'Giriş Yap'
            : 'Sign In'
          : mode === 'register'
          ? isTr
            ? 'Hesap Oluştur'
            : 'Create Account'
          : isTr
          ? 'Şifre Sıfırlama'
          : 'Reset Password'}
      </h1>

      <form onSubmit={handleSubmit} className="space-y-4 border border-[var(--g-border)] p-7 bg-[var(--g-surface)]">
        {mode === 'register' && (
          <div className="grid grid-cols-2 gap-3">
            <input
              required
              type="text"
              placeholder={isTr ? 'Ad' : 'First Name'}
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              className="px-3.5 py-3 bg-[var(--g-canvas)] border border-[var(--g-border)] text-sm focus:outline-none focus:border-[var(--g-text)]"
            />
            <input
              required
              type="text"
              placeholder={isTr ? 'Soyad' : 'Last Name'}
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              className="px-3.5 py-3 bg-[var(--g-canvas)] border border-[var(--g-border)] text-sm focus:outline-none focus:border-[var(--g-text)]"
            />
          </div>
        )}
        <input
          required
          type="email"
          placeholder={isTr ? 'E-posta adresi' : 'Email address'}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full px-3.5 py-3 bg-[var(--g-canvas)] border border-[var(--g-border)] text-sm focus:outline-none focus:border-[var(--g-text)]"
        />
        {mode === 'reset' && resetRequested && (
          <input
            required
            type="text"
            placeholder={isTr ? '6 haneli doğrulama kodu' : '6-digit verification code'}
            value={resetCode}
            onChange={(e) => setResetCode(e.target.value)}
            className="w-full px-3.5 py-3 bg-[var(--g-canvas)] border border-[var(--g-border)] text-sm focus:outline-none focus:border-[var(--g-text)]"
          />
        )}
        {(mode !== 'reset' || resetRequested) && (
          <input
            required
            type="password"
            minLength={8}
            placeholder={
              mode === 'reset'
                ? isTr
                  ? 'Yeni şifre (8+ karakter)'
                  : 'New password (8+ characters)'
                : isTr
                ? 'Şifre (en az 8 karakter)'
                : 'Password (8+ characters)'
            }
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full px-3.5 py-3 bg-[var(--g-canvas)] border border-[var(--g-border)] text-sm focus:outline-none focus:border-[var(--g-text)]"
          />
        )}
        {statusMsg && <p className="text-xs text-[var(--g-text)]">{statusMsg}</p>}
        {error && <p className="text-xs text-[var(--g-text)] underline">{error}</p>}
        <button
          type="submit"
          className="w-full py-3.5 bg-[var(--g-accent)] text-[var(--g-accent-text)] text-xs uppercase tracking-[0.2em] cursor-pointer"
        >
          {mode === 'login'
            ? isTr
              ? 'Giriş Yap'
              : 'Sign In'
            : mode === 'register'
            ? isTr
              ? 'Hesap Oluştur'
              : 'Create Account'
            : resetRequested
            ? isTr
              ? 'Şifreyi Güncelle'
              : 'Update Password'
            : isTr
            ? 'Sıfırlama Kodu Gönder'
            : 'Send Reset Code'}
        </button>
      </form>

      <div className="mt-6 text-center space-y-3 text-xs">
        <button
          type="button"
          onClick={() => {
            setError('');
            setStatusMsg('');
            setMode(mode === 'login' ? 'register' : 'login');
          }}
          className="underline underline-offset-4 text-[var(--g-text-secondary)] hover:text-[var(--g-text)] cursor-pointer block mx-auto"
        >
          {mode === 'login'
            ? isTr
              ? 'GUTTIANS’ta yeni misiniz? Hesap oluşturun'
              : 'New to GUTTIANS? Create an account'
            : isTr
            ? 'Giriş ekranına dön'
            : 'Back to Sign In'}
        </button>

        {mode !== 'reset' && (
          <button
            type="button"
            onClick={() => {
              setError('');
              setStatusMsg('');
              setResetRequested(false);
              setMode('reset');
            }}
            className="text-[var(--g-text-muted)] hover:text-[var(--g-text)] cursor-pointer"
          >
            {isTr ? 'Şifremi Unuttum' : 'Forgot Password?'}
          </button>
        )}
      </div>
    </div>
  );
}
