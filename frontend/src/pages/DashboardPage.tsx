import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PopupLink } from '../components/PopupLink';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  AudioLines,
  CalendarClock,
  CalendarDays,
  CheckCheck,
  CheckCircle2,
  Clock3,
  CreditCard,
  Flame,
  Mic2,
  Music2,
  PhoneCall,
  RefreshCw,
  TrendingUp,
  User,
  UserPlus,
  Users,
  Wallet,
  Zap,
} from 'lucide-react';
import { GlassCard } from '../components/GlassCard';
import { StatusBadge } from '../components/StatusBadge';
import { DualCalendarToggle } from '../components/DualCalendarToggle';
import { QuickArtistModal } from '../components/QuickArtistModal';
import { DashboardIncomeGraph } from '../components/DashboardIncomeGraph';
import { BrandLogo } from '../components/BrandLogo';
import { useFeedback } from '../contexts/FeedbackContext';
import { useAuth } from '../hooks/useAuth';
import { useClock } from '../hooks/useClock';
import { usePreferences } from '../contexts/PreferencesContext';
import { artistService } from '../services/artistService';
import { appointmentService } from '../services/appointmentService';
import { ApiError } from '../services/api';
import { STUDIO_TIMEZONE } from '../utils/timezone';
import { getAddisAbabaTodayStr } from '../utils/ethiopianCalendar';
import { formatETB } from '../utils/money';
import type { StudioOverviewData } from '../types/artist';
import { cn } from '../utils/cn';

const EqBars: React.FC<{ urgent: boolean; count?: number; maxH?: number }> = ({
  urgent,
  count = 4,
  maxH = 16,
}) => {
  const pattern = [0.55, 1, 0.7, 0.9, 0.62, 0.85];
  return (
    <span className="inline-flex items-end gap-[2.5px] shrink-0" aria-hidden="true">
      {Array.from({ length: count }).map((_, i) => (
        <span
          key={i}
          style={{
            height: `${Math.round(pattern[i % pattern.length] * maxH)}px`,
            animationDelay: `${i * 0.1}s`,
            animationDuration: urgent ? '0.8s' : '1.1s',
          }}
          className={cn(
            'eq-bar w-[3px] rounded-full',
            urgent ? 'dash-eq-red' : 'dash-eq-green'
          )}
        />
      ))}
    </span>
  );
};

