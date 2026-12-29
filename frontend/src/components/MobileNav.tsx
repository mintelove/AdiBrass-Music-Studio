import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Grid2X2, LogOut, UserCircle2, X } from 'lucide-react';
import { NAV_ITEMS } from '../utils/navigation';
import { useAuth } from '../hooks/useAuth';
import { usePreferences } from '../contexts/PreferencesContext';
import { BrandLogo } from './BrandLogo';
import { cn } from '../utils/cn';

const PRIMARY_MOBILE_ITEMS = NAV_ITEMS.filter((item) => item.showInMobileBar);

function isNavItemActive(itemPath: string, pathname: string, search: string): boolean {
  if (itemPath === '/') return pathname === '/';
  if (itemPath.includes('?')) {
    const [base, qs] = itemPath.split('?');
    return pathname === base && search.includes(qs);
  }
  return pathname === itemPath && !search.includes('register=1');
}

interface MobileNavProps {
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
}

/**
 * Bulletproof Mobile Navigation Drawer:
 * - Uses instant conditional mount/unmount (ZERO Framer Motion exit-animation locking!)
 *   so setting `open = false` ALWAYS removes both backdrop and drawer from the DOM in the exact same frame.
 * - Strictly independent of desktop sidebar hover/pin states.
 * - Respects Admin's `navigationLayout`:
 *   - 'left-sidebar': left-anchored slide-in drawer only, NEVER bottom bar on mobile.
 *   - 'bottom-nav': bottom bar + bottom sheet on all viewports.
 *   - 'auto': bottom bar on mobile (< lg), left sidebar on desktop (lg+).
 */
