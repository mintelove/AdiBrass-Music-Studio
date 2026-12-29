import React from 'react';
import { cn } from '../utils/cn';

interface AnimatedStudioLogoProps {
  src?: string;
  alt?: string;
  imgClassName?: string;
  className?: string;
  testId?: string;
}

/**
 * Reusable official Adi Music Studio animated logo.
 * Applies bold red/magenta pulsing glow and counter-flowing musical signal waves
 * strictly clipped INSIDE the exact transparent PNG silhouette via CSS mask.
 * Zero external circles, rings, or decorative elements around the logo.
 */
export const AnimatedStudioLogo: React.FC<AnimatedStudioLogoProps> = ({
  src = '/assets/adi-music-studio-logo.png',
  alt = 'Adi Music Studio — 0919764840',
  imgClassName = 'block h-44 w-auto object-contain',
  className,
  testId = 'animated-studio-logo',
}) => {
  const maskStyle: React.CSSProperties = {
    WebkitMaskImage: `url('${src}')`,
    maskImage: `url('${src}')`,
  };

  return (
    <div
      className={cn('login-logo-self-glow', className)}
      data-testid={testId}
    >
      <img
        src={src}
        alt={alt}
        className={imgClassName}
        draggable={false}
      />

      {/* Glowing red/magenta signal sweep clipped strictly inside logo pixels */}
      <span
        className="login-logo-signal-mask"
        style={maskStyle}
        aria-hidden="true"
      />

      {/* Flowing audio waveform ribbons clipped strictly inside logo pixels */}
      <span
        className="login-logo-wave-mask"
        style={maskStyle}
        aria-hidden="true"
      >
        <span className="login-logo-wave-track">
          <svg viewBox="0 0 240 240" preserveAspectRatio="none" className="w-1/2 h-full shrink-0">
            <path
              d="M0 95 Q 30 62, 60 95 T 120 95 T 180 95 T 240 95"
              fill="none"
              stroke="rgba(255, 255, 255, 0.85)"
              strokeWidth="4"
            />
            <path
              d="M0 132 Q 30 98, 60 132 T 120 132 T 180 132 T 240 132"
              fill="none"
              stroke="rgba(255, 64, 129, 0.95)"
              strokeWidth="5"
            />
          </svg>
          <svg viewBox="0 0 240 240" preserveAspectRatio="none" className="w-1/2 h-full shrink-0">
            <path
              d="M0 95 Q 30 62, 60 95 T 120 95 T 180 95 T 240 95"
              fill="none"
              stroke="rgba(255, 255, 255, 0.85)"
              strokeWidth="4"
            />
            <path
              d="M0 132 Q 30 98, 60 132 T 120 132 T 180 132 T 240 132"
              fill="none"
              stroke="rgba(255, 64, 129, 0.95)"
              strokeWidth="5"
            />
          </svg>
        </span>

        <span className="login-logo-wave-track-slow">
          <svg viewBox="0 0 240 240" preserveAspectRatio="none" className="w-1/2 h-full shrink-0">
            <path
              d="M0 112 Q 30 144, 60 112 T 120 112 T 180 112 T 240 112"
              fill="none"
              stroke="rgba(255, 23, 68, 0.95)"
              strokeWidth="4.5"
            />
            <path
              d="M0 165 Q 30 145, 60 165 T 120 165 T 180 165 T 240 165"
              fill="none"
              stroke="rgba(255, 200, 220, 0.72)"
              strokeWidth="3"
            />
          </svg>
          <svg viewBox="0 0 240 240" preserveAspectRatio="none" className="w-1/2 h-full shrink-0">
            <path
              d="M0 112 Q 30 144, 60 112 T 120 112 T 180 112 T 240 112"
              fill="none"
              stroke="rgba(255, 23, 68, 0.95)"
              strokeWidth="4.5"
            />
            <path
              d="M0 165 Q 30 145, 60 165 T 120 165 T 180 165 T 240 165"
              fill="none"
              stroke="rgba(255, 200, 220, 0.72)"
              strokeWidth="3"
            />
          </svg>
        </span>
      </span>
    </div>
  );
};
