import React from 'react';
import { cn } from '../utils/cn';

export type MaMLogoSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

interface MaMAppStudioLogoProps {
  size?: MaMLogoSize;
  /** Show subtle animated neon-green ambient glow and ring pulse */
  glow?: boolean;
  className?: string;
  alt?: string;
  testId?: string;
}

const MAM_LOGO_SRC = '/assets/mam-app-studio-logo.jpg';

const SIZE_CLASSES: Record<MaMLogoSize, string> = {
  xs: 'h-6 w-6',
  sm: 'h-10 w-10',
  md: 'h-16 w-16 sm:h-20 sm:w-20',
  lg: 'h-28 w-28 sm:h-36 sm:w-36',
  xl: 'h-40 w-40 min-[375px]:h-48 min-[375px]:w-48 sm:h-56 sm:w-56 md:h-64 md:w-64',
};

const RING_CLASSES: Record<MaMLogoSize, string> = {
  xs: 'border',
  sm: 'border',
  md: 'border-[1.5px]',
  lg: 'border-2',
  xl: 'border-2',
};

/**
 * Reusable perfectly circular official MaM App Studio logo emblem.
 * Preserves the exact 640x640 logo colors, typography, and proportions inside
 * a centered border-radius: 50% mask with pulsing neon-green ambient lighting.
 */
export const MaMAppStudioLogo: React.FC<MaMAppStudioLogoProps> = ({
  size = 'xl',
  glow = true,
  className,
  alt = 'MaM App Studio official logo',
  testId,
}) => {
  const isHero = size === 'xl' || size === 'lg';

  return (
    <div
      data-testid={testId ? `${testId}-frame` : 'mam-circular-logo-frame'}
      className={cn(
        'mam-logo-stage relative inline-flex items-center justify-center rounded-full shrink-0 aspect-square select-none',
        SIZE_CLASSES[size],
        className
      )}
    >
      {/* Ambient pulsing neon-green halo behind the circular logo */}
      {glow && (
        <span
          aria-hidden="true"
          className={cn(
            'mam-logo-ambient',
            size === 'xs' && '!inset-[-20%] !blur-[8px]',
            size === 'sm' && '!inset-[-18%] !blur-[12px]'
          )}
        />
      )}

      {/* Perfectly circular container with neon-green glowing border */}
      <div
        className={cn(
          'relative z-10 h-full w-full rounded-full overflow-hidden bg-[#000000] flex items-center justify-center aspect-square',
          RING_CLASSES[size],
          glow ? 'mam-logo-circle-ring border-[#22ff66]/70' : 'border-[#22ff66]/35'
        )}
      >
        <img
          src={MAM_LOGO_SRC}
          alt={alt}
          data-testid={testId}
          draggable={false}
          className={cn(
            'h-full w-full rounded-full object-contain object-center select-none transition-transform duration-300',
            isHero ? 'scale-[1.03] translate-y-[2%]' : 'scale-[1.08] translate-y-[1.5%]'
          )}
        />
      </div>
    </div>
  );
};

export default MaMAppStudioLogo;
