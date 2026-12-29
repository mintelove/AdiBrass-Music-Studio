import React, { useCallback, useEffect, useState } from 'react';
import { PopupLink } from './PopupLink';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCheck, CheckCircle2, Music2, PhoneCall, Radio, User, Zap } from 'lucide-react';
import { artistService } from '../services/artistService';
import { appointmentService } from '../services/appointmentService';
import { usePreferences } from '../contexts/PreferencesContext';
import { useFeedback } from '../contexts/FeedbackContext';
import { STUDIO_TIMEZONE } from '../utils/timezone';
import type { StudioOverviewData } from '../types/artist';
import { cn } from '../utils/cn';

type QueueSession = NonNullable<StudioOverviewData['todayQueue']>[number] & {
  appointmentDate?: string;
};

const NATIVE_NOTIF_KEY = 'adi_native_notif_sent_v1';
const ARRIVAL_WAVE = [10, 22, 14, 26, 18, 24, 12];

function sessionOccurrenceKey(s: QueueSession): string {
  return `${s.appointmentId}:v${s.scheduleVersion || 1}:${s.startTime}-${s.endTime}`;
}

function wasNativeNotifSent(key: string): boolean {
  try {
    const raw = window.sessionStorage.getItem(NATIVE_NOTIF_KEY);
    const set: string[] = raw ? JSON.parse(raw) : [];
    return set.includes(key);
  } catch {
    return false;
  }
}

function markNativeNotifSent(key: string) {
  try {
    const raw = window.sessionStorage.getItem(NATIVE_NOTIF_KEY);
    const set = new Set<string>(raw ? JSON.parse(raw) : []);
    set.add(key);
    window.sessionStorage.setItem(NATIVE_NOTIF_KEY, JSON.stringify(Array.from(set)));
  } catch {
    // Ignore storage errors
  }
}

function getAddisNowMinutes(): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: STUDIO_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(new Date());
  const h = Number(parts.find((p) => p.type === 'hour')?.value || 0) % 24;
  const m = Number(parts.find((p) => p.type === 'minute')?.value || 0);
  return h * 60 + m;
}

