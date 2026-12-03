import { useEffect, useState } from 'react';
import { AnimatePresence, motion, MotionConfig, useReducedMotion } from 'motion/react';
import { StoreProvider, useStore } from './context/StoreContext';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { CartDrawer } from './components/CartDrawer';
import { SearchOverlay } from './components/SearchOverlay';
import { QuickViewModal } from './components/QuickViewModal';
import { CountrySelectorModal } from './components/CountrySelectorModal';
import { IsraelRestrictionModal } from './components/IsraelRestrictionModal';
import { CompareDrawer } from './components/CompareDrawer';
import { HomePage } from './pages/HomePage';
import { CollectionPage } from './pages/CollectionPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { OrderConfirmationPage } from './pages/OrderConfirmationPage';
import { AboutPage } from './pages/AboutPage';
import { CustomerServicePage } from './pages/CustomerServicePage';
import { AccountPage, WishlistPage } from './pages/WishlistPage';
import { AdminPage } from './pages/AdminPage';

const SERVICE_SLUGS = new Set([
  'company-info',
  'contact',
  'faq',
  'shipping',
  'returns',
  'distance-sales-agreement',
  'size-guide',
  'privacy',
  'terms',
  'accessibility',
]);

function isAdminRoute(pathname: string): boolean {
  const customRoute = import.meta.env.VITE_ADMIN_ROUTE_PATH;
  return (
    pathname === '/studio-manage' ||
    pathname === '/admin' ||
    (typeof customRoute === 'string' && customRoute.trim().length > 1 && pathname === customRoute.trim())
  );
}

function GUTTIANSAppShell() {
  const { path, toastMessage, loading, branding, dir } = useStore();
  const adminMode = isAdminRoute(path);
  const [introVisible, setIntroVisible] = useState(!adminMode);
  const prefersReduced = useReducedMotion();

  useEffect(() => {
    if (adminMode) {
      setIntroVisible(false);
      return;
    }
    const timer = window.setTimeout(() => setIntroVisible(false), prefersReduced ? 120 : 850);
    return () => window.clearTimeout(timer);
  }, [prefersReduced, adminMode]);

  const renderPage = () => {
    if (adminMode) return <AdminPage />;
    if (path === '/') return <HomePage />;
    if (path === '/collections') return <CollectionPage />;
    if (path.startsWith('/collections/')) {
      return <CollectionPage collectionSlug={path.replace('/collections/', '')} />;
    }
    if (path.startsWith('/products/')) {
      return <ProductDetailPage slug={path.replace('/products/', '')} />;
    }
    if (path === '/about') return <AboutPage />;
    if (path === '/checkout') return <CheckoutPage />;
    if (path === '/order-confirmation') return <OrderConfirmationPage />;
    if (path === '/wishlist') return <WishlistPage />;
    if (path === '/account') return <AccountPage />;

    const cleanSlug = path.replace(/^\/+/, '');
    if (SERVICE_SLUGS.has(cleanSlug)) {
      return <CustomerServicePage slug={cleanSlug} />;
    }

    return <HomePage />;
  };

  const splashLogo = branding?.mainLogo || '/assets/aistudio/guttians_sego_black.png';

  return (
    <div dir={dir} className="min-h-screen flex flex-col bg-[var(--g-canvas)] text-[var(--g-text)]">
      {/* Refined Monochrome Curtain Reveal */}
      <AnimatePresence>
        {!adminMode && (introVisible || loading) && (
          <motion.div
            initial={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="fixed inset-0 z-50 bg-[var(--g-canvas)] flex flex-col items-center justify-center pointer-events-none"
          >
            <motion.img
              initial={prefersReduced ? { opacity: 1 } : { opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.45 }}
              src={splashLogo}
              alt="GUTTIANS"
              className="w-72 sm:w-96 md:w-[440px] h-auto dark:invert"
            />
          </motion.div>
        )}
      </AnimatePresence>

      <Header />

      <main className="flex-1">
        <AnimatePresence mode="wait">
          <motion.div
            key={path}
            initial={prefersReduced ? { opacity: 1 } : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReduced ? { opacity: 1 } : { opacity: 0 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
          >
            {renderPage()}
          </motion.div>
        </AnimatePresence>
      </main>

      {!adminMode && <Footer />}

      <CartDrawer />
      <SearchOverlay />
      <QuickViewModal />
      <CountrySelectorModal />
      <IsraelRestrictionModal />
      <CompareDrawer />

      {/* Subtle Monochrome Toast Confirmation */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={prefersReduced ? { opacity: 1 } : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            className="fixed bottom-6 right-6 z-[70] bg-[var(--g-accent)] text-[var(--g-accent-text)] border border-[var(--g-border)] px-5 py-3 text-xs tracking-[0.14em] uppercase"
            role="status"
          >
            {toastMessage}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <StoreProvider>
        <GUTTIANSAppShell />
      </StoreProvider>
    </MotionConfig>
  );
}
