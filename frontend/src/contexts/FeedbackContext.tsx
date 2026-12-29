import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { CheckCircle2, X } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { usePreferences } from './PreferencesContext';

interface SuccessState {
  message: string;
  subtitle?: string;
}

interface FeedbackContextValue {
  /** Displays the branded floating logo success modal (call ONLY after backend confirms success) */
  showSuccess: (messageOrKey: string, subtitle?: string) => void;
  dismissSuccess: () => void;
}

const FeedbackContext = createContext<FeedbackContextValue | null>(null);
const SUCCESS_WAVE = [10, 18, 26, 16, 28, 20, 14, 22, 12];

export const FeedbackProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { t } = usePreferences();
  const prefersReducedMotion = useReducedMotion();
  const [success, setSuccess] = useState<SuccessState | null>(null);
  const timerRef = useRef<number | null>(null);

  const dismissSuccess = useCallback(() => {
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setSuccess(null);
  }, []);

  const showSuccess = useCallback(
    (messageOrKey: string, subtitle?: string) => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
      const translated = messageOrKey.includes('.') ? t(messageOrKey, messageOrKey) : messageOrKey;
      setSuccess({ message: translated, subtitle });
      timerRef.current = window.setTimeout(() => {
        setSuccess(null);
        timerRef.current = null;
      }, 2900);
    },
    [t]
  );

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  return (
    <FeedbackContext.Provider value={{ showSuccess, dismissSuccess }}>
      {children}

      <AnimatePresence>
        {success && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 pointer-events-none">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={dismissSuccess}
              className="absolute inset-0 bg-black/55 backdrop-blur-sm pointer-events-auto"
            />
            <motion.div
              initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.88, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.92, y: 8 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              role="status"
              aria-live="polite"
              className="glass-panel relative z-10 pointer-events-auto w-full max-w-sm rounded-3xl border border-emerald-400/50 p-7 text-center shadow-[0_24px_64px_rgba(0,0,0,0.72),0_0_48px_rgba(25,255,140,0.26)] space-y-5"
            >
              <button
                type="button"
                onClick={dismissSuccess}
                aria-label={t('success.close')}
                className="absolute right-3.5 top-3.5 h-8 w-8 rounded-full border border-white/10 bg-white/[0.05] text-zinc-300 hover:text-white flex items-center justify-center"
              >
                <X className="h-4 w-4" />
              </button>

              <div className="flex justify-center pt-2">
                <BrandLogo variant="full" size="md" signal signalColor="emerald" />
              </div>

              {/* Subtle animated musical equalizer pulse (silent, zero auto audio) */}
              <div className="flex items-end justify-center gap-1 h-7" aria-hidden="true">
                {SUCCESS_WAVE.map((h, i) => (
                  <span
                    key={i}
                    style={{
                      height: `${h}px`,
                      animationDelay: `${i * 0.08}s`,
                    }}
                    className="eq-bar w-1 rounded-full bg-gradient-to-t from-emerald-500/80 to-emerald-neon"
                  />
                ))}
              </div>

              <div className="space-y-2">
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500/20 border border-emerald-400/45 text-emerald-neon mx-auto">
                  <CheckCircle2 className="h-6 w-6" />
                </div>
                <h3 className="font-display text-lg font-bold text-white leading-snug">
                  {success.message}
                </h3>
                {success.subtitle && (
                  <p className="text-xs text-zinc-400">{success.subtitle}</p>
                )}
              </div>

              <button
                type="button"
                onClick={dismissSuccess}
                className="inline-flex items-center justify-center rounded-xl bg-emerald-400 px-5 py-2 text-xs font-bold text-black hover:bg-emerald-300 transition-colors"
              >
                {t('success.close')}
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </FeedbackContext.Provider>
  );
};

export function useFeedback() {
  const ctx = useContext(FeedbackContext);
  if (!ctx) {
    throw new Error('useFeedback must be used within a FeedbackProvider');
  }
  return ctx;
}