function toMinutes(hhmm: string): number {
  const [h, m] = (hhmm || '00:00').split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

/**
 * Topmost arrived-appointment notification bar.
 * - Rendered cleanly in-flow above main content (never overlaps TopBar or content).
 * - Persistence is backed by MongoDB Atlas (Appointment.arrivalAcknowledgedAt + version).
 * - Clicking "Got It" persists acknowledgment for ONLY this appointment instance,
 *   removes it from the top banner, and moves it to Dashboard's Acknowledged section.
 */
export const AppointmentArrivalBanner: React.FC = () => {
  const { t, formatTime } = usePreferences();
  const { showSuccess } = useFeedback();
  const [active, setActive] = useState<QueueSession | null>(null);
  const [busy, setBusy] = useState(false);

  const checkArrivals = useCallback(async () => {
    try {
      const ov = await artistService.getStudioOverview();
      const nowMin = getAddisNowMinutes();

      // Only unacknowledged, active arrived sessions (sorted Urgent first, then earliest)
      const candidates = ((ov.todayQueue || []) as QueueSession[])
        .filter((s) => {
          if (s.isArrivalAcknowledged) return false;
          if (['Recording Completed', 'Cancelled', 'No Show'].includes(s.appointmentStatus)) {
            return false;
          }
          const startMin = toMinutes(s.startTime);
          const endMin = toMinutes(s.endTime);
          return nowMin >= startMin - 5 && nowMin <= endMin + 30;
        })
        .sort((a, b) => {
          if (a.priority === 'Urgent' && b.priority !== 'Urgent') return -1;
          if (a.priority !== 'Urgent' && b.priority === 'Urgent') return 1;
          return a.startTime.localeCompare(b.startTime);
        });

      const due = candidates[0] || null;
      setActive(due);

      if (due && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        const occKey = sessionOccurrenceKey(due);
        if (!wasNativeNotifSent(occKey)) {
          markNativeNotifSent(occKey);
          new Notification(`🎵 ${t('arrival.title')}`, {
            body: `${due.artistNameSnapshot} — ${due.genreName} (${formatTime(due.startTime)})`,
            icon: '/assets/adi-music-studio-mark.png',
          });
        }
      }
    } catch {
      // Silently retry on next poll
    }
  }, [t, formatTime]);

  useEffect(() => {
    checkArrivals();
    const timer = window.setInterval(checkArrivals, 60000);
    const onUpdated = () => {
      void checkArrivals();
    };
    window.addEventListener('adibrass:appointments-updated', onUpdated);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('adibrass:appointments-updated', onUpdated);
    };
  }, [checkArrivals]);

  const handleAcknowledge = async () => {
    if (!active) return;
    setBusy(true);
    try {
      await appointmentService.acknowledgeArrival(active.appointmentId);
      setActive(null);
      window.dispatchEvent(new Event('adibrass:appointments-updated'));
      await checkArrivals();
    } catch {
      // Keep notification visible if persistence fails
    } finally {
      setBusy(false);
    }
  };

  const handleComplete = async () => {
    if (!active) return;
    setBusy(true);
    try {
      await appointmentService.updateStatus(active.appointmentId, 'Recording Completed');
      await appointmentService.acknowledgeArrival(active.appointmentId);
      setActive(null);
      showSuccess('success.recordingCompleted', active.artistNameSnapshot);
      window.dispatchEvent(new Event('adibrass:appointments-updated'));
      await checkArrivals();
    } catch {
      // Keep alert visible on error
    } finally {
      setBusy(false);
    }
  };

  const isUrgent = active?.priority === 'Urgent';
  const telHref = active ? `tel:${(active.artistPhoneSnapshot || '').replace(/\s+/g, '')}` : '';

  return (
    <AnimatePresence>
      {active && (
        <motion.div
          key={sessionOccurrenceKey(active)}
          data-testid="arrival-notification-banner"
          data-urgency={isUrgent ? 'urgent' : 'normal'}
          initial={{ y: -24, opacity: 0, scale: 0.98 }}
          animate={{ y: 0, opacity: 1, scale: 1 }}
          exit={{ y: -18, opacity: 0, scale: 0.98 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          role="alert"
          aria-live="assertive"
          className="relative z-20 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-4 safe-x"
        >
          <div
            className={cn(
              'relative overflow-hidden rounded-2xl border px-4 py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 backdrop-blur-2xl',
              isUrgent ? 'dash-signal-urgent' : 'dash-signal-normal'
            )}
          >
            {/* Flowing translucent musical waveform matching urgency */}
            <svg
              aria-hidden="true"
              viewBox="0 0 800 80"
              preserveAspectRatio="none"
              className="pointer-events-none absolute inset-0 h-full w-[200%] opacity-30 music-wave-track"
            >
              <path
                d="M0 45 Q 50 12, 100 45 T 200 45 T 300 45 T 400 45 T 500 45 T 600 45 T 700 45 T 800 45 V80 H0 Z"
                fill={isUrgent ? 'rgba(255,23,68,0.45)' : 'rgba(0,255,102,0.35)'}
              />
            </svg>

            <div className="relative z-10 flex items-center gap-3 min-w-0">
              <div
                className={cn(
                  'relative h-11 w-11 rounded-xl border flex items-center justify-center shrink-0',
                  isUrgent ? 'dash-icon-red' : 'dash-icon-green'
                )}
              >
                <span
                  className={cn('signal-ring', isUrgent ? 'signal-ring-red' : 'signal-ring-green')}
                  aria-hidden="true"
                />
                <span
                  className={cn(
                    'signal-ring signal-ring-delay',
                    isUrgent ? 'signal-ring-red' : 'signal-ring-green'
                  )}
                  aria-hidden="true"
                />
                <Radio className="relative z-10 h-5 w-5" />
              </div>

              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={cn(
                      'text-xs font-extrabold uppercase tracking-wider',
                      isUrgent ? 'cal-text-red' : 'cal-text-green'
                    )}
                  >
                    {t('arrival.title')}
                  </span>

                  <span
                    className={cn(
                      'inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-extrabold uppercase',
                      isUrgent ? 'dash-badge-red' : 'dash-badge-green'
                    )}
                  >
                    {isUrgent ? <Zap className="h-3 w-3 shrink-0" /> : <Music2 className="h-3 w-3 shrink-0" />}
                    <span>{t(isUrgent ? 'status.Urgent' : 'status.Normal')}</span>
                  </span>

                  <div className="flex items-end gap-[2.5px] h-3.5" aria-hidden="true">
                    {ARRIVAL_WAVE.map((h, i) => (
                      <span
                        key={i}
                        style={{
                          height: `${Math.round(h * 0.56)}px`,
                          animationDelay: `${i * 0.08}s`,
                          animationDuration: isUrgent ? '0.8s' : '1.1s',
                        }}
                        className={cn(
                          'eq-bar w-[3px] rounded-full',
                          isUrgent ? 'dash-eq-red' : 'dash-eq-green'
                        )}
                      />
                    ))}
                  </div>
                </div>

                <div className="text-xs sm:text-sm text-white flex flex-wrap items-center gap-x-3 gap-y-0.5">
                  <span>
                    <strong className="text-zinc-300">{t('arrival.artist')}:</strong>{' '}
                    <strong>{active.artistNameSnapshot}</strong>
                  </span>
                  <span>
                    <strong className="text-zinc-300">{t('arrival.genre')}:</strong> {active.genreName}
                  </span>
                  <span>
                    <strong className="text-zinc-300">{t('arrival.type')}:</strong>{' '}
                    {t(`status.${active.projectType}`, active.projectType)}
                  </span>
                  <span
                    className={cn(
                      'font-mono font-bold tabular-nums',
                      isUrgent ? 'cal-text-red' : 'cal-text-green'
                    )}
                  >
                    {t('arrival.time')}: {formatTime(active.startTime)} – {formatTime(active.endTime)}
                  </span>
                </div>
              </div>
            </div>

            <div className="relative z-10 flex flex-wrap items-center gap-1.5 sm:gap-2 shrink-0">
              {active.artistPhoneSnapshot && (
                <a
                  href={telHref}
                  className={cn(
                    'inline-flex items-center gap-1 rounded-xl border px-3 py-2 text-xs font-semibold min-h-[38px] transition-colors',
                    isUrgent ? 'dash-badge-red' : 'dash-badge-green'
                  )}
                >
                  <PhoneCall className="h-3.5 w-3.5" />
                  <span>{t('artists.callBtn')}</span>
                </a>
              )}
              <PopupLink
                to={`/artists/${active.artistId}`}
                className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-white/[0.08] px-2.5 py-2 text-xs font-medium text-white hover:border-white/35 min-h-[38px]"
              >
                <User className="h-3.5 w-3.5" />
                <span>{t('arrival.openArtist')}</span>
              </PopupLink>
              <PopupLink
                to={`/appointments/${active.appointmentId}`}
                className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-white/[0.08] px-2.5 py-2 text-xs font-medium text-white hover:border-white/35 min-h-[38px]"
              >
                <span>{t('arrival.viewAppointment')}</span>
              </PopupLink>
              <button
                type="button"
                disabled={busy}
                onClick={handleAcknowledge}
                data-testid="arrival-got-it-btn"
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold min-h-[38px] transition-all active:scale-95 disabled:opacity-50',
                  isUrgent
                    ? 'bg-[#FF1744] text-white hover:bg-[#ff335a] shadow-[0_0_20px_rgba(255,23,68,0.5)]'
                    : 'bg-[#00FF66] text-[#04140b] hover:bg-[#33ff85] shadow-[0_0_20px_rgba(0,255,102,0.45)]'
                )}
              >
                <CheckCheck className="h-4 w-4" />
                <span>{t('arrival.gotIt')}</span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleComplete}
                className="inline-flex items-center gap-1 rounded-xl border border-white/20 bg-white/[0.1] px-3 py-2 text-xs font-bold text-white hover:bg-white/[0.18] min-h-[38px] disabled:opacity-50"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>{t('dash.markCompleted')}</span>
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
