import { AnimatePresence, motion } from 'motion/react';
import { ShieldAlert, X } from 'lucide-react';
import { ISRAEL_POLICY_STATEMENT, useStore } from '../context/StoreContext';
import { getGlobalUiString } from '../i18n';

export function IsraelRestrictionModal() {
  const { israelModalOpen, setIsraelModalOpen, countries, lang } = useStore();

  if (!israelModalOpen) return null;

  const israelEntry = countries.find((c) => c.code === 'IL');
  const statement = israelEntry?.restrictionReason || ISRAEL_POLICY_STATEMENT;

  return (
    <AnimatePresence>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-4"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="israel-policy-title"
      >
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => setIsraelModalOpen(false)}
          className="fixed inset-0 bg-black/75 backdrop-blur-[2px]"
        />

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 12 }}
          className="relative z-10 w-full max-w-lg bg-[var(--g-canvas)] text-[var(--g-text)] border border-[var(--g-text)] p-8 shadow-2xl"
        >
          <div className="flex items-start justify-between gap-4 pb-5 border-b border-[var(--g-border)]">
            <div className="flex items-center gap-3">
              <ShieldAlert className="w-5 h-5 shrink-0" strokeWidth={1.6} />
              <div>
                <p className="text-[10px] uppercase tracking-[0.22em] text-[var(--g-text-muted)]">
                  GUTTIANS · WHERE CIVILIZATION BEGINS.
                </p>
                <h2 id="israel-policy-title" className="font-editorial text-xl mt-1">
                  {getGlobalUiString(lang, 'israelModalTitle')}
                </h2>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsraelModalOpen(false)}
              aria-label={getGlobalUiString(lang, 'dismiss')}
              className="p-1.5 hover:bg-[var(--g-surface)] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <p className="mt-6 text-sm leading-relaxed text-[var(--g-text-secondary)]">
            {statement}
          </p>

          <div className="mt-8 flex justify-end">
            <button
              type="button"
              onClick={() => setIsraelModalOpen(false)}
              className="px-6 py-3 bg-[var(--g-accent)] text-[var(--g-accent-text)] text-xs uppercase tracking-[0.18em] cursor-pointer hover:opacity-90 transition-opacity"
            >
              {getGlobalUiString(lang, 'dismiss')}
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
