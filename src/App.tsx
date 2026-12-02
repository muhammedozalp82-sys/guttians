import { useEffect, useState } from 'react';
import { AnimatePresence, motion, MotionConfig, useReducedMotion } from 'motion/react';
import { StoreProvider, useStore } from './context/StoreContext';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { CartDrawer } from './components/CartDrawer';
import { SearchOverlay } from './components/SearchOverlay';
import { QuickViewModal } from './components/QuickViewModal';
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

function GUTTIANSAppShell() {
  const { path, toastMessage, loading } = useStore();
  const [introVisible, setIntroVisible] = useState(true);
  const prefersReduced = useReducedMotion();

  useEffect(() => {
    const timer = window.setTimeout(() => setIntroVisible(false), prefersReduced ? 150 : 950);
    return () => window.clearTimeout(timer);
  }, [prefersReduced]);

  const renderPage = () => {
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
    if (path === '/admin') return <AdminPage />;

    const cleanSlug = path.replace(/^\/+/, '');
    if (SERVICE_SLUGS.has(cleanSlug)) {
      return <CustomerServicePage slug={cleanSlug} />;
    }

    return <HomePage />;
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F2EC] text-[#34312E]">
      {/* Refined Editorial Curtain Reveal */}
      <AnimatePresence>
        {(introVisible || loading) && (
          <motion.div
            initial={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
            className="fixed inset-0 z-50 bg-[#F5F2EC] flex flex-col items-center justify-center pointer-events-none"
          >
            <motion.img
              initial={prefersReduced ? { opacity: 1 } : { opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5 }}
              src="/assets/aistudio/guttians_logo_74de7627.png"
              alt="GUTTIANS"
              className="w-56 sm:w-72 h-auto mix-blend-multiply"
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
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
          >
            {renderPage()}
          </motion.div>
        </AnimatePresence>
      </main>

      <Footer />

      <CartDrawer />
      <SearchOverlay />
      <QuickViewModal />

      {/* Subtle Toast Confirmation */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={prefersReduced ? { opacity: 1 } : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            className="fixed bottom-6 right-6 z-50 bg-[#171717] text-[#F5F2EC] px-5 py-3 text-xs tracking-[0.14em] uppercase shadow-lg"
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
