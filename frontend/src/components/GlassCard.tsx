import React from 'react';
import { cn } from '../utils/cn';

interface GlassCardProps extends React.HTMLAttributes<HTMLDivElement> {
  hoverable?: boolean;
  glow?: boolean;
}

export const GlassCard: React.FC<GlassCardProps> = ({
  hoverable = false,
  glow = false,
  className,
  children,
  ...rest
}) => {
  return (
    <div
      className={cn(
        'glass-panel rounded-2xl',
        hoverable && 'glass-panel-hover',
        glow && 'shadow-emerald border-emerald-400/30',
        className
      )}
      {...rest}
    >
      {children}
    </div>
  );
};
