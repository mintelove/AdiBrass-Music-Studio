import React, { useCallback, useEffect, useRef, useState } from 'react';
import { PopupLink, usePopupNavigate } from './PopupLink';
import { AnimatePresence, motion } from 'framer-motion';
import { Bell, CheckCheck, Loader2 } from 'lucide-react';
import { notificationService } from '../services/notificationService';
import { usePreferences } from '../contexts/PreferencesContext';
import type { StudioNotification } from '../types/notification';
import { formatStudioDateTime } from '../utils/timezone';
import { cn } from '../utils/cn';

function resolveNotificationTarget(item: StudioNotification): string {
  if (item.relatedAppointmentId) return `/appointments/${item.relatedAppointmentId}`;
  if (item.relatedProjectId) return `/projects/${item.relatedProjectId}`;
  if (item.relatedArtistId) return `/artists/${item.relatedArtistId}`;
  return '/notifications';
}

export const NotificationBell: React.FC = () => {
  const { t } = usePreferences();
  const navigate = usePopupNavigate();
  const [open, setOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [items, setItems] = useState<StudioNotification[]>([]);
  const [loading, setLoading] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const fetchUnread = useCallback(async () => {
    try {
      const count = await notificationService.getUnreadCount();
      setUnreadCount(count);
    } catch {
      // Keep quiet when DB is offline
    }
  }, []);

  const fetchRecent = useCallback(async () => {
    setLoading(true);
    try {
      const data = await notificationService.list({ page: 1, limit: 8 });
      setItems(data.items);
      setUnreadCount(data.unreadCount);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUnread();
    const timer = window.setInterval(fetchUnread, 60000);
    return () => window.clearInterval(timer);
  }, [fetchUnread]);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const handleToggle = () => {
    const next = !open;
    setOpen(next);
    if (next) {
      void fetchRecent();
    }
  };

  const handleOpenNotification = async (item: StudioNotification) => {
    setOpen(false);
    if (!item.read) {
      try {
        const res = await notificationService.markAsRead(item.notificationId);
        setUnreadCount(res.unreadCount);
        setItems((prev) =>
          prev.map((n) => (n.id === item.id ? { ...n, read: true } : n))
        );
      } catch {
        // Navigate regardless
      }
    }
    navigate(resolveNotificationTarget(item));
  };

  const handleMarkAll = async () => {
    try {
      await notificationService.markAllAsRead();
      setUnreadCount(0);
      setItems((prev) => prev.map((n) => ({ ...n, read: true })));
    } catch {
      // Ignore error
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={handleToggle}
        className="relative h-8 w-8 sm:h-10 sm:w-10 rounded-xl flex items-center justify-center bg-white/[0.04] border border-white/12 hover:border-rose-500/40 hover:bg-rose-500/12 text-zinc-200 transition-all shrink-0"
        aria-label={t('nav.notifications')}
      >
        <Bell className="h-4 w-4 sm:h-[18px] sm:w-[18px]" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[16px] sm:min-w-[18px] h-4 sm:h-[18px] px-1 rounded-full bg-rose-600 text-white text-[9px] sm:text-[10px] font-bold flex items-center justify-center shadow-[0_0_12px_rgba(225,29,72,0.7)]">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.97 }}
            transition={{ duration: 0.16 }}
            className="fixed sm:absolute left-2 right-2 sm:left-auto sm:right-0 top-[calc(100%+6px)] sm:top-auto sm:mt-2 sm:w-96 z-50 rounded-2xl border border-emerald-400/30 bg-[#08120e] shadow-glass overflow-hidden"
          >
            <div className="px-4 py-3 border-b border-emerald-500/15 flex items-center justify-between gap-2">
              <div className="font-display font-semibold text-sm text-white">
                {t('nav.notifications')}
                {unreadCount > 0 && (
                  <span className="ml-2 text-xs text-emerald-neon">({unreadCount})</span>
                )}
              </div>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAll}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-400 hover:text-emerald-neon"
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                  <span>{t('notifications.markAllRead')}</span>
                </button>
              )}
            </div>

            <div className="max-h-80 overflow-y-auto divide-y divide-emerald-500/10">
              {loading ? (
                <div className="p-6 flex items-center justify-center gap-2 text-xs text-zinc-400">
                  <Loader2 className="h-4 w-4 animate-spin text-emerald-neon" />
                  <span>{t('common.loading')}</span>
                </div>
              ) : items.length === 0 ? (
                <div className="p-6 text-center text-xs text-zinc-400">
                  {t('notifications.empty')}
                </div>
              ) : (
                items.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleOpenNotification(item)}
                    className={cn(
                      'w-full text-left px-4 py-3 hover:bg-emerald-500/10 transition-colors space-y-1',
                      !item.read && 'bg-emerald-500/[0.06]'
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span
                        className={cn(
                          'text-xs font-semibold',
                          item.read ? 'text-zinc-200' : 'text-emerald-neon'
                        )}
                      >
                        {item.title}
                      </span>
                      {!item.read && (
                        <span className="h-2 w-2 rounded-full bg-emerald-neon shrink-0 mt-1" />
                      )}
                    </div>
                    <p className="text-[11px] text-zinc-400 line-clamp-2">{item.message}</p>
                    <div className="text-[10px] text-zinc-500">
                      {formatStudioDateTime(item.createdAt)}
                    </div>
                  </button>
                ))
              )}
            </div>

            <div className="px-4 py-2.5 border-t border-emerald-500/15 bg-black/30 text-center">
              <PopupLink
                to="/notifications"
                onClick={() => setOpen(false)}
                className="text-xs font-medium text-emerald-400 hover:text-emerald-neon"
              >
                {t('notifications.viewAll')}
              </PopupLink>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
