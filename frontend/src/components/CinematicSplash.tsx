import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { AnimatedStudioLogo } from './AnimatedStudioLogo';

interface CinematicSplashProps {
  visible?: boolean;
  message?: string;
  minDurationMs?: number;
  onComplete?: () => void;
}

const WAVE_BARS = [16, 30, 44, 26, 52, 34, 48, 28, 38, 22, 46, 32, 20, 36, 18];

export const CinematicSplash: React.FC<CinematicSplashProps> = ({
  visible = true,
  message = 'Preparing Your Studio Experience',
  minDurationMs = 0,
  onComplete,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [hold, setHold] = useState(minDurationMs > 0);

  useEffect(() => {
    if (minDurationMs <= 0) return;
    const timer = window.setTimeout(() => {
      setHold(false);
      onComplete?.();
    }, prefersReducedMotion ? 250 : minDurationMs);
    return () => window.clearTimeout(timer);
  }, [minDurationMs, onComplete, prefersReducedMotion]);

  const show = visible || hold;

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          key="cinematic-splash"
          initial={{ opacity: 1 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: prefersReducedMotion ? 0.15 : 0.65, ease: 'easeInOut' } }}
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#060608] overflow-hidden px-6 safe-top safe-bottom"
          role="status"
          aria-live="polite"
        >
          {/* Ambient subtle studio backdrop */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 50% 45%, rgba(225,29,72,0.18) 0%, rgba(219,39,119,0.08) 38%, transparent 70%)',
            }}
          />

          <div className="pointer-events-none absolute inset-0 studio-grid-bg opacity-50" />

          {/* Official Transparent Logo — exact same internal glow & flowing wave animation as Login Page */}
          <motion.div
            initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: prefersReducedMotion ? 0.1 : 0.7, ease: [0.16, 1, 0.3, 1] }}
            className="relative flex flex-col items-center"
          >
            <div className="p-2 flex items-center justify-center">
              <AnimatedStudioLogo
                src="/assets/adi-music-studio-logo.png"
                alt="Adi Music Studio — 0919764840"
                imgClassName="block h-56 sm:h-72 w-auto object-contain"
                testId="splash-animated-logo"
              />
            </div>

            {/* Delicate animated audio waveform */}
            <div className="mt-6 flex items-end justify-center gap-1.5 h-8" aria-hidden="true">
              {WAVE_BARS.map((h, idx) => (
                <motion.span
                  key={idx}
                  className="w-[3px] rounded-full bg-gradient-to-t from-red-700 via-rose-500 to-pink-400"
                  style={{ height: `${Math.max(8, Math.round(h * 0.55))}px` }}
                  animate={
                    prefersReducedMotion
                      ? undefined
                      : { scaleY: [0.3, 1, 0.45] }
                  }
                  transition={{
                    duration: 1.2 + (idx % 4) * 0.2,
                    repeat: Infinity,
                    repeatType: 'mirror',
                    delay: idx * 0.05,
                    ease: 'easeInOut',
                  }}
                />
              ))}
            </div>

            <motion.p
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: prefersReducedMotion ? 0 : 0.35, duration: 0.5 }}
              className="mt-6 text-xs sm:text-sm tracking-[0.22em] uppercase text-zinc-300/90 font-medium text-center"
            >
              {message}
            </motion.p>

            {/* Minimal progress bar */}
            <div className="mt-4 w-44 h-[2px] rounded-full bg-white/10 overflow-hidden">
              <motion.div
                className="h-full bg-gradient-to-r from-red-600 via-rose-500 to-pink-500"
                initial={{ x: '-100%' }}
                animate={{ x: '100%' }}
                transition={{
                  duration: 1.4,
                  repeat: Infinity,
                  ease: 'easeInOut',
                }}
              />
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
