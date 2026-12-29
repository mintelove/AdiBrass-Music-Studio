import React, { useEffect } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { X } from 'lucide-react';
import { cn } from '../utils/cn';

interface GlassPopupProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  icon?: React.ReactNode;
  size?: 'md' | 'lg' | 'xl' | '2xl';
  accent?: 'brand' | 'emerald' | 'purple';
  closeLabel?: string;
  footer?: React.ReactNode;
  children: React.ReactNode;
}

const SIZE_CLASSES: Record<NonNullable<GlassPopupProps['size']>, string> = {
  md: 'max-w-lg',
  lg: 'max-w-2xl',
  xl: 'max-w-4xl',
  '2xl': 'max-w-6xl',
};

const ACCENT_BORDER: Record<NonNullable<GlassPopupProps['accent']>, string> = {
  brand:
    'border-rose-500/45 shadow-[0_28px_80px_rgba(0,0,0,0.72),0_0_48px_rgba(225,29,72,0.22),0_0_24px_rgba(168,85,247,0.16)]',
  emerald:
    'border-emerald-400/45 shadow-[0_28px_80px_rgba(0,0,0,0.72),0_0_48px_rgba(25,255,140,0.2),0_0_24px_rgba(168,85,247,0.14)]',
  purple:
    'border-purple-400/45 shadow-[0_28px_80px_rgba(0,0,0,0.72),0_0_48px_rgba(168,85,247,0.24),0_0_24px_rgba(225,29,72,0.16)]',
};

export const GlassPopup: React.FC<GlassPopupProps> = ({
  open,
  onClose,
  title,
  subtitle,
  icon,
  size = 'xl',
  accent = 'brand',
  closeLabel = 'Close',
  footer,
  children,
}) => {
  const prefersReducedMotion = useReducedMotion();

  // Escape key close + background scroll lock
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-[85] flex items-end sm:items-center justify-center p-0 sm:p-4 md:p-6 safe-top safe-bottom"
          role="dialog"
          aria-modal="true"
          aria-label={title || 'Studio popup window'}
        >
          {/* Blurred transparent overlay keeping underlying page visible */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReducedMotion ? 0.1 : 0.2 }}
            onClick={onClose}
            className="glass-popup-overlay absolute inset-0"
          />

          {/* Transparent glassmorphism popup window */}
          <motion.div
            initial={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, scale: 0.94, y: 18 }
            }
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, scale: 0.95, y: 14 }
            }
            transition={{ duration: prefersReducedMotion ? 0.12 : 0.26, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className={cn(
              'glass-popup-surface relative z-10 w-full flex flex-col overflow-hidden rounded-t-3xl sm:rounded-3xl border max-h-[94dvh] sm:max-h-[90dvh]',
              SIZE_CLASSES[size],
              ACCENT_BORDER[accent]
            )}
          >
            {/* Subtle ambient studio lighting accents */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-24 -left-24 h-56 w-56 rounded-full bg-rose-600/18 blur-3xl music-beat-halo"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-24 -right-24 h-56 w-56 rounded-full bg-purple-600/16 blur-3xl music-beat-halo"
            />

            {/* Sticky translucent header with musical wave divider */}
            <div className="relative z-10 shrink-0 flex items-center justify-between gap-3 px-4 sm:px-6 py-4 border-b border-white/10 bg-black/25 backdrop-blur-xl">
              <div className="flex items-center gap-3 min-w-0">
                {icon && (
                  <div className="h-10 w-10 rounded-xl border border-white/15 bg-white/[0.06] flex items-center justify-center shrink-0">
                    {icon}
                  </div>
                )}
                <div className="min-w-0">
                  {title && (
                    <h2 className="font-display text-base sm:text-lg font-bold text-white truncate">
                      {title}
                    </h2>
                  )}
                  {subtitle && (
                    <p className="text-[11px] sm:text-xs text-zinc-400 truncate">{subtitle}</p>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label={closeLabel}
                title={closeLabel}
                className="h-9 w-9 rounded-xl border border-white/15 bg-white/[0.06] text-zinc-200 hover:text-white hover:border-rose-400/50 hover:bg-rose-500/20 flex items-center justify-center transition-colors shrink-0"
              >
                <X className="h-4 w-4" />
              </button>

              {/* Animated musical signal wave line along header bottom */}
              <span className="global-search-line opacity-75" aria-hidden="true" />
            </div>

            {/* Scrollable content body */}
            <div className="relative z-10 flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6">
              {children}
            </div>

            {/* Optional sticky footer */}
            {footer && (
              <div className="relative z-10 shrink-0 px-4 sm:px-6 py-3.5 border-t border-white/10 bg-black/25 backdrop-blur-xl">
                {footer}
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
