import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Bell,
  BellOff,
  BellRing,
  CheckCircle2,
  Loader2,
  Send,
  ShieldAlert,
  Smartphone,
  Zap,
} from 'lucide-react';
import { usePreferences } from '../contexts/PreferencesContext';
import {
  disableBrowserPush,
  enableBrowserPush,
  getBrowserPushDiagnostics,
  triggerRealTestPush,
  type BrowserPushDiagnostics,
} from '../services/browserPushService';
import { notificationService } from '../services/notificationService';
import type { BrowserPushStatus, PushStatus } from '../types/notification';
import { cn } from '../utils/cn';

const STATUS_BADGE: Record<BrowserPushStatus, { cls: string; labelKey: string }> = {
  enabled: { cls: 'dash-badge-green border', labelKey: 'push.statusEnabled' },
  'permission-required': {
    cls: 'border border-amber-400/50 bg-amber-500/15 text-amber-300',
    labelKey: 'push.statusPermissionRequired',
  },
  blocked: { cls: 'dash-badge-red border', labelKey: 'push.statusBlocked' },
  unsupported: {
    cls: 'border border-zinc-500/45 bg-zinc-500/15 text-zinc-300',
    labelKey: 'push.statusUnsupported',
  },
  disabled: {
    cls: 'border border-orange-400/45 bg-orange-500/12 text-orange-300',
    labelKey: 'push.statusDisabled',
  },
};