export const DashboardPage: React.FC = () => {
  const { admin } = useAuth();
  const { time } = useClock();
  const { t, formatDate, formatTime } = usePreferences();
  const { showSuccess } = useFeedback();

  const [overview, setOverview] = useState<StudioOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [quickOpen, setQuickOpen] = useState(false);
  const [busyAptId, setBusyAptId] = useState<string | null>(null);

  const todayStr = getAddisAbabaTodayStr();

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await artistService.getStudioOverview();
      setOverview(data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('common.noResults'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  // Keep Dashboard strictly synchronized when Top Banner acknowledges or updates an appointment
  useEffect(() => {
    const onUpdated = () => {
      void loadOverview();
    };
    window.addEventListener('adibrass:appointments-updated', onUpdated);
    return () => window.removeEventListener('adibrass:appointments-updated', onUpdated);
  }, [loadOverview]);

  const handleMarkCompleted = async (appointmentId: string) => {
    setBusyAptId(appointmentId);
    setError(null);
    setFeedback(null);
    try {
      const res = await appointmentService.updateStatus(appointmentId, 'Recording Completed');
      setFeedback(res.message);
      showSuccess('success.recordingCompleted');
      window.dispatchEvent(new Event('adibrass:appointments-updated'));
      await loadOverview();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('common.noResults'));
    } finally {
      setBusyAptId(null);
    }
  };

  const handleAcknowledge = async (appointmentId: string) => {
    setBusyAptId(appointmentId);
    setError(null);
    setFeedback(null);
    try {
      const res = await appointmentService.acknowledgeArrival(appointmentId);
      setFeedback(res.message);
      window.dispatchEvent(new Event('adibrass:appointments-updated'));
      await loadOverview();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('common.noResults'));
    } finally {
      setBusyAptId(null);
    }
  };

  const hour = Number(
    new Intl.DateTimeFormat('en-US', {
      timeZone: STUDIO_TIMEZONE,
      hour: 'numeric',
      hour12: false,
    }).format(new Date())
  );
  const greetingKey =
    hour < 12
      ? 'dashboard.greeting.morning'
      : hour < 18
      ? 'dashboard.greeting.afternoon'
      : 'dashboard.greeting.evening';

  const counts = overview?.counts;
  const income = overview?.income;
  const todayQueue = overview?.todayQueue || [];
  const acknowledgedToday = todayQueue.filter((s) => Boolean(s.isArrivalAcknowledged));
  const trend = overview?.trend7Days || [];
  const dailySeries = overview?.dailySeries || [];
  const monthlySeries = overview?.monthlySeries || [];
  const maxTrend = Math.max(1, ...trend.map((d) => d.income));
  const maxDaily = Math.max(1, ...dailySeries.map((d) => d.income));
  const maxMonthly = Math.max(1, ...monthlySeries.map((d) => d.income));

  const shortcuts = [
    {
      label: t('nav.register-artist'),
      icon: UserPlus,
      onClick: () => setQuickOpen(true),
      cardCls: 'studio-card-emerald',
      iconCls: 'bg-emerald-500/20 border-emerald-400/45 text-emerald-neon',
      textCls: 'text-emerald-neon',
      waveFill: 'rgba(0,255,102,0.2)',
      eqCls: 'dash-eq-green',
    },
    {
      label: t('dash.todaySchedule'),
      icon: Mic2,
      to: '/recording-queue',
      cardCls: 'studio-card-cyan',
      iconCls: 'bg-cyan-500/18 border-cyan-400/40 text-cyan-300',
      textCls: 'text-white',
      waveFill: 'rgba(6,182,212,0.18)',
      eqCls: 'bg-cyan-400',
    },
    {
      label: t('nav.artists'),
      icon: Users,
      to: '/artists',
      cardCls: 'studio-card-purple',
      iconCls: 'bg-purple-500/18 border-purple-400/40 text-purple-300',
      textCls: 'text-white',
      waveFill: 'rgba(168,85,247,0.18)',
      eqCls: 'bg-purple-400',
    },
    {
      label: t('nav.calendar'),
      icon: CalendarDays,
      to: '/calendar',
      cardCls: 'studio-card-rose',
      iconCls: 'bg-rose-500/18 border-rose-400/40 text-rose-300',
      textCls: 'text-white',
      waveFill: 'rgba(255,23,68,0.2)',
      eqCls: 'dash-eq-red',
    },
    {
      label: t('nav.payments'),
      icon: CreditCard,
      to: '/payments',
      cardCls: 'studio-card-amber',
      iconCls: 'bg-amber-500/18 border-amber-400/40 text-amber-300',
      textCls: 'text-white',
      waveFill: 'rgba(245,158,11,0.18)',
      eqCls: 'bg-amber-400',
    },
  ];

  return (
    <div className="space-y-5">
      {/* 1. Compact Branded Welcome / Header */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28 }}
      >
        <GlassCard glow className="p-4 sm:p-5 relative overflow-hidden">
          <div className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-[#00FF66]/10 blur-3xl" />
          <div className="pointer-events-none absolute -left-24 -bottom-24 h-56 w-56 rounded-full bg-rose-600/12 blur-3xl" />

          <div className="relative flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3.5">
            <div className="flex items-center gap-3.5 min-w-0">
              <BrandLogo variant="full" size="md" signal className="shrink-0" />
              <div className="min-w-0 space-y-0.5">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-rose-300 truncate">
                  {t('dash.welcome')}
                </div>
                <h2 className="font-display text-lg sm:text-2xl font-bold text-white truncate">
                  {t(greetingKey)},{' '}
                  <span className="bg-gradient-to-r from-red-400 via-rose-400 to-pink-400 bg-clip-text text-transparent">
                    {admin?.name || 'Admin'}
                  </span>
                </h2>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-zinc-400">
                  <span className="inline-flex items-center gap-1.5">
                    <Clock3 className="h-3.5 w-3.5 cal-text-green" />
                    <span className="font-mono tabular-nums text-zinc-200">{time}</span>
                  </span>
                  <span>{formatDate(todayStr)}</span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <DualCalendarToggle />
              <button
                type="button"
                onClick={() => setQuickOpen(true)}
                className="inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold text-[#04140b] bg-[#00FF66] hover:bg-[#33ff85] transition-all shadow-[0_0_24px_rgba(0,255,102,0.38)] active:scale-[0.99] min-h-[42px]"
              >
                <UserPlus className="h-4 w-4" />
                <span>+ {t('nav.register-artist')}</span>
              </button>
            </div>
          </div>
        </GlassCard>
      </motion.div>

      {/* Feedback / Error banners */}
      {feedback && (
        <div className="rounded-xl border border-[#00FF66]/45 bg-[#003B20]/60 px-4 py-2.5 text-xs sm:text-sm text-[#b7ffcf] flex items-center justify-between gap-2">
          <span>{feedback}</span>
          <button type="button" onClick={() => setFeedback(null)} className="text-xs underline">
            {t('common.clear')}
          </button>
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-[#FF1744]/50 bg-[#3B000B]/60 px-4 py-2.5 text-xs sm:text-sm text-rose-200 flex items-center justify-between gap-2">
          <span>{error}</span>
          <button type="button" onClick={loadOverview} className="text-xs underline">
            {t('dash.refresh')}
          </button>
        </div>
      )}

      {/* 2. TOPMOST PRIORITY: Today's Recording Schedule (Above Income, Shortcuts & Summary!) */}
      <GlassCard
        data-testid="dashboard-today-schedule"
        className="spectrum-border-top relative overflow-hidden p-4 sm:p-6 space-y-4 border-[#00FF66]/40 shadow-[0_0_38px_rgba(0,255,102,0.12)]"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 800 120"
          preserveAspectRatio="none"
          className="pointer-events-none absolute bottom-0 left-0 h-24 w-[200%] opacity-40 music-wave-track"
        >
          <path
            d="M0 72 Q 50 24, 100 72 T 200 72 T 300 72 T 400 72 T 500 72 T 600 72 T 700 72 T 800 72 V120 H0 Z"
            fill="rgba(0,255,102,0.22)"
          />
          <path
            d="M0 72 Q 50 24, 100 72 T 200 72 T 300 72 T 400 72 T 500 72 T 600 72 T 700 72 T 800 72"
            fill="none"
            stroke="rgba(0,255,102,0.72)"
            strokeWidth="2"
          />
        </svg>

        <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="relative h-10 w-10 rounded-xl dash-icon-green border flex items-center justify-center shrink-0">
              <span className="signal-ring signal-ring-green" aria-hidden="true" />
              <Mic2 className="relative z-10 h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-display text-lg sm:text-xl font-bold text-white">
                  {t('dash.todaySchedule')}
                </h3>
                <EqBars urgent={false} count={5} maxH={16} />
              </div>
              <p className="text-xs text-zinc-400">
                {formatDate(todayStr)} • {todayQueue.length}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadOverview}
              title={t('dash.refresh')}
              aria-label={t('dash.refresh')}
              className="studio-btn-ghost py-1.5 px-3 min-h-[38px] text-xs"
            >
              <RefreshCw className={cn('h-3.5 w-3.5', loading && 'animate-spin')} />
            </button>
            <PopupLink
              to="/appointments/new"
              className="inline-flex items-center gap-1.5 rounded-xl border dash-badge-green px-3.5 py-2 text-xs font-bold min-h-[38px] transition-all hover:brightness-110"
            >
              + {t('workflow.scheduleNew')}
            </PopupLink>
          </div>
        </div>

        {loading && !overview ? (
          <div className="relative z-10 py-10 text-center text-sm text-zinc-400">
            {t('common.loading')}
          </div>
        ) : todayQueue.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.3 }}
            className="studio-surface-subtle relative z-10 rounded-2xl border border-dashed border-[#00FF66]/45 px-5 py-9 sm:py-11 text-center space-y-4 overflow-hidden"
          >
            <div className="relative mx-auto h-14 w-14 rounded-2xl dash-icon-green border flex items-center justify-center">
              <span className="signal-ring signal-ring-green" aria-hidden="true" />
              <span className="signal-ring signal-ring-green signal-ring-delay" aria-hidden="true" />
              <Mic2 className="relative z-10 h-6 w-6" />
            </div>

            <div className="flex items-end justify-center gap-1 h-5" aria-hidden="true">
              <EqBars urgent={false} count={9} maxH={18} />
            </div>

            <div className="space-y-1">
              <p className="font-display text-base font-semibold text-white">
                {t('dash.noRecordingsToday')}
              </p>
              <p className="text-xs text-zinc-400 max-w-sm mx-auto">{t('quick.subtitle')}</p>
            </div>

            <button
              type="button"
              onClick={() => setQuickOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-bold dash-badge-green hover:brightness-110 transition-all active:scale-[0.98]"
            >
              <UserPlus className="h-4 w-4" />
              <span>+ {t('nav.register-artist')}</span>
            </button>
          </motion.div>
        ) : (
          <div className="relative z-10 space-y-3">
            {todayQueue.map((session) => {
              const isUrgent = session.priority === 'Urgent';
              const isDone = session.appointmentStatus === 'Recording Completed';
              const isAck = Boolean(session.isArrivalAcknowledged);
              const telHref = `tel:${session.artistPhoneSnapshot.replace(/\s+/g, '')}`;
              return (
                <div
                  key={session.id}
                  data-testid={`today-session-${session.appointmentId}`}
                  data-urgency={isUrgent ? 'urgent' : 'normal'}
                  className={cn(
                    'relative overflow-hidden rounded-2xl border p-4 transition-all',
                    isUrgent ? 'dash-signal-urgent' : 'dash-signal-normal'
                  )}
                >
                  {/* Animated urgency waveform inside card */}
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 600 60"
                    preserveAspectRatio="none"
                    className="pointer-events-none absolute bottom-0 left-0 h-12 w-[200%] opacity-28 music-wave-track"
                  >
                    <path
                      d="M0 36 Q 38 10, 75 36 T 150 36 T 225 36 T 300 36 T 375 36 T 450 36 T 525 36 T 600 36 V60 H0 Z"
                      fill={isUrgent ? 'rgba(255,23,68,0.45)' : 'rgba(0,255,102,0.38)'}
                    />
                  </svg>

                  <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <div
                        className={cn(
                          'relative h-10 w-10 rounded-xl border flex items-center justify-center shrink-0 mt-0.5',
                          isUrgent ? 'dash-icon-red' : 'dash-icon-green'
                        )}
                      >
                        <span
                          className={cn('signal-ring', isUrgent ? 'signal-ring-red' : 'signal-ring-green')}
                          aria-hidden="true"
                        />
                        {isUrgent ? (
                          <Zap className="relative z-10 h-5 w-5" />
                        ) : (
                          <Mic2 className="relative z-10 h-5 w-5" />
                        )}
                      </div>

                      <div className="space-y-1.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={cn(
                              'rounded-lg px-2.5 py-1 font-mono text-xs font-extrabold tabular-nums',
                              isUrgent ? 'dash-badge-red' : 'dash-badge-green'
                            )}
                          >
                            {formatTime(session.startTime)} – {formatTime(session.endTime)}
                          </span>
                          <span className="font-display text-base font-bold text-white truncate">
                            {session.artistNameSnapshot}
                          </span>
                          <EqBars urgent={isUrgent} count={4} maxH={14} />
                          <span
                            className={cn(
                              'inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-extrabold uppercase',
                              isUrgent ? 'dash-badge-red' : 'dash-badge-green'
                            )}
                          >
                            {isUrgent ? (
                              <Zap className="h-3 w-3 shrink-0" />
                            ) : (
                              <Music2 className="h-3 w-3 shrink-0" />
                            )}
                            <span>{t(isUrgent ? 'status.Urgent' : 'status.Normal')}</span>
                          </span>
                          {isAck && (
                            <span className="inline-flex items-center gap-1 rounded-md border border-cyan-400/45 bg-cyan-500/15 px-2 py-0.5 text-[10px] font-bold text-cyan-300">
                              <CheckCheck className="h-3 w-3" />
                              <span>{t('arrival.acknowledged')}</span>
                            </span>
                          )}
                          <StatusBadge value={session.projectType} />
                          <StatusBadge value={session.paymentStatus || 'Unpaid'} />
                          <StatusBadge value={session.appointmentStatus} />
                        </div>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-200">
                          <span className="font-mono">{session.artistPhoneSnapshot}</span>
                          <span>
                            {t('dash.genre')}: <strong>{session.genreName}</strong>
                          </span>
                          <span>
                            {t('dash.recordingType')}:{' '}
                            <strong>{t(`status.${session.projectType}`, session.projectType)}</strong>
                          </span>
                          {(session.remainingBalance ?? 0) > 0 && (
                            <span className="text-amber-300 tabular-nums">
                              {t('artists.remaining')}: {formatETB(session.remainingBalance || 0)}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Quick Producer Actions */}
                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <PopupLink
                        to={`/artists/${session.artistId}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/[0.08] px-2.5 py-2 text-xs text-white hover:border-white/35 min-h-[36px]"
                      >
                        <User className="h-3.5 w-3.5" />
                        <span>{t('dash.viewArtist')}</span>
                      </PopupLink>
                      <a
                        href={telHref}
                        className={cn(
                          'inline-flex items-center gap-1 rounded-lg px-2.5 py-2 text-xs font-semibold min-h-[36px]',
                          isUrgent ? 'dash-badge-red' : 'dash-badge-green'
                        )}
                      >
                        <PhoneCall className="h-3.5 w-3.5" />
                        <span>{t('artists.callBtn')}</span>
                      </a>
                      <PopupLink
                        to={`/appointments/${session.appointmentId}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/[0.08] px-2.5 py-2 text-xs text-white hover:border-white/35 min-h-[36px]"
                      >
                        <span>{t('dash.openAppointment')}</span>
                      </PopupLink>
                      <PopupLink
                        to={`/appointments/${session.appointmentId}?action=reschedule`}
                        className="inline-flex items-center gap-1 rounded-lg border border-amber-400/40 bg-amber-500/15 px-2.5 py-2 text-xs text-amber-200 hover:bg-amber-500/25 min-h-[36px]"
                      >
                        <span>{t('workflow.reschedule')}</span>
                      </PopupLink>
                      {!isAck && !isDone && (
                        <button
                          type="button"
                          disabled={busyAptId === session.appointmentId}
                          onClick={() => handleAcknowledge(session.appointmentId)}
                          className={cn(
                            'inline-flex items-center gap-1 rounded-lg px-3 py-2 text-xs font-extrabold min-h-[36px] disabled:opacity-50',
                            isUrgent
                              ? 'bg-[#FF1744] text-white hover:bg-[#ff335a]'
                              : 'bg-[#00FF66] text-[#04140b] hover:bg-[#33ff85]'
                          )}
                        >
                          <CheckCheck className="h-3.5 w-3.5" />
                          <span>{t('arrival.gotIt')}</span>
                        </button>
                      )}
                      {!isDone && (
                        <button
                          type="button"
                          disabled={busyAptId === session.appointmentId}
                          onClick={() => handleMarkCompleted(session.appointmentId)}
                          className="inline-flex items-center gap-1 rounded-lg border border-white/20 bg-white/[0.12] px-3 py-2 text-xs font-bold text-white hover:bg-white/[0.2] min-h-[36px] disabled:opacity-50"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>{t('dash.markCompleted')}</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </GlassCard>

      {/* 3. MIDDLE SECTION: Today's Acknowledged Appointments (Persisted in MongoDB Atlas!) */}
      <GlassCard
        data-testid="dashboard-acknowledged-section"
        className="p-4 sm:p-5 space-y-3 border-cyan-500/30"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="h-9 w-9 rounded-xl bg-cyan-500/18 border border-cyan-400/45 flex items-center justify-center text-cyan-300 shrink-0">
              <CheckCheck className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h3 className="font-display text-base sm:text-lg font-bold text-white truncate">
                {t('dash.acknowledgedTitle')}
              </h3>
              <p className="text-[11px] text-zinc-400 truncate">
                {t('dash.acknowledgedSubtitle')}
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 rounded-lg border border-cyan-400/35 bg-cyan-500/15 px-2.5 py-1 text-xs font-bold text-cyan-300 tabular-nums">
            <CheckCheck className="h-3.5 w-3.5" />
            {acknowledgedToday.length}
          </span>
        </div>

        {acknowledgedToday.length === 0 ? (
          <p className="text-xs text-zinc-400 text-center py-4">{t('dash.noAcknowledged')}</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {acknowledgedToday.map((session) => {
              const isUrgent = session.priority === 'Urgent';
              return (
                <PopupLink
                  key={session.id}
                  to={`/appointments/${session.appointmentId}`}
                  data-testid={`acknowledged-session-${session.appointmentId}`}
                  className={cn(
                    'flex items-center justify-between gap-3 rounded-xl border p-3 transition-all hover:brightness-110',
                    isUrgent ? 'dash-signal-urgent' : 'dash-signal-normal'
                  )}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={cn(
                        'h-9 w-9 rounded-lg border flex items-center justify-center shrink-0',
                        isUrgent ? 'dash-icon-red' : 'dash-icon-green'
                      )}
                    >
                      {isUrgent ? <Zap className="h-4 w-4" /> : <Music2 className="h-4 w-4" />}
                    </div>
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-sm font-bold text-white truncate">
                          {session.artistNameSnapshot}
                        </span>
                        <EqBars urgent={isUrgent} count={3} maxH={12} />
                      </div>
                      <div className="text-[11px] text-zinc-200 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="font-mono font-bold tabular-nums">
                          {formatTime(session.startTime)} – {formatTime(session.endTime)}
                        </span>
                        <span>•</span>
                        <span className="truncate">{session.genreName}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <span className="inline-flex items-center gap-1 rounded-md border border-cyan-400/45 bg-cyan-500/18 px-2 py-0.5 text-[10px] font-bold text-cyan-300">
                      <CheckCheck className="h-3 w-3" />
                      <span>{t('arrival.acknowledged')}</span>
                    </span>
                    <StatusBadge value={session.appointmentStatus} />
                  </div>
                </PopupLink>
              );
            })}
          </div>
        )}
      </GlassCard>

      {/* 4. Income Dashboard Cards */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-lg font-bold text-white flex items-center gap-2">
              <TrendingUp className="h-5 w-5 cal-text-green" />
              <span>{t('nav.payments')}</span>
            </h3>
            <p className="text-xs text-zinc-400">{t('dash.incomeNote')}</p>
          </div>
          <div className="flex items-center gap-3">
            <Link to="/payments" className="text-xs font-semibold cal-text-green hover:underline">
              {t('fin.artistLedger')} →
            </Link>
            <PopupLink
              to="/financial-reports"
              className="text-xs font-semibold text-zinc-300 hover:underline"
            >
              {t('payments.reportsNav')} →
            </PopupLink>
          </div>
        </div>

        {/* Prominent Musical Signal Financial Overview Row: Total Income / Total Remaining / Total Agreed */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {[
            {
              testId: 'dash-total-income-card',
              title: t('fin.totalIncome'),
              value: formatETB(overview?.financials.totalAmountPaid ?? 0),
              subtitle: `${t('fin.fullyPaidArtists')}: ${overview?.financials.fullyPaidArtistsCount ?? 0}`,
              cardCls: 'fin-hero-green',
              titleCls: 'fin-hero-title-green',
              valCls: 'fin-hero-title-green',
              subCls: 'fin-hero-sub-green',
              iconBoxCls: 'dash-icon-green',
              ringCls: 'signal-ring-green',
              barCls: 'fin-bar-green',
              sweepCls: 'fin-sweep-green',
              haloCls: 'bg-[#00FF55]/24',
              waveFill: 'rgba(0,255,85,0.22)',
              waveStroke: 'rgba(0,255,85,0.85)',
              heights: [38, 72, 50, 95, 62, 84, 44, 78, 56, 88],
              speed: '1.15s',
            },
            {
              testId: 'dash-total-remaining-card',
              title: t('fin.totalRemaining'),
              value: formatETB(overview?.financials.outstandingBalance ?? 0),
              subtitle: `${t('fin.outstandingArtists')}: ${overview?.financials.outstandingArtistsCount ?? 0}`,
              cardCls: 'fin-hero-red',
              titleCls: 'fin-hero-title-red',
              valCls: 'fin-hero-title-red',
              subCls: 'fin-hero-sub-red',
              iconBoxCls: 'dash-icon-red',
              ringCls: 'signal-ring-red',
              barCls: 'fin-bar-red',
              sweepCls: 'fin-sweep-red',
              haloCls: 'bg-[#FF3B30]/26',
              waveFill: 'rgba(255,59,48,0.24)',
              waveStroke: 'rgba(255,59,48,0.9)',
              heights: [64, 96, 48, 86, 70, 100, 52, 82, 68, 92],
              speed: '0.82s',
            },
            {
              testId: 'dash-total-agreed-card',
              title: t('fin.totalAgreed'),
              value: formatETB(overview?.financials.totalProjectValue ?? 0),
              subtitle: `${t('fin.partiallyPaidArtists')}: ${overview?.financials.partiallyPaidArtistsCount ?? 0} • ${t('fin.unpaidArtists')}: ${overview?.financials.unpaidArtistsCount ?? 0}`,
              cardCls: 'fin-hero-orange',
              titleCls: 'fin-hero-title-orange',
              valCls: 'fin-hero-val-orange',
              subCls: 'fin-hero-val-orange',
              iconBoxCls: 'bg-orange-500/22 border-[#FF9D00]/75 text-[#FFB52E]',
              ringCls: 'signal-ring-orange',
              barCls: 'fin-bar-orange',
              sweepCls: 'fin-sweep-orange',
              haloCls: 'bg-[#FF9D00]/24',
              waveFill: 'rgba(255,157,0,0.22)',
              waveStroke: 'rgba(255,181,46,0.85)',
              heights: [46, 78, 58, 90, 42, 82, 66, 96, 50, 74],
              speed: '0.98s',
            },
          ].map((card, cardIdx) => (
            <Link
              key={card.testId}
              to="/payments"
              data-testid={card.testId}
              className={cn(
                'group relative overflow-hidden rounded-2xl border p-4 sm:p-5 flex flex-col justify-between gap-3 min-h-[152px] transition-transform duration-300 hover:-translate-y-0.5 active:scale-[0.99]',
                card.cardCls
              )}
            >
              {/* Radial pulsing ambient light */}
              <div
                aria-hidden="true"
                className={cn(
                  'pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full blur-2xl music-beat-halo',
                  card.haloCls
                )}
              />

              {/* Continuous dual-layer transparent waveform across bottom (always visible on mobile & desktop!) */}
              <svg
                aria-hidden="true"
                viewBox="0 0 400 80"
                preserveAspectRatio="none"
                className="pointer-events-none absolute bottom-0 left-0 h-16 sm:h-[72px] w-[200%] opacity-90 music-wave-track"
                style={{ animationDuration: `${6.5 + cardIdx * 1.4}s` }}
              >
                <path
                  d="M0 48 Q 25 18, 50 48 T 100 48 T 150 48 T 200 48 T 250 48 T 300 48 T 350 48 T 400 48 V80 H0 Z"
                  fill={card.waveFill}
                />
                <path
                  d="M0 48 Q 25 18, 50 48 T 100 48 T 150 48 T 200 48 T 250 48 T 300 48 T 350 48 T 400 48"
                  fill="none"
                  stroke={card.waveStroke}
                  strokeWidth="2.4"
                />
              </svg>

              {/* Row 1: Title + Pulsing AudioLines Icon */}
              <div className="relative z-10 flex items-start justify-between gap-2.5">
                <div className="min-w-0 space-y-1">
                  <span
                    className={cn(
                      'text-[11px] font-bold uppercase tracking-wider block truncate',
                      card.titleCls
                    )}
                  >
                    {card.title}
                  </span>
                  <div
                    className={cn(
                      'font-display text-2xl sm:text-3xl font-extrabold tabular-nums leading-tight',
                      card.valCls
                    )}
                  >
                    {card.value}
                  </div>
                </div>

                <div
                  className={cn(
                    'relative h-11 w-11 rounded-xl border flex items-center justify-center shrink-0',
                    card.iconBoxCls
                  )}
                >
                  <span className={cn('signal-ring', card.ringCls)} aria-hidden="true" />
                  <AudioLines className="relative z-10 h-5 w-5" />
                </div>
              </div>

              {/* Row 2: Subtitle + Always-Visible Animated Equalizer Bars (Mobile & Desktop!) */}
              <div className="relative z-10 flex items-end justify-between gap-3 pt-1">
                <span className={cn('text-[11px] font-medium leading-snug min-w-0', card.subCls)}>
                  {card.subtitle}
                </span>

                <div
                  className="flex items-end gap-[3px] h-7 shrink-0"
                  aria-hidden="true"
                >
                  {card.heights.map((pct, i) => (
                    <span
                      key={i}
                      style={{
                        height: `${Math.round((pct / 100) * 28)}px`,
                        animationDelay: `${((cardIdx * 3 + i) % 9) * 0.11}s`,
                        animationDuration: card.speed,
                      }}
                      className={cn('eq-bar w-[3.5px] rounded-full', card.barCls)}
                    />
                  ))}
                </div>
              </div>

              {/* Animated glowing signal line along card's bottom border */}
              <span className={cn('fin-border-sweep', card.sweepCls)} aria-hidden="true" />
            </Link>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
          {[
            {
              label: t('dash.incomeToday'),
              signalLabel: t('income.dailySignal'),
              value: income?.today ?? 0,
              accent: 'cal-text-green',
              cardCls: 'studio-card-emerald',
              halo: 'bg-[#00FF66]/20',
              waveFill: 'rgba(0,255,102,0.2)',
              waveStroke: 'rgba(0,255,102,0.7)',
              particleCls: 'dash-eq-green',
              barCls: 'bg-gradient-to-t from-[#003B20] to-[#00FF66]',
              series: dailySeries.map((d) => ({ v: d.income, title: `${d.label}: ${formatETB(d.income)}` })),
              max: maxDaily,
            },
            {
              label: t('dash.incomeWeek'),
              signalLabel: t('income.weeklySignal'),
              value: income?.thisWeek ?? 0,
              accent: 'text-orange-300',
              cardCls: 'studio-card-orange',
              halo: 'bg-orange-400/22',
              waveFill: 'rgba(249,115,22,0.2)',
              waveStroke: 'rgba(249,115,22,0.68)',
              particleCls: 'bg-orange-400 shadow-[0_0_8px_rgba(251,146,60,0.9)]',
              barCls: 'bg-gradient-to-t from-orange-600/85 to-amber-400',
              series: trend.map((d) => ({ v: d.income, title: `${formatDate(d.date)}: ${formatETB(d.income)}` })),
              max: maxTrend,
            },
            {
              label: t('dash.incomeMonth'),
              signalLabel: t('income.monthlySignal'),
              value: income?.thisMonth ?? 0,
              accent: 'cal-text-red',
              cardCls: 'studio-card-rose',
              halo: 'bg-[#FF1744]/22',
              waveFill: 'rgba(255,23,68,0.22)',
              waveStroke: 'rgba(255,23,68,0.76)',
              particleCls: 'dash-eq-red',
              barCls: 'bg-gradient-to-t from-[#3B000B] to-[#FF1744]',
              series: monthlySeries.slice(-10).map((d) => ({ v: d.income, title: `${d.label}: ${formatETB(d.income)}` })),
              max: maxMonthly,
            },
            {
              label: t('dash.netIncome'),
              signalLabel: t('income.netSignal'),
              value: income?.netIncome ?? 0,
              accent: (income?.netIncome ?? 0) >= 0 ? 'cal-text-green' : 'cal-text-red',
              cardCls: 'studio-card-teal',
              halo: 'bg-emerald-500/20',
              waveFill: 'rgba(20,184,166,0.18)',
              waveStroke: 'rgba(20,184,166,0.65)',
              particleCls: 'bg-teal-400 shadow-[0_0_8px_rgba(45,212,191,0.9)]',
              barCls: 'bg-gradient-to-t from-teal-600/85 to-[#00FF66]',
              series: trend.map((d) => ({ v: d.income, title: `${formatDate(d.date)}: ${formatETB(d.income)}` })),
              max: maxTrend,
            },
          ].map((kpi) => (
            <div
              key={kpi.label}
              className={cn(
                'relative rounded-2xl border p-5 flex flex-col justify-between gap-3 overflow-hidden transition-transform duration-300 hover:-translate-y-0.5',
                kpi.cardCls
              )}
            >
              <div
                aria-hidden="true"
                className={cn('pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full blur-2xl music-beat-halo', kpi.halo)}
              />
              <svg
                aria-hidden="true"
                viewBox="0 0 400 80"
                preserveAspectRatio="none"
                className="pointer-events-none absolute bottom-0 left-0 h-16 w-[200%] opacity-80 music-wave-track"
              >
                <path
                  d="M0 52 Q 25 22, 50 52 T 100 52 T 150 52 T 200 52 T 250 52 T 300 52 T 350 52 T 400 52 V80 H0 Z"
                  fill={kpi.waveFill}
                />
                <path
                  d="M0 52 Q 25 22, 50 52 T 100 52 T 150 52 T 200 52 T 250 52 T 300 52 T 350 52 T 400 52"
                  fill="none"
                  stroke={kpi.waveStroke}
                  strokeWidth="2"
                />
              </svg>
              <span aria-hidden="true" className={cn('pointer-events-none absolute right-14 top-6 h-1.5 w-1.5 rounded-full music-particle', kpi.particleCls)} />

              <div className="relative z-10 flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <span className="text-[11px] uppercase tracking-wider text-zinc-300/80 block truncate">
                    {kpi.label}
                  </span>
                  <div className={cn('mt-1.5 font-display text-2xl font-bold tabular-nums', kpi.accent)}>
                    {formatETB(kpi.value)}
                  </div>
                </div>
                <Wallet className={cn('h-4 w-4 shrink-0 opacity-90', kpi.accent)} />
              </div>

              <div className="relative z-10 flex items-end gap-1 h-11 pt-1" aria-label={kpi.signalLabel}>
                {(kpi.series.length ? kpi.series : Array.from({ length: 7 }, () => ({ v: 0, title: formatETB(0) }))).map((pt, i) => {
                  const pct = pt.v > 0 ? Math.max(22, Math.round((pt.v / kpi.max) * 100)) : 12;
                  return (
                    <span
                      key={i}
                      title={pt.title}
                      style={{ height: `${pct}%`, animationDelay: `${i * 0.1}s` }}
                      className={cn(
                        'flex-1 rounded-t-md transition-all duration-500',
                        pt.v > 0 ? cn(kpi.barCls, 'eq-bar shadow-sm') : 'bg-white/[0.09]'
                      )}
                    />
                  );
                })}
              </div>
              <div className="relative z-10 flex items-center justify-between text-[10px] text-zinc-400">
                <span className="truncate">{kpi.signalLabel}</span>
                <span className="font-mono opacity-80">ETB</span>
              </div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <DashboardIncomeGraph />

          <GlassCard className="p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h4 className="font-display text-sm font-semibold text-white">
                {t('dash.recentPayments')}
              </h4>
              <Link to="/payments" className="text-xs cal-text-green hover:underline">
                {t('common.view')}
              </Link>
            </div>
            {!overview?.recentTransactions?.length ? (
              <p className="text-sm text-zinc-400 py-6 text-center">{t('dash.noPaymentsYet')}</p>
            ) : (
              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {overview.recentTransactions.map((tx) => (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-white/10 studio-surface-subtle px-3.5 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-white truncate">{tx.artistName}</div>
                      <div className="text-zinc-400 truncate">
                        {formatDate(tx.paymentDate)} • {tx.paymentMethod}
                      </div>
                    </div>
                    <span className="font-mono font-bold cal-text-green shrink-0 tabular-nums">
                      +{formatETB(tx.amount)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </GlassCard>
        </div>
      </section>

      {/* 5. Dashboard Shortcuts (Below Today's Schedule, Acknowledged & Income) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {shortcuts.map((sc, idx) => {
          const Icon = sc.icon;
          const baseCls = cn(
            'group relative overflow-hidden rounded-2xl border px-3.5 py-3.5 flex items-center justify-between gap-2.5 min-h-[64px] transition-all duration-300 hover:-translate-y-0.5 active:scale-[0.98]',
            sc.cardCls
          );
          const inner = (
            <>
              <svg
                aria-hidden="true"
                viewBox="0 0 240 48"
                preserveAspectRatio="none"
                className="pointer-events-none absolute bottom-0 left-0 h-10 w-[200%] opacity-85 music-wave-track"
              >
                <path
                  d="M0 28 Q 20 10, 40 28 T 80 28 T 120 28 T 160 28 T 200 28 T 240 28 V48 H0 Z"
                  fill={sc.waveFill}
                />
              </svg>
              <div className="relative z-10 flex items-center gap-2 sm:gap-2.5 min-w-0">
                <div
                  className={cn(
                    'h-8 w-8 sm:h-9 sm:w-9 rounded-xl border flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:scale-105',
                    sc.iconCls
                  )}
                >
                  <Icon className="h-4 w-4" />
                </div>
                <span className={cn('text-xs sm:text-sm font-semibold leading-tight truncate', sc.textCls)}>
                  {sc.label}
                </span>
              </div>
              <div className="relative z-10 flex items-end gap-[3px] h-4 shrink-0" aria-hidden="true">
                {[0.6, 1, 0.72].map((scale, b) => (
                  <span
                    key={b}
                    style={{
                      height: `${Math.round(scale * 15)}px`,
                      animationDelay: `${(idx + b) * 0.12}s`,
                    }}
                    className={cn('eq-bar w-[3px] rounded-full', sc.eqCls)}
                  />
                ))}
              </div>
            </>
          );
          if (sc.onClick) {
            return (
              <button key={sc.label} type="button" onClick={sc.onClick} className={cn(baseCls, 'text-left')}>
                {inner}
              </button>
            );
          }
          return (
            <Link key={sc.label} to={sc.to!} className={baseCls}>
              {inner}
            </Link>
          );
        })}
      </div>

      {/* 6. Schedule Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {[
          {
            label: t('common.today'),
            value: counts?.todaySessions ?? '—',
            to: '/recording-queue',
            icon: Mic2,
            cardCls: 'studio-card-emerald',
            numCls: 'cal-text-green',
            iconCls: 'dash-icon-green',
            waveStroke: '#00FF66',
            waveFill: 'rgba(0,255,102,0.16)',
          },
          {
            label: t('dash.tomorrow'),
            value: counts?.tomorrowSessions ?? '—',
            to: '/recording-queue?tab=upcoming',
            icon: CalendarClock,
            cardCls: 'studio-card-cyan',
            numCls: 'text-cyan-300',
            iconCls: 'bg-cyan-500/18 border-cyan-400/40 text-cyan-300',
            waveStroke: 'rgba(6,182,212,0.65)',
            waveFill: 'rgba(6,182,212,0.16)',
          },
          {
            label: t('queue.next7Days'),
            value: counts?.upcomingSessions ?? '—',
            to: '/recording-queue?tab=upcoming',
            icon: CalendarDays,
            cardCls: 'studio-card-purple',
            numCls: 'text-purple-200',
            iconCls: 'bg-purple-500/18 border-purple-400/40 text-purple-300',
            waveStroke: 'rgba(168,85,247,0.65)',
            waveFill: 'rgba(168,85,247,0.16)',
          },
          {
            label: t('dash.overdue'),
            value: counts?.overdueSessions ?? '—',
            to: '/recording-queue?tab=missed',
            icon: AlertTriangle,
            cardCls: 'studio-card-amber',
            numCls: 'text-amber-300',
            iconCls: 'bg-amber-500/20 border-amber-400/45 text-amber-300',
            waveStroke: 'rgba(245,158,11,0.65)',
            waveFill: 'rgba(245,158,11,0.16)',
          },
          {
            label: t('dash.urgent'),
            value: counts?.urgentCount ?? '—',
            to: '/recording-queue?tab=urgent',
            icon: Flame,
            cardCls: 'studio-card-rose',
            numCls: 'cal-text-red',
            iconCls: 'dash-icon-red',
            waveStroke: '#FF1744',
            waveFill: 'rgba(255,23,68,0.18)',
            spanClass: 'col-span-2 sm:col-span-1',
          },
        ].map((card) => {
          const CardIcon = card.icon;
          return (
            <Link key={card.label} to={card.to} className={cn('block group', card.spanClass)}>
              <div
                className={cn(
                  'relative overflow-hidden rounded-2xl border p-4 flex items-center justify-between gap-2 transition-all duration-300 group-hover:-translate-y-0.5 active:scale-[0.98]',
                  card.cardCls
                )}
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 240 50"
                  preserveAspectRatio="none"
                  className="pointer-events-none absolute bottom-0 left-0 h-11 sm:h-12 w-[200%] opacity-85 music-wave-track"
                >
                  <path
                    d="M0 30 Q 20 10, 40 30 T 80 30 T 120 30 T 160 30 T 200 30 T 240 30 V50 H0 Z"
                    fill={card.waveFill}
                  />
                  <path
                    d="M0 30 Q 20 10, 40 30 T 80 30 T 120 30 T 160 30 T 200 30 T 240 30"
                    fill="none"
                    stroke={card.waveStroke}
                    strokeWidth="2"
                  />
                </svg>

                <div className="relative z-10 min-w-0">
                  <div className="text-[11px] uppercase tracking-wider text-zinc-300/80 truncate">
                    {card.label}
                  </div>
                  <div className={cn('mt-1 font-display text-2xl sm:text-3xl font-bold tabular-nums', card.numCls)}>
                    {card.value}
                  </div>
                </div>

                <div className="relative z-10 flex flex-col items-end gap-1.5 shrink-0">
                  <div className={cn('h-10 w-10 rounded-xl border flex items-center justify-center transition-transform duration-300 group-hover:scale-105', card.iconCls)}>
                    <CardIcon className="h-4 w-4 sm:h-5 sm:w-5" />
                  </div>
                  <div className="flex items-end gap-[2px] h-2.5" aria-hidden="true">
                    {[0.6, 1, 0.72].map((s, b) => (
                      <span
                        key={b}
                        style={{
                          height: `${Math.round(s * 10)}px`,
                          backgroundColor: card.waveStroke,
                          animationDelay: `${b * 0.14}s`,
                        }}
                        className="eq-bar w-[2.5px] rounded-full"
                      />
                    ))}
                  </div>
                </div>
              </div>
            </Link>
          );
        })}
      </div>

      <QuickArtistModal
        open={quickOpen}
        onClose={() => setQuickOpen(false)}
        onSuccess={(msg) => {
          setFeedback(msg);
          window.dispatchEvent(new Event('adibrass:payments-updated'));
          loadOverview();
        }}
      />
    </div>
  );
};
