import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Bell,
  Check,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import { GlassCard } from '../components/GlassCard';
import { notificationService } from '../services/notificationService';
import { usePreferences } from '../contexts/PreferencesContext';
import { ApiError } from '../services/api';
import {
  NOTIFICATION_TYPES,
  type NotificationType,
  type StudioNotification,
} from '../types/notification';
import type { PaginationMeta } from '../types/artist';
import { cn } from '../utils/cn';

function getTargetRoute(item: StudioNotification): string | null {
  if (item.relatedAppointmentId) return `/appointments/${item.relatedAppointmentId}`;
  if (item.relatedProjectId) return `/projects/${item.relatedProjectId}`;
  if (item.relatedArtistId) return `/artists/${item.relatedArtistId}`;
  return null;
}

const SEVERITY_STYLE: Record<string, string> = {
  info: 'border-sky-400/35 bg-sky-500/10 text-sky-300',
  success: 'border-emerald-400/35 bg-emerald-500/12 text-emerald-neon',
  warning: 'border-amber-400/40 bg-amber-500/12 text-amber-300',
  urgent: 'border-rose-500/45 bg-rose-500/15 text-rose-300',
};

export const NotificationsPage: React.FC = () => {
  const { t, formatDateTime } = usePreferences();
  const navigate = useNavigate();

  const [items, setItems] = useState<StudioNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 1,
  });

  const [readFilter, setReadFilter] = useState<'' | 'false' | 'true'>('');
  const [typeFilter, setTypeFilter] = useState<NotificationType | ''>('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const fetchNotifications = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await notificationService.list({
        page,
        limit: 20,
        read: readFilter,
        type: typeFilter,
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
      });
      setItems(data.items);
      setUnreadCount(data.unreadCount);
      setPagination(data.pagination);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('notifications.loadError'));
    } finally {
      setLoading(false);
    }
  }, [page, readFilter, typeFilter, fromDate, toDate, t]);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  const handleMarkRead = async (item: StudioNotification) => {
    try {
      const res = await notificationService.markAsRead(item.notificationId);
      setUnreadCount(res.unreadCount);
      setItems((prev) =>
        prev.map((n) => (n.id === item.id ? { ...n, read: true, readAt: new Date().toISOString() } : n))
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to update notification.');
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await notificationService.markAllAsRead();
      setUnreadCount(0);
      setItems((prev) => prev.map((n) => ({ ...n, read: true })));
      setFeedback(t('notifications.markedAll'));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to mark all as read.');
    }
  };

  const handleRunScheduler = async () => {
    setProcessing(true);
    setFeedback(null);
    setError(null);
    try {
      const stats = await notificationService.processRemindersNow();
      setFeedback(
        `${t('notifications.processedSummary')}: ${stats.sent} sent, ${stats.cancelled} cancelled, ${stats.failed} failed.`
      );
      await fetchNotifications();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to process reminder queue.');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-white">
            {t('nav.notifications')}
          </h2>
          <p className="mt-1 text-sm text-zinc-400">
            {t('notifications.subtitle')}
            {unreadCount > 0 && (
              <span className="ml-2 text-emerald-neon font-medium">
                • {unreadCount} {t('notifications.unread')}
              </span>
            )}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={processing}
            onClick={handleRunScheduler}
            className="studio-btn-ghost text-xs"
          >
            <RefreshCw className={cn('h-3.5 w-3.5', processing && 'animate-spin')} />
            <span>{t('notifications.checkReminders')}</span>
          </button>
          {unreadCount > 0 && (
            <button type="button" onClick={handleMarkAllRead} className="studio-btn-primary text-xs">
              <CheckCheck className="h-4 w-4" />
              <span>{t('notifications.markAllRead')}</span>
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { value: '', label: t('notifications.all') },
            { value: 'false', label: `${t('notifications.unread')} (${unreadCount})` },
            { value: 'true', label: t('notifications.read') },
          ] as Array<{ value: '' | 'false' | 'true'; label: string }>
        ).map((tab) => (
          <button
            key={tab.value || 'all'}
            type="button"
            onClick={() => {
              setReadFilter(tab.value);
              setPage(1);
            }}
            className={cn(
              'rounded-xl px-4 py-2 text-xs font-semibold border min-h-[40px] transition-all',
              readFilter === tab.value
                ? 'bg-emerald-500/15 text-emerald-neon border-emerald-400/40'
                : 'bg-white/[0.03] text-zinc-400 border-emerald-500/15 hover:text-white'
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Filters */}
      <GlassCard className="p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <select
          value={typeFilter}
          onChange={(e) => {
            setTypeFilter(e.target.value as NotificationType | '');
            setPage(1);
          }}
          className="studio-input text-xs"
        >
          <option value="">{t('notifications.allTypes')}</option>
          {NOTIFICATION_TYPES.map((nt) => (
            <option key={nt} value={nt}>
              {t(`notifType.${nt}`, nt)}
            </option>
          ))}
        </select>

        <input
          type="date"
          value={fromDate}
          onChange={(e) => {
            setFromDate(e.target.value);
            setPage(1);
          }}
          className="studio-input text-xs"
          aria-label="From date"
        />

        <input
          type="date"
          value={toDate}
          onChange={(e) => {
            setToDate(e.target.value);
            setPage(1);
          }}
          className="studio-input text-xs"
          aria-label="To date"
        />
      </GlassCard>

      {feedback && (
        <div className="rounded-xl border border-emerald-400/35 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">
          {feedback}
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-sm text-rose-200 flex items-start gap-2">
          <AlertCircle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <GlassCard className="overflow-hidden">
        {loading ? (
          <div className="p-12 flex flex-col items-center gap-3 text-zinc-400">
            <Loader2 className="h-7 w-7 animate-spin text-emerald-neon" />
            <span className="text-sm">{t('common.loading')}</span>
          </div>
        ) : items.length === 0 ? (
          <div className="p-12 text-center space-y-2 text-zinc-400">
            <Bell className="mx-auto h-10 w-10 text-emerald-500/40" />
            <p className="text-sm">{t('notifications.empty')}</p>
          </div>
        ) : (
          <>
            <div className="divide-y divide-emerald-500/10">
              {items.map((item) => {
                const target = getTargetRoute(item);
                return (
                  <div
                    key={item.id}
                    className={cn(
                      'p-4 sm:p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4 transition-colors',
                      !item.read && 'bg-emerald-500/[0.05]'
                    )}
                  >
                    <div
                      className={cn('space-y-1.5 min-w-0 flex-1', target && 'cursor-pointer')}
                      onClick={() => {
                        if (!item.read) void handleMarkRead(item);
                        if (target) navigate(target);
                      }}
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={cn(
                            'rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider',
                            SEVERITY_STYLE[item.severity] || SEVERITY_STYLE.info
                          )}
                        >
                          {t(`notifType.${item.type}`, item.type)}
                        </span>
                        <span className="font-mono text-[10px] text-zinc-500">
                          {item.notificationId}
                        </span>
                        <span className="text-[10px] rounded-full bg-white/[0.04] border border-emerald-500/15 px-2 py-0.5 text-zinc-400">
                          Push: {item.channelStatus?.push || 'Skipped'}
                        </span>
                      </div>

                      <h4 className={cn('font-semibold text-sm', item.read ? 'text-zinc-200' : 'text-white')}>
                        {item.title}
                      </h4>
                      <p className="text-xs text-zinc-400 leading-relaxed">{item.message}</p>
                      <div className="text-[11px] text-zinc-500">
                        {formatDateTime(item.createdAt)}
                        {item.relatedAppointmentId && (
                          <span className="ml-3 font-mono text-emerald-400/90">
                            {item.relatedAppointmentId}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {!item.read && (
                        <button
                          type="button"
                          onClick={() => handleMarkRead(item)}
                          className="studio-btn-ghost px-3 py-1.5 min-h-[36px] text-xs"
                        >
                          <Check className="h-3.5 w-3.5 text-emerald-neon" />
                          <span>{t('notifications.markRead')}</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex items-center justify-between px-4 py-3 border-t border-emerald-500/15 bg-black/20 text-xs text-zinc-400">
              <span>
                {items.length} / {pagination.total}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="studio-btn-ghost px-3 py-1.5 min-h-[36px] text-xs"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  disabled={page >= pagination.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="studio-btn-ghost px-3 py-1.5 min-h-[36px] text-xs"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </>
        )}
      </GlassCard>
    </div>
  );
};
