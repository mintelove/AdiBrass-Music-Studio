import React from 'react';
import { useLocation } from 'react-router-dom';
import { Menu, UserCircle2 } from 'lucide-react';
import { PopupLink } from './PopupLink';
import { useAuth } from '../hooks/useAuth';
import { usePreferences } from '../contexts/PreferencesContext';
import { NAV_ITEMS } from '../utils/navigation';
import { getAddisAbabaTodayStr } from '../utils/ethiopianCalendar';
import { BrandLogo } from './BrandLogo';
import { GlobalSearchBar } from './GlobalSearchBar';
import { LanguageSwitcher } from './LanguageSwitcher';
import { NotificationBell } from './NotificationBell';

interface TopBarProps {
  onOpenMobileMenu?: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({ onOpenMobileMenu }) => {
  const { admin } = useAuth();
  const { t, formatDate, navigationLayout } = usePreferences();
  const location = useLocation();
  const todayStr = getAddisAbabaTodayStr();

  const currentNav = NAV_ITEMS.find((item) => item.path === location.pathname);
  const pageTitle = location.pathname.startsWith('/artists/')
    ? location.pathname === '/artists/new'
      ? t('nav.register-artist')
      : location.pathname.endsWith('/edit')
      ? t('common.edit')
      : t('nav.artists')
    : location.pathname.startsWith('/projects/')
    ? location.pathname === '/projects/new'
      ? t('nav.create-project')
      : location.pathname.endsWith('/edit')
      ? t('common.edit')
      : t('nav.music-projects')
    : location.pathname.startsWith('/appointments/')
    ? t('nav.appointments')
    : location.pathname === '/workflow/unscheduled'
    ? t('nav.unscheduled')
    : location.pathname === '/profile'
    ? t('nav.admin-profile')
    : currentNav
    ? t(`nav.${currentNav.id}`, currentNav.label)
    : t('nav.dashboard');

  return (
    <header className="sticky top-0 z-30 border-b border-white/10 bg-[#0b0a0e]/85 backdrop-blur-2xl safe-top safe-x">
      <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] lg:grid-cols-[1fr_minmax(280px,520px)_1fr] items-center gap-1.5 sm:gap-3 px-2 sm:px-6 lg:px-8 h-14 sm:h-16">
        {/* Left: Mobile Menu Button + Logo / Desktop Title */}
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 justify-self-start shrink-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            data-testid="mobile-menu-trigger"
            aria-label={t('common.more')}
            className={
              navigationLayout === 'bottom-nav'
                ? 'h-8 w-8 sm:h-9 sm:w-9 rounded-xl border border-white/10 bg-white/[0.04] text-zinc-200 hover:border-rose-500/40 flex items-center justify-center shrink-0'
                : 'topbar-mobile-only h-8 w-8 sm:h-9 sm:w-9 rounded-xl border border-white/10 bg-white/[0.04] text-zinc-200 hover:border-rose-500/40 items-center justify-center shrink-0'
            }
          >
            <Menu className="h-4 w-4 sm:h-5 sm:w-5" />
          </button>
          <div className="topbar-mobile-only items-center shrink-0">
            <BrandLogo size="sm" variant="mark" showText={false} signal imgClassName="h-7 w-7 sm:h-9 sm:w-9" />
          </div>
          <div className="min-w-0 hidden lg:block">
            <h1 className="font-display font-semibold text-base lg:text-lg text-white truncate">
              {pageTitle}
            </h1>
            <p className="text-[11px] text-zinc-400 truncate hidden xl:block">
              Adi Music Studio • {formatDate(todayStr)}
            </p>
          </div>
        </div>

        {/* Center: Glowing Red Global Search Bar */}
        <div className="w-full flex justify-center min-w-0">
          <GlobalSearchBar />
        </div>

        {/* Right: Language, Notifications, Profile */}
        <div className="flex items-center gap-1 sm:gap-2 shrink-0 justify-self-end">
          <LanguageSwitcher />
          <NotificationBell />

          <PopupLink
            to="/profile"
            className="hidden sm:flex items-center gap-2 rounded-xl px-2.5 py-1.5 bg-white/[0.04] border border-white/10 hover:border-rose-500/35 hover:bg-rose-500/10 transition-all min-h-[38px]"
            aria-label={t('nav.admin-profile')}
            title={t('nav.admin-profile')}
          >
            <UserCircle2 className="h-5 w-5 text-rose-400 shrink-0" />
            <span className="text-xs font-medium text-zinc-100 max-w-[90px] truncate hidden xl:inline">
              {admin?.name || 'Admin'}
            </span>
          </PopupLink>
        </div>
      </div>
    </header>
  );
};
