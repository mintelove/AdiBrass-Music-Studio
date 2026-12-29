import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Bell, BellRing, CheckCircle2, Loader2, ShieldAlert, X } from 'lucide-react';
import { usePreferences } from '../contexts/PreferencesContext';
import {
  dismissPrompt,
  enableBrowserPush,
  getBrowserPushDiagnostics,
  isPromptDismissed,
  type BrowserFamily,
} from '../services/browserPushService';
import { cn } from '../utils/cn';

/**
 * Custom glassmorphism first-visit notification permission prompt.
 * Never triggers native browser Notification.requestPermission() without Admin consent.
 */
export const PushPermissionPrompt: React.FC = () => {
  const { t } = usePreferences();
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [browser, setBrowser] = useState<BrowserFamily>('other');
  const [outcome, setOutcome] = useState<null | 'granted' | 'denied' | 'error'>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    // Slight delay so Dashboard renders cleanly first
    const timer = window.setTimeout(async () => {
      if (!active || isPromptDismissed()) return;
      const diag = await getBrowserPushDiagnostics();
      if (!active) return;
      setBrowser(diag.browser);
      if (diag.supported && diag.permission === 'default') {
        setVisible(true);
      }
    }, 1100);

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && visible && !busy) {
        dismissPrompt();
        setVisible(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      active = false;
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKey);
    };
  }, [visible, busy]);

  if (!visible) return null;

  const handleMaybeLater = () => {
    dismissPrompt();
    setVisible(false);
  };

  const handleEnable = async () => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await enableBrowserPush();
      if (res.ok) {
        setOutcome('granted');
        window.setTimeout(() => setVisible(false), 1800);
      } else if (res.permission === 'denied') {
        setOutcome('denied');
        dismissPrompt();
      } else if (res.error === 'server_not_configured') {
        setOutcome('error');
        setErrorMsg(t('push.serverNotConfigured'));
      } else {
        setOutcome(null);
      }
    } catch (err) {
      setOutcome('error');
      setErrorMsg(err instanceof Error ? err.message : t('push.enableFailed'));
    } finally {
      setBusy(false);
    }
  };

  const guideKey =
    browser === 'safari'
      ? 'push.guideSafari'
      : browser === 'edge'
      ? 'push.guideEdge'
      : browser === 'firefox'
      ? 'push.guideFirefox'
      : 'push.guideChrome';

  return createPortal(
    <div
      className="fixed inset-0 z-[9850] flex items-end sm:items-center justify-center p-4 bg-black/55 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="push-prompt-title"
      data-testid="push-permission-prompt"
    >
      <div className="relative w-full max-w-md overflow-hidden rounded-3xl border border-[#00FF66]/45 bg-[#091410]/92 backdrop-blur-xl shadow-[0_24px_70px_rgba(0,0,0,0.65),0_0_40px_rgba(0,255,102,0.18)] p-5 sm:p-6 space-y-4">
        {/* Ambient musical glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 h-36 w-36 rounded-full bg-[#00FF66]/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-12 -bottom-12 h-36 w-36 rounded-full bg-rose-500/20 blur-3xl"
        />

        <button
          type="button"
          onClick={handleMaybeLater}
          aria-label={t('push.maybeLater')}
          className="absolute right-3.5 top-3.5 h-8 w-8 rounded-full border border-white/15 bg-white/5 hover:bg-white/10 flex items-center justify-center text-zinc-300 hover:text-white transition-colors z-10"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="relative z-10 flex items-start gap-3.5 pr-7">
          <div className="relative h-12 w-12 rounded-2xl border dash-icon-green flex items-center justify-center shrink-0">
            <span className="signal-ring signal-ring-green" aria-hidden="true" />
            {outcome === 'granted' ? (
              <CheckCircle2 className="relative z-10 h-6 w-6" />
            ) : outcome === 'denied' ? (
              <ShieldAlert className="relative z-10 h-6 w-6 text-rose-400" />
            ) : (
              <BellRing className="relative z-10 h-6 w-6" />
            )}
          </div>
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2">
              <h3 id="push-prompt-title" className="font-display text-lg font-bold text-white leading-snug">
                {t('push.promptTitle')}
              </h3>
            </div>
            <div className="flex items-end gap-[3px] h-3" aria-hidden="true">
              {[50, 90, 65, 100, 55, 80].map((h, i) => (
                <span
                  key={i}
                  style={{ height: `${Math.round((h / 100) * 12)}px`, animationDelay: `${i * 0.12}s` }}
                  className="eq-bar w-[3px] rounded-full dash-eq-green"
                />
              ))}
            </div>
          </div>
        </div>

        <p className="relative z-10 text-xs sm:text-sm text-zinc-200 leading-relaxed">
          {outcome === 'granted'
            ? t('push.enabledSuccess')
            : outcome === 'denied'
            ? t(guideKey)
            : outcome === 'error'
            ? errorMsg || t('push.enableFailed')
            : t('push.promptMessage')}
        </p>

        {outcome !== 'granted' && (
          <div className="relative z-10 flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={handleMaybeLater}
              disabled={busy}
              className="studio-btn-ghost w-full sm:w-auto justify-center text-xs sm:text-sm min-h-[42px]"
            >
              {outcome === 'denied' ? t('common.close') : t('push.maybeLater')}
            </button>
            {outcome !== 'denied' && (
              <button
                type="button"
                onClick={handleEnable}
                disabled={busy}
                className={cn(
                  'inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-bold text-[#04140b] bg-[#00FF66] hover:bg-[#33ff85] transition-all shadow-[0_0_24px_rgba(0,255,102,0.35)] active:scale-[0.98] min-h-[42px] w-full sm:w-auto',
                  busy && 'opacity-75 cursor-wait'
                )}
              >
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Bell className="h-4 w-4" />}
                <span>{t('push.enableBtn')}</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
};
