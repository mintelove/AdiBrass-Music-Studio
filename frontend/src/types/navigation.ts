import type { LucideIcon } from 'lucide-react';

export type NavItemId =
  | 'dashboard'
  | 'register-artist'
  | 'recording-queue'
  | 'calendar'
  | 'artists'
  | 'music-projects'
  | 'payments'
  | 'expenses'
  | 'financial-reports'
  | 'notifications'
  | 'music-genres'
  | 'settings'
  | 'about';

export interface NavItemConfig {
  id: NavItemId;
  label: string;
  shortLabel: string;
  path: string;
  icon: LucideIcon;
  description: string;
  phaseLabel: string;
  showInMobileBar?: boolean;
  highlights: string[];
}
