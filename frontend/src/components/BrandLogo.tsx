import React from 'react';
import { cn } from '../utils/cn';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showText?: boolean;
  variant?: 'auto' | 'full' | 'mark';
  /** Render subtle animated musical signal rings around the logo */
  signal?: boolean;
  /** Signal accent color (default crimson/magenta; emerald for success modals) */
  signalColor?: 'brand' | 'emerald';
  className?: string;
  /** Optional override for the logo image dimensions (e.g. responsive sizing in TopBar) */
  imgClassName?: string;
}

const FULL_LOGO_SRC = '/assets/adi-music-studio-logo.png';
const MARK_LOGO_SRC = '/assets/adi-music-studio-mark.png';

export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 'md',
  showText = true,
  variant = 'auto',
  signal = false,
  signalColor = 'brand',
  className,
  imgClassName,
}) => {
  const effectiveVariant = variant === 'auto' ? (showText ? 'full' : 'mark') : variant;
  const ringClass = signalColor === 'emerald' ? 'signal-ring signal-ring-green' : 'signal-ring';

  if (effectiveVariant === 'full') {
    const imgSize = {
      sm: 'h-12',
      md: 'h-20',
      lg: 'h-28',
      xl: 'h-44 sm:h-52',
    }[size];

    return (
      <div className={cn('relative inline-flex items-center justify-center select-none', className)}>
        {signal && (
          <>
            <span className={ringClass} aria-hidden="true" />
            <span className={cn(ringClass, 'signal-ring-delay')} aria-hidden="true" />
          </>
        )}
        <img
          src={FULL_LOGO_SRC}
          alt="Adi Music Studio — 0919764840"
          className={cn('relative z-10 w-auto object-contain logo-soft-glow', imgSize, imgClassName)}
          draggable={false}
        />
      </div>
    );
  }

  const markSize = {
    sm: 'h-9 w-9',
    md: 'h-11 w-11',
    lg: 'h-14 w-14',
    xl: 'h-24 w-24',
  }[size];

  return (
    <div className={cn('relative inline-flex items-center gap-2.5 select-none', className)}>
      <div className="relative inline-flex items-center justify-center shrink-0">
        {signal && (
          <>
            <span className={ringClass} aria-hidden="true" />
            <span className={cn(ringClass, 'signal-ring-delay')} aria-hidden="true" />
          </>
        )}
        <img
          src={MARK_LOGO_SRC}
          alt="Adi Music Studio"
          className={cn('relative z-10 object-contain shrink-0 logo-soft-glow', markSize, imgClassName)}
          draggable={false}
        />
      </div>
      {showText && (
        <div className="leading-tight min-w-0">
          <div className="font-display font-bold tracking-tight text-white text-base truncate">
            ADI <span className="text-rose-500">MUSIC</span>
          </div>
          <div className="uppercase tracking-[0.2em] text-zinc-400 text-[10px] font-medium truncate">
            Studio
          </div>
        </div>
      )}
    </div>
  );
};
