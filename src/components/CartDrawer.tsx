import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { EditorialImage, formatUSD } from './EditorialImage';

export function CartDrawer() {
  const {
    cart,
    cartCount,
    cartSubtotal,
    cartOpen,
    setCartOpen,
    updateCartQuantity,
    removeFromCart,
    navigate,
    settings,
  } = useStore();
  const prefersReduced = useReducedMotion();

  const estimatedShipping = settings?.standardShippingRate ?? 18;

  return (
    <AnimatePresence>
      {cartOpen && (
        <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="Shopping Bag">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            onClick={() => setCartOpen(false)}
            className="fixed inset-0 bg-[#171717]/45 backdrop-blur-[2px]"
          />

          {/* Slide-in Drawer */}
          <motion.aside
            initial={prefersReduced ? { opacity: 1 } : { x: '100%' }}
            animate={{ x: 0 }}
            exit={prefersReduced ? { opacity: 0 } : { x: '100%' }}
            transition={{ duration: 0.34, ease: [0.16, 1, 0.3, 1] }}
            className="relative w-full max-w-md bg-[#F5F2EC] text-[#171717] h-full flex flex-col shadow-2xl border-l border-[#171717]/10"
          >
            {/* Header */}
            <div className="px-6 py-5 border-b border-[#171717]/10 flex items-center justify-between">
              <div>
                <h2 className="font-editorial text-2xl tracking-wide">Shopping Bag</h2>
                <p className="text-xs text-[#34312E]/70 tabular-nums mt-0.5">
                  {cartCount} {cartCount === 1 ? 'item' : 'items'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                aria-label="Close shopping bag"
                className="p-2 -mr-2 min-w-[44px] min-h-[44px] flex items-center justify-center hover:opacity-60 transition-opacity cursor-pointer"
              >
                <X className="w-5 h-5" strokeWidth={1.4} />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto px-6 py-6">
              {cart.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center py-16">
                  <ShoppingBag className="w-8 h-8 text-[#A99A88] mb-4" strokeWidth={1.2} />
                  <h3 className="font-editorial text-2xl text-[#171717] mb-2">
                    Your bag is currently empty
                  </h3>
                  <p className="text-sm text-[#34312E]/75 max-w-xs mb-8 leading-relaxed">
                    Discover architectural silhouettes, fine-gauge cashmere, and tailored essentials from our latest collection.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setCartOpen(false);
                      navigate('/collections');
                    }}
                    className="px-7 py-3 bg-[#171717] text-[#F5F2EC] text-xs uppercase tracking-[0.18em] hover:bg-[#34312E] transition-colors cursor-pointer"
                  >
                    Explore Collection
                  </button>
                </div>
              ) : (
                <ul className="divide-y divide-[#171717]/10">
                  {cart.map((item) => (
                    <li
                      key={`${item.productId}_${item.size}_${item.color}`}
                      className="py-5 first:pt-0 flex gap-4"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setCartOpen(false);
                          navigate(`/products/${item.slug}`);
                        }}
                        className="w-20 shrink-0 cursor-pointer"
                      >
                        <EditorialImage
                          src={item.image}
                          alt={item.name}
                          aspectClassName="aspect-[3/4]"
                        />
                      </button>

                      <div className="flex-1 min-w-0 flex flex-col justify-between">
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setCartOpen(false);
                                navigate(`/products/${item.slug}`);
                              }}
                              className="text-sm font-medium text-[#171717] text-left hover:underline cursor-pointer"
                            >
                              {item.name}
                            </button>
                            <span className="text-sm text-[#171717] tabular-nums shrink-0">
                              {formatUSD(item.price * item.quantity)}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-[#34312E]/75">
                            {item.color} · Size {item.size}
                          </p>
                        </div>

                        <div className="mt-4 flex items-center justify-between">
                          <div className="inline-flex items-center border border-[#171717]/20">
                            <button
                              type="button"
                              aria-label="Decrease quantity"
                              onClick={() =>
                                updateCartQuantity(item.productId, item.size, item.color, item.quantity - 1)
                              }
                              className="w-8 h-8 flex items-center justify-center hover:bg-[#E8E1D7] transition-colors cursor-pointer"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="w-8 text-center text-xs tabular-nums">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              aria-label="Increase quantity"
                              onClick={() =>
                                updateCartQuantity(item.productId, item.size, item.color, item.quantity + 1)
                              }
                              className="w-8 h-8 flex items-center justify-center hover:bg-[#E8E1D7] transition-colors cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => removeFromCart(item.productId, item.size, item.color)}
                            aria-label={`Remove ${item.name}`}
                            className="p-2 text-[#34312E]/60 hover:text-[#171717] transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" strokeWidth={1.4} />
                          </button>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Footer Summary */}
            {cart.length > 0 && (
              <div className="p-6 border-t border-[#171717]/10 bg-[#E8E1D7]/45 space-y-4">
                <div className="space-y-2 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-[#34312E]">Subtotal</span>
                    <span className="font-medium text-[#171717] tabular-nums">
                      {formatUSD(cartSubtotal)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs text-[#34312E]/80">
                    <span>Estimated US Standard Shipping</span>
                    <span className="tabular-nums">{formatUSD(estimatedShipping)}</span>
                  </div>
                  <p className="text-[11px] text-[#34312E]/65">
                    US sales tax and express shipping options are calculated at checkout.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setCartOpen(false);
                    navigate('/checkout');
                  }}
                  className="w-full py-3.5 bg-[#171717] text-[#F5F2EC] text-xs uppercase tracking-[0.2em] hover:bg-[#34312E] transition-colors cursor-pointer"
                >
                  Proceed to Checkout
                </button>
              </div>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
