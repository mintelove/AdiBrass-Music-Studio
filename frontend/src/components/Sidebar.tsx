import React, { useCallback, useEffect, useRef, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  ChevronLeft,
  ChevronRight,
  LogOut,
  Pin,
  PinOff,
  ShieldCheck,
  UserCircle2,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { NAV_ITEMS } from '../utils/navigation';
import { useAuth } from '../hooks/useAuth';
import { usePreferences } from '../contexts/PreferencesContext';
import { cn } from '../utils/cn';

const SIDEBAR_PINNED_KEY = 'adi_sidebar_pinned_v1';
const COLLAPSED_WIDTH = 76;
const EXPANDED_WIDTH = 264;

function isNavItemActive(itemPath: string, pathname: string, search: string): boolean {
  if (itemPath === '/') return pathname === '/';
  if (itemPath.includes('?')) {
    const [base, qs] = itemPath.split('?');
    return pathname === base && search.includes(qs);
  }
  return pathname === itemPath && !search.includes('register=1');
}

function canUseHoverPointer(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return true;
  // Support both standard desktop mice AND Windows touchscreen laptops running Chrome/Edge
  return (
    window.matchMedia('(hover: hover) and (pointer: fine)').matches ||
    window.matchMedia('(any-hover: hover) and (any-pointer: fine)').matches
  );
}

export const Sidebar: React.FC = () => {
  const { admin, logout } = useAuth();
  const { t, navigationLayout } = usePreferences();
  const navigate = useNavigate();
  const location = useLocation();

  // Strictly separated desktop sidebar states:
  // - sidebarPinned: persisted user choice (stays expanded when true; auto-hide when false)
  // - sidebarHovered: transient mouse hover expansion (ONLY active when unpinned on hover-capable desktop)
  const [sidebarPinned, setSidebarPinned] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem(SIDEBAR_PINNED_KEY);
      if (saved === 'true') return true;
      if (saved === 'false') return false;
      // Default to auto-hide mode (unpinned) so mouse hover smoothly expands/collapses
      return false;
    } catch {
      return false;
    }
  });

  const [sidebarHovered, setSidebarHovered] = useState(false);
  const closeHoverTimerRef = useRef<number | null>(null);

  const isExpanded = sidebarPinned || sidebarHovered;

  const cancelHoverClose = useCallback(() => {
    if (closeHoverTimerRef.current !== null) {
      window.clearTimeout(closeHoverTimerRef.current);
      closeHoverTimerRef.current = null;
    }
  }, []);

  const handleZoneEnter = useCallback(() => {
    if (sidebarPinned || !canUseHoverPointer()) return;
    cancelHoverClose();
    setSidebarHovered(true);
  }, [sidebarPinned, cancelHoverClose]);

  const handleZoneLeave = useCallback(() => {
    if (sidebarPinned) return;
    cancelHoverClose();
    // Gentle grace period prevents flicker when moving across sidebar edges or sub-elements
    closeHoverTimerRef.current = window.setTimeout(() => {
      setSidebarHovered(false);
    }, 180);
  }, [sidebarPinned, cancelHoverClose]);

  useEffect(() => () => cancelHoverClose(), [cancelHoverClose]);

  // Reset transient hover state whenever navigationLayout switches to bottom-nav
  useEffect(() => {
    if (navigationLayout === 'bottom-nav') {
      cancelHoverClose();
      setSidebarHovered(false);
    }
  }, [navigationLayout, cancelHoverClose]);

  const persistPinned = (next: boolean) => {
    setSidebarPinned(next);
    try {
      window.localStorage.setItem(SIDEBAR_PINNED_KEY, String(next));
    } catch {
      // Ignore storage quota errors
    }
  };

  const togglePin = () => {
    cancelHoverClose();
    if (sidebarPinned) {
      persistPinned(false);
      // Keep briefly visible only while pointer stays inside; collapses once pointer exits
      setSidebarHovered(false);
    } else {
      persistPinned(true);
      setSidebarHovered(false);
    }
  };

  const toggleManualExpand = () => {
    cancelHoverClose();
    if (isExpanded && sidebarPinned) {
      persistPinned(false);
      setSidebarHovered(false);
    } else if (isExpanded && !sidebarPinned) {
      // Currently auto-expanded by hover: clicking collapse tucks it away cleanly
      setSidebarHovered(false);
    } else {
      // Collapsed: clicking expand pins it open so it stays expanded until unpinned
      persistPinned(true);
      setSidebarHovered(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  // Hide desktop left sidebar when Admin explicitly selects Bottom Navigation
  if (navigationLayout === 'bottom-nav') {
    return null;
  }

  return (
    <>
      {/* Stable fixed left-edge trigger zone (desktop hover-capable pointers only).
          Prevents flicker while the sidebar animates between collapsed and expanded widths. */}
      {!sidebarPinned && (
        <div
          data-testid="sidebar-edge-trigger"
          aria-hidden="true"
          onPointerEnter={handleZoneEnter}
          onPointerLeave={handleZoneLeave}
          onMouseEnter={handleZoneEnter}
          onMouseLeave={handleZoneLeave}
          className="desktop-sidebar-edge-trigger fixed top-0 left-0 bottom-0 w-[18px] z-[46] bg-transparent"
        />
      )}

      <aside
        data-testid="desktop-sidebar"
        data-expanded={isExpanded ? 'true' : 'false'}
        data-pinned={sidebarPinned ? 'true' : 'false'}
        data-hovered={sidebarHovered ? 'true' : 'false'}
        data-collapsed={isExpanded ? 'false' : 'true'}
        onPointerEnter={handleZoneEnter}
        onPointerLeave={handleZoneLeave}
        onMouseEnter={handleZoneEnter}
        onMouseLeave={handleZoneLeave}
        style={{
          width: isExpanded ? `${EXPANDED_WIDTH}px` : `${COLLAPSED_WIDTH}px`,
          minWidth: isExpanded ? `${EXPANDED_WIDTH}px` : `${COLLAPSED_WIDTH}px`,
        }}
        className="sidebar-surface desktop-sidebar-rail shrink-0 border-r transition-[width,min-width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
      >
        {/* Header: Official Brand Logo + Pin / Collapse Controls */}
        <div
          className={cn(
            'relative border-b border-white/10 shrink-0 transition-[padding] duration-300',
            isExpanded
              ? 'px-3.5 py-3.5 flex items-center justify-between gap-2'
              : 'px-2 py-3.5 flex flex-col items-center gap-2.5'
          )}
        >
          <NavLink
            to="/"
            className="flex items-center justify-center min-w-0 shrink"
            title="Adi Music Studio"
          >
            <BrandLogo
              variant={isExpanded ? 'full' : 'mark'}
              showText={false}
              size={isExpanded ? 'md' : 'sm'}
              signal
            />
          </NavLink>

          <div
            className={cn(
              'flex items-center gap-1 shrink-0',
              !isExpanded && 'flex-col'
            )}
          >
            <button
              type="button"
              onClick={togglePin}
              data-testid="sidebar-pin-toggle"
              aria-pressed={sidebarPinned}
              aria-label={sidebarPinned ? 'Unpin sidebar (enable auto-hide)' : 'Pin sidebar open'}
              title={sidebarPinned ? 'Unpin sidebar (auto-hide on mouse leave)' : 'Pin sidebar open'}
              className={cn(
                'sidebar-toggle-btn h-7 w-7 rounded-lg flex items-center justify-center transition-all duration-200 hover:scale-105 active:scale-95 cursor-pointer',
                sidebarPinned && '!border-rose-500/65 !text-rose-400'
              )}
            >
              {sidebarPinned ? <PinOff className="h-3.5 w-3.5" /> : <Pin className="h-3.5 w-3.5" />}
            </button>

            <button
              type="button"
              onClick={toggleManualExpand}
              data-testid="sidebar-collapse-toggle"
              aria-expanded={isExpanded}
              aria-label={isExpanded ? t('sidebar.collapse') : t('sidebar.expand')}
              title={isExpanded ? t('sidebar.collapse') : t('sidebar.expand')}
              className="sidebar-toggle-btn h-7 w-7 rounded-lg flex items-center justify-center transition-all duration-200 hover:scale-105 active:scale-95 cursor-pointer"
            >
              {isExpanded ? <ChevronLeft className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>

        {/* Navigation Items with Per-Item Musical Hover Accents */}
        <nav className="flex-1 overflow-y-auto px-2.5 py-4 space-y-1.5" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const label = t(`nav.${item.id}`, item.label);
            const isRegisterCta = item.id === 'register-artist';
            const active = isNavItemActive(item.path, location.pathname, location.search);

            return (
              <NavLink
                key={item.id}
                to={item.path}
                end={item.path === '/'}
                data-active={active ? 'true' : 'false'}
                title={!isExpanded ? (isRegisterCta ? `+ ${label}` : label) : undefined}
                className={cn(
                  'nav-item-base group flex items-center rounded-xl py-2.5 text-sm overflow-hidden',
                  `nav-accent-${item.id}`,
                  isExpanded ? 'gap-3 px-3.5' : 'justify-center px-0',
                  isRegisterCta
                    ? 'font-semibold my-2'
                    : active
                    ? 'font-semibold'
                    : 'font-medium text-zinc-400 hover:text-white'
                )}
              >
                <span className="nav-item-accent-bar" aria-hidden="true" />
                <Icon
                  className={cn(
                    'nav-item-icon h-[18px] w-[18px] shrink-0 transition-all duration-200',
                    !isRegisterCta && !active && 'text-zinc-400'
                  )}
                />
                {isExpanded && (
                  <span className="truncate whitespace-nowrap flex-1">
                    {isRegisterCta ? `+ ${label}` : label}
                  </span>
                )}
                {isExpanded && active && (
                  <span className="inline-flex items-end gap-[2px] h-3 shrink-0" aria-hidden="true">
                    {[0, 1, 2].map((b) => (
                      <span
                        key={b}
                        className="eq-bar w-[2px] h-3 rounded-full bg-current opacity-85"
                        style={{ animationDelay: `${b * 0.16}s` }}
                      />
                    ))}
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* Bottom Admin Profile + Logout */}
        <div className="p-2.5 border-t border-white/10 space-y-1.5 shrink-0">
          <NavLink
            to="/profile"
            title={!isExpanded ? admin?.name || 'Admin' : undefined}
            className={({ isActive }) =>
              cn(
                'flex items-center rounded-xl p-2 border transition-all duration-200',
                isExpanded ? 'gap-2.5' : 'justify-center px-0',
                isActive
                  ? 'bg-rose-500/15 border-rose-500/40'
                  : 'bg-white/[0.03] border-white/10 hover:bg-rose-500/10 hover:border-rose-500/35'
              )
            }
          >
            <div className="h-8 w-8 rounded-lg bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-400 shrink-0">
              <UserCircle2 className="h-4 w-4" />
            </div>
            {isExpanded && (
              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold text-white truncate">
                  {admin?.name || 'Admin'}
                </div>
                <div className="flex items-center gap-1 text-[10px] text-rose-300 truncate">
                  <ShieldCheck className="h-3 w-3 shrink-0" />
                  <span>@{admin?.username || 'admin'}</span>
                </div>
              </div>
            )}
          </NavLink>

          <button
            type="button"
            onClick={handleLogout}
            title={!isExpanded ? t('common.signOut') : undefined}
            className="w-full flex items-center justify-center gap-2 rounded-xl px-2.5 py-2 text-xs font-medium text-zinc-400 hover:text-rose-300 hover:bg-rose-500/12 border border-transparent hover:border-rose-500/25 transition-colors"
          >
            <LogOut className="h-3.5 w-3.5 shrink-0" />
            {isExpanded && <span>{t('common.signOut')}</span>}
          </button>
        </div>
      </aside>
    </>
  );
};