export const BrowserNotificationsSettings: React.FC = () => {
  const { t, language, formatDateTime } = usePreferences();
  const [diag, setDiag] = useState<BrowserPushDiagnostics | null>(null);
  const [serverStatus, setServerStatus] = useState<PushStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [testing, setTesting] = useState<'Normal' | 'Urgent' | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refreshStatus = useCallback(async () => {
    const [d, s] = await Promise.all([
      getBrowserPushDiagnostics(),
      notificationService.getPushStatus().catch(() => null),
    ]);
    setDiag(d);
    setServerStatus(s);
  }, []);

  useEffect(() => {
    void refreshStatus();
    const onChanged = () => void refreshStatus();
    window.addEventListener('adibrass:push-status-changed', onChanged);
    return () => window.removeEventListener('adibrass:push-status-changed', onChanged);
  }, [refreshStatus]);

  const handleEnable = async () => {
    setBusy(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await enableBrowserPush();
      if (res.ok) {
        setFeedback(t('push.enabledSuccess'));
      } else if (res.permission === 'denied') {
        setError(t('push.blockedExplanation'));
      } else if (res.error === 'server_not_configured') {
        setError(t('push.serverNotConfigured'));
      } else {
        setError(t('push.enableFailed'));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t('push.enableFailed'));
    } finally {
      await refreshStatus();
      setBusy(false);
    }
  };

  const handleDisable = async () => {
    setBusy(true);
    setError(null);
    setFeedback(null);
    try {
      await disableBrowserPush();
      setFeedback(t('push.disabledSuccess'));
    } catch (err) {
      setError(err instanceof Error ? err.message : t('push.disableFailed'));
    } finally {
      await refreshStatus();
      setBusy(false);
    }
  };

  const handleTest = async (priority: 'Normal' | 'Urgent') => {
    setTesting(priority);
    setError(null);
    setFeedback(null);
    try {
      const result = await triggerRealTestPush(priority, language);
      if (result.delivered) {
        setFeedback(
          `${t('push.testSentSuccess')} (${result.totalSent})`
        );
      } else {
        const detail = result.webPush?.error || result.fcm?.error || t('push.testFailed');
        setError(`${t('push.testFailed')} — ${detail}`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t('push.testFailed'));
    } finally {
      await refreshStatus();
      setTesting(null);
    }
  };

  const badge = diag ? STATUS_BADGE[diag.status] : STATUS_BADGE['permission-required'];

  const guideKey =
    diag?.browser === 'safari'
      ? 'push.guideSafari'
      : diag?.browser === 'edge'
      ? 'push.guideEdge'
      : diag?.browser === 'firefox'
      ? 'push.guideFirefox'
      : 'push.guideChrome';

  const unsupportedKey =
    diag?.unsupportedReason === 'ios_install_required'
      ? 'push.iosInstallRequired'
      : diag?.unsupportedReason === 'insecure_context'
      ? 'push.insecureContext'
      : 'push.missingApi';

  const webPushActive = serverStatus?.webPush?.activeSubscriptions ?? 0;

  return (
    <div
      className="rounded-2xl border border-[#00FF66]/30 studio-surface-subtle p-4 sm:p-5 space-y-4"
      data-testid="browser-notifications-settings"
    >
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div
            className={cn(
              'h-10 w-10 rounded-xl border flex items-center justify-center shrink-0',
              diag?.status === 'enabled'
                ? 'dash-icon-green'
                : diag?.status === 'blocked'
                ? 'dash-icon-red'
                : 'border-white/15 bg-white/5 text-zinc-300'
            )}
          >
            {diag?.status === 'enabled' ? (
              <BellRing className="h-5 w-5" />
            ) : diag?.status === 'blocked' ? (
              <ShieldAlert className="h-5 w-5" />
            ) : diag?.status === 'disabled' ? (
              <BellOff className="h-5 w-5" />
            ) : (
              <Bell className="h-5 w-5" />
            )}
          </div>
          <div className="space-y-1 min-w-0">
            <h4 className="font-display text-base font-bold text-white">
              {t('push.settingsTitle')}
            </h4>
            <p className="text-xs text-zinc-400 leading-relaxed">
              {t('push.settingsSubtitle')}
            </p>
          </div>
        </div>

        <span
          data-testid="browser-push-status-badge"
          className={cn(
            'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold shrink-0 self-start',
            badge.cls
          )}
        >
          {t(badge.labelKey)}
        </span>
      </div>

      {/* Live Diagnostics Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
        <div className="rounded-xl border border-white/10 bg-black/25 px-3.5 py-2.5 space-y-0.5">
          <span className="text-zinc-400 block">{t('push.permissionLabel')}</span>
          <span className="font-mono font-bold text-zinc-100 uppercase">
            {diag ? diag.permission : '—'}
          </span>
        </div>
        <div className="rounded-xl border border-white/10 bg-black/25 px-3.5 py-2.5 space-y-0.5">
          <span className="text-zinc-400 block">{t('push.deviceLabel')}</span>
          <span className="font-semibold text-zinc-100 flex items-center gap-1.5 truncate">
            <Smartphone className="h-3.5 w-3.5 text-emerald-neon shrink-0" />
            <span className="truncate">{diag?.deviceLabel || '—'}</span>
          </span>
        </div>
        <div className="rounded-xl border border-white/10 bg-black/25 px-3.5 py-2.5 space-y-0.5">
          <span className="text-zinc-400 block">{t('push.deliveryChannels')}</span>
          <span className="font-semibold text-zinc-100">
            Web Push: {serverStatus?.webPush?.configured ? 'Ready' : 'Off'} ({webPushActive}) • FCM:{' '}
            {serverStatus?.fcm.configured ? 'Ready' : 'Standby'}
          </span>
        </div>
      </div>

      {/* Blocked / Unsupported honest explanations */}
      {diag?.status === 'blocked' && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/12 px-4 py-3 text-xs text-rose-200 flex items-start gap-2.5">
          <ShieldAlert className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <div className="font-bold">{t('push.blockedExplanation')}</div>
            <p className="text-rose-100/90 leading-relaxed">{t(guideKey)}</p>
          </div>
        </div>
      )}

      {diag?.status === 'unsupported' && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/12 px-4 py-3 text-xs text-amber-200 flex items-start gap-2.5">
          <AlertCircle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <div className="font-bold">{t('push.statusUnsupported')}</div>
            <p className="text-amber-100/90 leading-relaxed">{t(unsupportedKey)}</p>
          </div>
        </div>
      )}

      {feedback && (
        <div className="rounded-xl border border-[#00FF66]/45 bg-[#003B20]/55 px-4 py-2.5 text-xs text-[#b7ffcf] flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-[#00FF66] shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/12 px-4 py-2.5 text-xs text-rose-200 flex items-start gap-2">
          <AlertCircle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Action Buttons */}
      <div className="flex flex-wrap items-center gap-2.5">
        {diag?.supported && diag.status !== 'blocked' && diag.status !== 'enabled' && (
          <button
            type="button"
            disabled={busy}
            onClick={handleEnable}
            data-testid="btn-enable-browser-push"
            className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold text-[#04140b] bg-[#00FF66] hover:bg-[#33ff85] transition-all shadow-[0_0_20px_rgba(0,255,102,0.3)] min-h-[40px]"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Bell className="h-4 w-4" />}
            <span>{t('push.enableBtn')}</span>
          </button>
        )}

        {diag?.status === 'enabled' && (
          <button
            type="button"
            disabled={busy}
            onClick={handleDisable}
            data-testid="btn-disable-browser-push"
            className="studio-btn-ghost text-xs min-h-[40px] border-rose-500/40 text-rose-300 hover:bg-rose-500/10"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <BellOff className="h-4 w-4" />}
            <span>{t('push.disableBtn')}</span>
          </button>
        )}

        <button
          type="button"
          disabled={Boolean(testing) || diag?.status !== 'enabled'}
          onClick={() => handleTest('Normal')}
          data-testid="btn-test-browser-push"
          className="studio-btn-ghost text-xs min-h-[40px] disabled:opacity-45"
        >
          {testing === 'Normal' ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Send className="h-3.5 w-3.5 text-[#00FF66]" />
          )}
          <span>{t('push.testBtn')}</span>
        </button>

        <button
          type="button"
          disabled={Boolean(testing) || diag?.status !== 'enabled'}
          onClick={() => handleTest('Urgent')}
          className="studio-btn-ghost text-xs min-h-[40px] border-rose-500/35 text-rose-300 disabled:opacity-45"
        >
          {testing === 'Urgent' ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Zap className="h-3.5 w-3.5 text-[#FF3B30]" />
          )}
          <span>{t('push.testUrgentBtn')}</span>
        </button>
      </div>

      {/* Active Subscribed Devices */}
      {serverStatus?.webPush?.devices && serverStatus.webPush.devices.length > 0 && (
        <div className="pt-2 border-t border-white/10 space-y-2">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            {t('push.activeDevicesTitle')} ({serverStatus.webPush.devices.length})
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {serverStatus.webPush.devices.map((dev) => (
              <div
                key={dev.id}
                className="rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-[11px] flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-zinc-200 truncate">
                    {dev.deviceLabel || `${dev.browser} (${dev.platform})`}
                  </div>
                  <div className="text-zinc-400 truncate">
                    {formatDateTime(dev.lastSuccessAt || dev.lastSeenAt)}
                  </div>
                </div>
                <span className="h-2.5 w-2.5 rounded-full bg-[#00FF66] shadow-[0_0_8px_#00FF66] shrink-0" />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
