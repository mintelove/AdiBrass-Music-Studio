import React, { useCallback, useEffect, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Sidebar } from '../components/Sidebar';
import { TopBar } from '../components/TopBar';
import { MobileNav } from '../components/MobileNav';
import { AppointmentArrivalBanner } from '../components/AppointmentArrivalBanner';
import { PushPermissionPrompt } from '../components/PushPermissionPrompt';
import { MaMAppStudioLogo } from '../components/MaMAppStudioLogo';
import { syncExistingPushSubscription } from '../services/browserPushService';
import { usePreferences } from '../contexts/PreferencesContext';
import { cn } from '../utils/cn';

/**
 * Cleanly separated navigation state architecture:
 * - navigationLayout (PreferencesContext, persisted in localStorage + MongoDB): 'auto' | 'left-sidebar' | 'bottom-nav'
 * - mobileDrawerOpen (owned here, single source of truth): controls mobile/overlay drawer ONLY
 * - sidebarPinned (inside Sidebar, persisted): controls whether desktop sidebar stays pinned open
 * - sidebarHovered (inside Sidebar, transient): controls desktop auto-hide mouse expansion
 */
interface DashboardLayoutProps {
  children?: React.ReactNode;
}

export const DashboardLayout: React.FC<DashboardLayoutProps> = ({ children }) => {
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const { navigationLayout, t } = usePreferences();
  const location = useLocation();
  const navigate = useNavigate();

  // Keep existing browser push subscriptions synced & handle notification clicks inside SPA
  useEffect(() => {
    void syncExistingPushSubscription();
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;

    const onSwMessage = (event: MessageEvent) => {
      const data = event.data;
      if (data?.type === 'ADIBRASS_NOTIFICATION_CLICK' && typeof data.url === 'string') {
        navigate(data.url);
      } else if (data?.type === 'ADIBRASS_PUSH_SUBSCRIPTION_CHANGE') {
        void syncExistingPushSubscription();
      }
    };

    navigator.serviceWorker.addEventListener('message', onSwMessage);
    return () => {
      navigator.serviceWorker.removeEventListener('message', onSwMessage);
    };
  }, [navigate]);

  const closeMobileDrawer = useCallback(() => {
    setMobileDrawerOpen(false);
  }, []);

  const openMobileDrawer = useCallback(() => {
    setMobileDrawerOpen(true);
  }, []);

  // Guarantee mobile drawer ALWAYS closes on any route, query, or navigation key change
  useEffect(() => {
    setMobileDrawerOpen(false);
  }, [location.pathname, location.search, location.key]);

  // Never leave mobile drawer stuck open when resizing to desktop width (unless bottom-nav mode)
  useEffect(() => {
    const onResize = () => {
      if (window.innerWidth >= 1024 && navigationLayout !== 'bottom-nav') {
        setMobileDrawerOpen(false);
      }
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [navigationLayout]);

  // Always restore body scrolling when drawer closes or layout unmounts
  useEffect(() => {
    if (!mobileDrawerOpen) {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [mobileDrawerOpen]);

  const showBottomBarOnMobile = navigationLayout !== 'left-sidebar';

  return (
    <div className="min-h-dvh w-full flex bg-studio-black bg-studio-radial studio-grid-bg text-zinc-100 overflow-x-clip">
      <Sidebar />

      <div className="flex-1 flex flex-col min-w-0 transition-[margin,width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]">
        <TopBar onOpenMobileMenu={openMobileDrawer} />
        <AppointmentArrivalBanner />
        <main
          className={cn(
            'flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7 safe-x flex flex-col',
            navigationLayout === 'bottom-nav'
              ? 'pb-24'
              : showBottomBarOnMobile
              ? 'pb-24 lg:pb-10'
              : 'pb-10'
          )}
        >
          <div className="flex-1">{children ?? <Outlet />}</div>

          <footer className="mt-8 pt-4 border-t border-white/[0.07] flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-zinc-500">
            <span>Adi Music Studio CRM</span>
            <Link
              to="/about"
              data-testid="footer-about-link"
              className="inline-flex items-center gap-2 text-zinc-400 hover:text-[#22ff66] transition-colors"
            >
              <MaMAppStudioLogo size="xs" glow />
              <span>{t('about.developedBy', 'Developed by MaM App Studio')}</span>
              <span className="text-zinc-600">•</span>
              <span className="font-semibold text-[#22ff66]/90 underline-offset-4 hover:underline">
                {t('nav.about', 'About Us')}
              </span>
            </Link>
          </footer>
        </main>
      </div>

      <MobileNav
        open={mobileDrawerOpen}
        onOpen={openMobileDrawer}
        onClose={closeMobileDrawer}
      />

      <PushPermissionPrompt />
    </div>
  );
};