export const MobileNav: React.FC<MobileNavProps> = ({ open, onOpen, onClose }) => {
  const { admin, logout } = useAuth();
  const { t, navigationLayout } = usePreferences();
  const navigate = useNavigate();
  const location = useLocation();

  // Lock body scroll & listen for Escape + browser Back while drawer is open
  useEffect(() => {
    if (!open) {
      document.body.style.overflow = '';
      return;
    }
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const onPopState = () => {
      onClose();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('popstate', onPopState);
    return () => {
      document.body.style.overflow = prevOverflow || '';
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('popstate', onPopState);
    };
  }, [open, onClose]);

  const handleClose = (e?: React.MouseEvent | React.TouchEvent) => {
    if (e) {
      e.stopPropagation();
    }
    document.body.style.overflow = '';
    onClose();
  };

  const handleNavItemClick = (path: string) => {
    document.body.style.overflow = '';
    onClose();
    if (path !== `${location.pathname}${location.search}`) {
      navigate(path);
    }
  };

  const handleLogout = async () => {
    document.body.style.overflow = '';
    onClose();
    await logout();
    navigate('/login', { replace: true });
  };

  const showBottomBar = navigationLayout !== 'left-sidebar';
  const useLeftDrawer = navigationLayout === 'left-sidebar';

  const overlay = open ? (
    <div
      data-testid="mobile-nav-portal-root"
      className={cn(
        'fixed inset-0 z-[9990]',
        navigationLayout !== 'bottom-nav' && 'lg:hidden'
      )}
    >
      {/* Backdrop — clicking/tapping anywhere outside drawer immediately unmounts everything */}
      <div
        data-testid="mobile-nav-backdrop"
        role="presentation"
        onClick={handleClose}
        className="fixed inset-0 bg-black/68 backdrop-blur-sm cursor-pointer"
      />

      {useLeftDrawer ? (
        <aside
          data-testid="mobile-nav-drawer"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
          onClick={(e) => e.stopPropagation()}
          className="fixed inset-y-0 left-0 z-[9995] w-[280px] max-w-[85vw] glass-panel border-r border-rose-500/35 shadow-glass flex flex-col safe-top safe-bottom mobile-drawer-in-left"
        >
          <div className="relative z-20 flex items-center justify-between px-4 py-3.5 border-b border-white/10 shrink-0">
            <BrandLogo size="sm" variant="mark" showText={true} signal />
            <button
              type="button"
              onClick={handleClose}
              data-testid="mobile-nav-close"
              aria-label="Close menu"
              className="relative z-30 h-11 w-11 rounded-xl flex items-center justify-center bg-white/10 border border-white/25 text-white hover:bg-rose-500/25 hover:border-rose-400/60 active:scale-95 cursor-pointer touch-manipulation"
            >
              <X className="h-5 w-5 pointer-events-none" />
            </button>
          </div>

          <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1.5" aria-label="Mobile left sidebar">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isRegisterCta = item.id === 'register-artist';
              const active = isNavItemActive(item.path, location.pathname, location.search);

              return (
                <button
                  key={item.id}
                  type="button"
                  data-active={active ? 'true' : 'false'}
                  data-testid={`mobile-nav-item-${item.id}`}
                  onClick={() => handleNavItemClick(item.path)}
                  className={cn(
                    'nav-item-base w-full flex items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-medium min-h-[48px] text-left cursor-pointer touch-manipulation',
                    `nav-accent-${item.id}`,
                    isRegisterCta
                      ? 'font-semibold my-1.5'
                      : active
                      ? 'font-semibold'
                      : 'studio-surface-subtle text-zinc-200'
                  )}
                >
                  <span className="nav-item-accent-bar" aria-hidden="true" />
                  <Icon className="nav-item-icon h-4 w-4 shrink-0 pointer-events-none" />
                  <span className="truncate flex-1 pointer-events-none">
                    {isRegisterCta ? `+ ${t(`nav.${item.id}`, item.label)}` : t(`nav.${item.id}`, item.label)}
                  </span>
                </button>
              );
            })}
          </nav>

          <div className="p-3 border-t border-white/10 space-y-2 shrink-0">
            <button
              type="button"
              onClick={() => handleNavItemClick('/profile')}
              className="w-full flex items-center gap-3 rounded-xl px-3 py-2.5 studio-surface-subtle border min-h-[48px] text-left cursor-pointer touch-manipulation"
            >
              <UserCircle2 className="h-5 w-5 text-emerald-neon shrink-0 pointer-events-none" />
              <div className="min-w-0 pointer-events-none">
                <div className="text-sm font-semibold text-white truncate">{admin?.name || 'Admin'}</div>
                <div className="text-[11px] text-zinc-400 truncate">{t('nav.admin-profile')}</div>
              </div>
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="w-full h-11 rounded-xl flex items-center justify-center gap-2 bg-rose-500/10 border border-rose-500/25 text-rose-300 text-sm font-medium cursor-pointer touch-manipulation"
            >
              <LogOut className="h-4 w-4 pointer-events-none" />
              <span>{t('common.signOut')}</span>
            </button>
          </div>
        </aside>
      ) : (
        <aside
          data-testid="mobile-nav-drawer"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
          onClick={(e) => e.stopPropagation()}
          className="fixed inset-x-0 bottom-0 z-[9995] max-h-[85dvh] rounded-t-3xl glass-panel border-t border-rose-500/35 shadow-glass flex flex-col safe-bottom safe-x mobile-drawer-in-bottom"
        >
          <div className="relative z-20 flex items-center justify-between px-5 py-3.5 border-b border-white/10 shrink-0">
            <BrandLogo size="sm" variant="mark" showText={true} signal />
            <button
              type="button"
              onClick={handleClose}
              data-testid="mobile-nav-close"
              aria-label="Close menu"
              className="relative z-30 h-11 w-11 rounded-xl flex items-center justify-center bg-white/10 border border-emerald-500/30 text-white hover:bg-rose-500/25 hover:border-rose-400/60 active:scale-95 cursor-pointer touch-manipulation"
            >
              <X className="h-5 w-5 pointer-events-none" />
            </button>
          </div>

          <div className="overflow-y-auto px-4 py-4 space-y-4">
            <div className="grid grid-cols-2 gap-2.5 max-w-2xl mx-auto">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = isNavItemActive(item.path, location.pathname, location.search);
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-active={active ? 'true' : 'false'}
                    data-testid={`mobile-nav-item-${item.id}`}
                    onClick={() => handleNavItemClick(item.path)}
                    className={cn(
                      'nav-item-base flex items-center gap-3 rounded-2xl px-3.5 py-3.5 text-sm font-medium min-h-[52px] text-left cursor-pointer touch-manipulation',
                      `nav-accent-${item.id}`,
                      active ? 'font-semibold' : 'studio-surface-subtle text-zinc-200'
                    )}
                  >
                    <span className="nav-item-accent-bar" aria-hidden="true" />
                    <Icon className="nav-item-icon h-4 w-4 shrink-0 pointer-events-none" />
                    <span className="truncate pointer-events-none">{t(`nav.${item.id}`, item.label)}</span>
                  </button>
                );
              })}
            </div>

            <div className="pt-2 border-t border-emerald-500/15 flex items-center gap-2.5 max-w-2xl mx-auto">
              <button
                type="button"
                onClick={() => handleNavItemClick('/profile')}
                className="flex-1 flex items-center gap-3 rounded-2xl px-4 py-3 bg-white/[0.04] border border-emerald-500/20 min-h-[52px] text-left cursor-pointer touch-manipulation"
              >
                <UserCircle2 className="h-5 w-5 text-emerald-neon shrink-0 pointer-events-none" />
                <div className="min-w-0 pointer-events-none">
                  <div className="text-sm font-semibold text-white truncate">
                    {admin?.name || 'Admin'}
                  </div>
                  <div className="text-[11px] text-zinc-400 truncate">
                    {t('nav.admin-profile')}
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={handleLogout}
                className="h-[52px] px-4 rounded-2xl flex items-center gap-2 bg-rose-500/10 border border-rose-500/25 text-rose-300 text-sm font-medium cursor-pointer touch-manipulation"
              >
                <LogOut className="h-4 w-4 pointer-events-none" />
                <span>{t('common.signOut')}</span>
              </button>
            </div>
          </div>
        </aside>
      )}
    </div>
  ) : null;

  return (
    <>
      {showBottomBar && (
        <nav
          data-testid="bottom-nav-bar"
          className={cn(
            'fixed bottom-0 left-0 right-0 z-40 border-t border-white/10 bg-[#0b0a0e]/92 backdrop-blur-2xl safe-bottom safe-x',
            navigationLayout === 'bottom-nav' ? 'block' : 'mobile-bottom-bar-auto'
          )}
          aria-label="Mobile navigation"
        >
          <div className="grid grid-cols-5 h-16 px-1 max-w-2xl mx-auto">
            {PRIMARY_MOBILE_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.id}
                  to={item.path}
                  end={item.path === '/'}
                  onClick={() => handleClose()}
                  className={({ isActive }) =>
                    cn(
                      'flex flex-col items-center justify-center gap-1 rounded-xl mx-0.5 my-1 text-[10px] font-medium transition-colors',
                      isActive
                        ? 'text-emerald-neon bg-emerald-500/12'
                        : 'text-zinc-400 active:text-emerald-300'
                    )
                  }
                >
                  <Icon className="h-5 w-5" />
                  <span className="truncate max-w-full">{t(`nav.${item.id}`, item.shortLabel)}</span>
                </NavLink>
              );
            })}

            <button
              type="button"
              onClick={onOpen}
              className="flex flex-col items-center justify-center gap-1 rounded-xl mx-0.5 my-1 text-[10px] font-medium text-zinc-400 active:text-emerald-300 cursor-pointer touch-manipulation"
              aria-label="Open all modules menu"
            >
              <Grid2X2 className="h-5 w-5" />
              <span>{t('common.more')}</span>
            </button>
          </div>
        </nav>
      )}

      {typeof document !== 'undefined' && overlay && createPortal(overlay, document.body)}
    </>
  );
};
