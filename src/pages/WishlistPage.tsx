import { useEffect, useState } from 'react';
import { useStore } from '../context/StoreContext';
import { ProductCard } from '../components/ProductCard';
import type { OrderRecord } from '../types';
import { formatUSD } from '../components/EditorialImage';

export function WishlistPage() {
  const { wishlist, products, navigate } = useStore();
  const savedProducts = products.filter((p) => wishlist.includes(p.id));

  return (
    <div className="pt-28 pb-24 px-5 md:px-10 max-w-[1440px] mx-auto min-h-[75vh]">
      <div className="mb-10 pb-6 border-b border-[#171717]/10 flex items-end justify-between">
        <div>
          <p className="text-[11px] uppercase tracking-[0.24em] text-[#A99A88] mb-2">
            Saved Pieces
          </p>
          <h1 className="font-editorial text-4xl md:text-5xl text-[#171717]">Wishlist</h1>
        </div>
        <span className="text-xs text-[#34312E]/75 tabular-nums">
          {savedProducts.length} {savedProducts.length === 1 ? 'piece' : 'pieces'}
        </span>
      </div>

      {savedProducts.length === 0 ? (
        <div className="py-20 text-center max-w-md mx-auto">
          <h2 className="font-editorial text-3xl text-[#171717] mb-3">
            Your wishlist is currently empty
          </h2>
          <p className="text-sm text-[#34312E]/75 mb-8">
            Save silhouettes while browsing to keep them close for later consideration.
          </p>
          <button
            type="button"
            onClick={() => navigate('/collections')}
            className="px-7 py-3 bg-[#171717] text-[#F5F2EC] text-xs uppercase tracking-[0.2em] cursor-pointer"
          >
            Explore Collection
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
  const { customerToken, customerUser, setCustomerAuth, navigate } = useStore();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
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
    const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
    const body =
      mode === 'login' ? { email, password } : { firstName, lastName, email, password };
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
        setError(data.error || 'Authentication failed.');
        return;
      }
      setCustomerAuth(data.token, data.user);
    } catch {
      setError('Unable to reach account service.');
    }
  };

  if (customerUser && customerToken) {
    return (
      <div className="pt-28 pb-24 px-6 max-w-4xl mx-auto min-h-[75vh]">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 mb-8 border-b border-[#171717]/10">
          <div>
            <p className="text-[11px] uppercase tracking-[0.24em] text-[#A99A88] mb-2">
              Client Account
            </p>
            <h1 className="font-editorial text-4xl text-[#171717]">
              Welcome, {customerUser.firstName} {customerUser.lastName}
            </h1>
            <p className="text-xs text-[#34312E]/75 mt-1">{customerUser.email}</p>
          </div>
          <button
            type="button"
            onClick={() => setCustomerAuth(null, null)}
            className="px-5 py-2 border border-[#171717]/25 text-xs uppercase tracking-[0.16em] cursor-pointer self-start"
          >
            Sign Out
          </button>
        </div>

        <h2 className="font-editorial text-2xl text-[#171717] mb-4">Order History</h2>
        {orders.length === 0 ? (
          <div className="border border-[#171717]/10 p-8 text-center">
            <p className="text-sm text-[#34312E]/75 mb-4">You have not placed any orders yet.</p>
            <button
              type="button"
              onClick={() => navigate('/collections')}
              className="px-6 py-2.5 bg-[#171717] text-[#F5F2EC] text-xs uppercase tracking-[0.18em] cursor-pointer"
            >
              Browse Collections
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {orders.map((ord) => (
              <div key={ord.id} className="border border-[#171717]/15 p-5 flex justify-between items-center">
                <div>
                  <p className="font-medium text-sm text-[#171717] tabular-nums">{ord.orderNumber}</p>
                  <p className="text-xs text-[#34312E]/75">
                    {new Date(ord.createdAt).toLocaleDateString()} · Status: {ord.status}
                  </p>
                </div>
                <span className="text-sm tabular-nums text-[#171717]">{formatUSD(ord.total)}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="pt-28 pb-24 px-6 max-w-md mx-auto min-h-[75vh]">
      <p className="text-[11px] uppercase tracking-[0.24em] text-[#A99A88] mb-2 text-center">
        Client Access
      </p>
      <h1 className="font-editorial text-4xl text-[#171717] text-center mb-8">
        {mode === 'login' ? 'Sign In' : 'Create Account'}
      </h1>

      <form onSubmit={handleSubmit} className="space-y-4 border border-[#171717]/15 p-7 bg-[#E8E1D7]/30">
        {mode === 'register' && (
          <div className="grid grid-cols-2 gap-3">
            <input
              required
              type="text"
              placeholder="First Name"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              className="px-3.5 py-3 bg-[#F5F2EC] border border-[#171717]/20 text-sm focus:outline-none focus:border-[#171717]"
            />
            <input
              required
              type="text"
              placeholder="Last Name"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              className="px-3.5 py-3 bg-[#F5F2EC] border border-[#171717]/20 text-sm focus:outline-none focus:border-[#171717]"
            />
          </div>
        )}
        <input
          required
          type="email"
          placeholder="Email address"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full px-3.5 py-3 bg-[#F5F2EC] border border-[#171717]/20 text-sm focus:outline-none focus:border-[#171717]"
        />
        <input
          required
          type="password"
          minLength={8}
          placeholder="Password (8+ characters)"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="w-full px-3.5 py-3 bg-[#F5F2EC] border border-[#171717]/20 text-sm focus:outline-none focus:border-[#171717]"
        />
        {error && <p className="text-xs text-rose-700">{error}</p>}
        <button
          type="submit"
          className="w-full py-3.5 bg-[#171717] text-[#F5F2EC] text-xs uppercase tracking-[0.2em] cursor-pointer"
        >
          {mode === 'login' ? 'Sign In' : 'Create Account'}
        </button>
      </form>

      <div className="mt-6 text-center space-y-3 text-xs">
        <button
          type="button"
          onClick={() => {
            setError('');
            setMode(mode === 'login' ? 'register' : 'login');
          }}
          className="underline underline-offset-4 text-[#34312E] hover:text-[#171717] cursor-pointer"
        >
          {mode === 'login'
            ? 'New to GUTTIANS? Create an account'
            : 'Already have an account? Sign in'}
        </button>
        <div>
          <button
            type="button"
            onClick={() => navigate('/admin')}
            className="text-[#34312E]/65 hover:text-[#171717] cursor-pointer"
          >
            Administration Studio →
          </button>
        </div>
      </div>
    </div>
  );
}
