import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { cn } from '../utils/cn';

interface FinancialSaveResultModalProps {
  open: boolean;
  variant: 'success' | 'error';
  title: string;
  message: string;
  onClose: () => void;
}

/**
 * Portaled dark glassmorphism confirmation popup for Artist Financial Save results.
 * Renders cleanly above GlassPopup (z-[85]) on mobile, tablet, and desktop.
 */
export const FinancialSaveResultModal: React.FC<FinancialSaveResultModalProps> = ({
  open,
  variant,
  title,
  message,
  onClose,
}) => {
  const isSuccess = variant === 'success';

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const content = (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-[9600] flex items-center justify-center p-4 safe-top safe-bottom"
          role="dialog"
          aria-modal="true"
          aria-labelledby="fin-save-result-title"
          data-testid={isSuccess ? 'financial-save-success-popup' : 'financial-save-error-popup'}
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/78 backdrop-blur-md"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 10 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className={cn(
              'relative z-10 w-full max-w-sm rounded-3xl p-6 text-center space-y-4 border backdrop-blur-2xl',
              isSuccess
                ? 'bg-[#07150e]/95 border-emerald-400/60 shadow-[0_28px_80px_rgba(0,0,0,0.82),0_0_40px_rgba(0,255,102,0.28)]'
                : 'bg-[#17090d]/95 border-rose-500/60 shadow-[0_28px_80px_rgba(0,0,0,0.82),0_0_40px_rgba(244,63,94,0.25)]'
            )}
          >
            {/* Glowing Icon */}
            <div className="mx-auto relative flex h-16 w-16 items-center justify-center">
              <span
                aria-hidden="true"
                className={cn(
                  'absolute inset-0 rounded-full blur-xl opacity-75',
                  isSuccess ? 'bg-[#00ff66]/45' : 'bg-rose-500/45'
                )}
              />
              <div
                className={cn(
                  'relative h-16 w-16 rounded-full border-2 flex items-center justify-center',
                  isSuccess
                    ? 'border-emerald-400 bg-emerald-500/20 text-emerald-neon shadow-[0_0_24px_rgba(0,255,102,0.45)]'
                    : 'border-rose-400 bg-rose-500/20 text-rose-300 shadow-[0_0_24px_rgba(244,63,94,0.4)]'
                )}
              >
                {isSuccess ? (
                  <CheckCircle2 className="h-8 w-8" />
                ) : (
                  <AlertCircle className="h-8 w-8" />
                )}
              </div>
            </div>

            <div className="space-y-2">
              <h3
                id="fin-save-result-title"
                className="font-display text-lg sm:text-xl font-bold text-white"
              >
                {title}
              </h3>
              <p className="text-sm text-zinc-300 leading-relaxed">{message}</p>
            </div>

            <div className="pt-1">
              <button
                type="button"
                data-testid={isSuccess ? 'financial-success-ok-btn' : 'financial-error-ok-btn'}
                onClick={onClose}
                className={cn(
                  'w-full rounded-xl px-5 py-3 text-sm font-bold min-h-[46px] transition-all cursor-pointer active:scale-[0.98]',
                  isSuccess
                    ? 'bg-gradient-to-r from-emerald-500 to-[#22ff66] text-[#031409] shadow-[0_0_24px_rgba(0,255,102,0.38)] hover:brightness-110'
                    : 'bg-gradient-to-r from-rose-600 to-red-500 text-white shadow-[0_0_22px_rgba(244,63,94,0.35)] hover:brightness-110'
                )}
              >
                OK
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );

  return typeof document !== 'undefined' ? createPortal(content, document.body) : content;
};
