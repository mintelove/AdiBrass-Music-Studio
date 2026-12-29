import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useSearchParams } from 'react-router-dom';
import { PopupLink } from '../components/PopupLink';
import {
  AlertCircle,
  AlertTriangle,
  Ban,
  CalendarClock,
  CalendarDays,
  CalendarPlus,
  CalendarRange,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock3,
  Copy,
  Eye,
  Loader2,
  Mic2,
  PhoneCall,
  RefreshCw,
  Search,
  Trash2,
  Wallet,
  X,
  Zap,
} from 'lucide-react';
import { GlassCard } from '../components/GlassCard';
import { StatusBadge } from '../components/StatusBadge';
import { DualCalendarToggle } from '../components/DualCalendarToggle';
import { DualDatePicker } from '../components/DualDatePicker';
import { ScheduleAppointmentPopup } from '../components/ScheduleAppointmentPopup';
import { appointmentService } from '../services/appointmentService';
import { usePreferences } from '../contexts/PreferencesContext';
import { useFeedback } from '../contexts/FeedbackContext';
import { ApiError } from '../services/api';
import {
  ETHIOPIAN_MONTHS,
  GREGORIAN_MONTHS,
  ethiopianToGregorian,
  getAddisAbabaTodayStr,
  getEthiopianDaysInMonth,
  gregorianToEthiopian,
  parseDateStr,
  toDateStr,
} from '../utils/ethiopianCalendar';
import { formatETB } from '../utils/money';
import type {
  Appointment,
  AppointmentStatus,
  QueueSummaryCounts,
} from '../types/appointment';
import { cn } from '../utils/cn';

type QueueMode = 'daily' | 'weekly' | 'monthly' | 'custom';
type SummaryFilter = '' | 'today' | 'upcoming' | 'urgent' | 'overdue' | 'completed' | 'cancelled';

function addDays(dateStr: string, days: number): string {
  const { year, month, day } = parseDateStr(dateStr);
  const dt = new Date(Date.UTC(year, month - 1, day + days));
  return dt.toISOString().slice(0, 10);
}

function getWeekBounds(anchorDate: string): { start: string; end: string } {
  const { year, month, day } = parseDateStr(anchorDate);
  const dow = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  const offsetToMon = dow === 0 ? -6 : 1 - dow;
  const start = addDays(anchorDate, offsetToMon);
  return { start, end: addDays(start, 6) };
}

function daysInGregMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

const SignalBars: React.FC<{ urgent: boolean; count?: number; maxH?: number }> = ({
  urgent,
  count = 5,
  maxH = 18,
}) => {
  const heights = [0.45, 0.9, 0.62, 1, 0.72, 0.55];
  return (
    <span className="inline-flex items-end gap-[2.5px] shrink-0" style={{ height: `${maxH}px` }} aria-hidden="true">
      {Array.from({ length: count }).map((_, i) => (
        <span
          key={i}
          style={{
            height: `${Math.max(5, Math.round(heights[i % heights.length] * maxH))}px`,
            animationDelay: `${i * 0.11}s`,
            animationDuration: urgent ? '0.8s' : '1.15s',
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

export const DailyQueuePage: React.FC = () => {
  const { t, calendarMode, language, formatDate, formatTime } = usePreferences();
  const { showSuccess } = useFeedback();
  const [searchParams, setSearchParams] = useSearchParams();

  const todayStr = useMemo(() => getAddisAbabaTodayStr(), []);
  const todayGreg = useMemo(() => parseDateStr(todayStr), [todayStr]);
  const todayEth = useMemo(
    () => gregorianToEthiopian(todayGreg.year, todayGreg.month, todayGreg.day),
    [todayGreg]
  );

  // Queue mode + Summary quick filter
  const initialTab = searchParams.get('tab');
  const initialSummary: SummaryFilter =
    initialTab === 'upcoming' ||
    initialTab === 'urgent' ||
    initialTab === 'missed' ||
    initialTab === 'overdue' ||
    initialTab === 'completed' ||
    initialTab === 'cancelled'
      ? initialTab === 'missed'
        ? 'overdue'
        : initialTab
      : '';

  const [queueMode, setQueueMode] = useState<QueueMode>('daily');
  const [summaryFilter, setSummaryFilter] = useState<SummaryFilter>(initialSummary);
  const [showCancelledInRange, setShowCancelledInRange] = useState(false);

  // Date navigation state for each queue
  const [dailyDate, setDailyDate] = useState<string>(todayStr);
  const [weeklyAnchor, setWeeklyAnchor] = useState<string>(todayStr);
  const [monthPickYear, setMonthPickYear] = useState<number>(
    calendarMode === 'ethiopian' ? todayEth.year : todayGreg.year
  );
  const [monthPickMonth, setMonthPickMonth] = useState<number>(
    calendarMode === 'ethiopian' ? todayEth.month : todayGreg.month
  );
  const [customMode, setCustomMode] = useState<'single' | 'range'>('range');
  const [customFrom, setCustomFrom] = useState<string>(todayStr);
  const [customTo, setCustomTo] = useState<string>(addDays(todayStr, 7));

  // Sync month/year picker smoothly when calendar mode toggles
  useEffect(() => {
    if (calendarMode === 'ethiopian') {
      setMonthPickYear(todayEth.year);
      setMonthPickMonth(todayEth.month);
    } else {
      setMonthPickYear(todayGreg.year);
      setMonthPickMonth(todayGreg.month);
    }
  }, [calendarMode, todayEth.year, todayEth.month, todayGreg.year, todayGreg.month]);

  // Search filter
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(searchInput.trim()), 200);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  // Data state
  const [items, setItems] = useState<Appointment[]>([]);
  const [summary, setSummary] = useState<QueueSummaryCounts>({
    today: 0,
    upcoming: 0,
    urgent: 0,
    overdue: 0,
    completed: 0,
    cancelled: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [expandedCards, setExpandedCards] = useState<Record<string, boolean>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  // Reschedule popup state (reuses existing ScheduleAppointmentPopup)
  const [rescheduleTarget, setRescheduleTarget] = useState<Appointment | null>(null);

  // Cancel confirmation modal state
  const [cancelTarget, setCancelTarget] = useState<Appointment | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelling, setCancelling] = useState(false);

  // Compute active date range strictly following EC / GC calendar mode
  const activeRange = useMemo(() => {
    if (summaryFilter === 'today') {
      return { fromDate: todayStr, toDate: todayStr };
    }
    if (summaryFilter === 'upcoming') {
      return { fromDate: todayStr, toDate: '' };
    }
    if (summaryFilter === 'urgent' || summaryFilter === 'overdue' || summaryFilter === 'completed' || summaryFilter === 'cancelled') {
      return { fromDate: '', toDate: '' };
    }

    if (queueMode === 'daily') {
      return { fromDate: dailyDate, toDate: dailyDate };
    }
    if (queueMode === 'weekly') {
      const wb = getWeekBounds(weeklyAnchor);
      return { fromDate: wb.start, toDate: wb.end };
    }
    if (queueMode === 'monthly') {
      if (calendarMode === 'ethiopian') {
        const safeM = Math.min(13, Math.max(1, monthPickMonth));
        const start = toDateStr(ethiopianToGregorian(monthPickYear, safeM, 1));
        const end = toDateStr(
          ethiopianToGregorian(monthPickYear, safeM, getEthiopianDaysInMonth(monthPickYear, safeM))
        );
        return { fromDate: start, toDate: end };
      }
      const safeM = Math.min(12, Math.max(1, monthPickMonth));
      const start = `${monthPickYear}-${String(safeM).padStart(2, '0')}-01`;
      const end = `${monthPickYear}-${String(safeM).padStart(2, '0')}-${String(
        daysInGregMonth(monthPickYear, safeM)
      ).padStart(2, '0')}`;
      return { fromDate: start, toDate: end };
    }
    // custom
    if (customMode === 'single') {
      return { fromDate: customFrom, toDate: customFrom };
    }
    const a = customFrom <= customTo ? customFrom : customTo;
    const b = customFrom <= customTo ? customTo : customFrom;
    return { fromDate: a, toDate: b };
  }, [
    summaryFilter,
    queueMode,
    dailyDate,
    weeklyAnchor,
    monthPickYear,
    monthPickMonth,
    calendarMode,
    customMode,
    customFrom,
    customTo,
    todayStr,
  ]);

  const loadQueue = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await appointmentService.list({
        limit: 200,
        fromDate: activeRange.fromDate || undefined,
        toDate: activeRange.toDate || undefined,
        priority: summaryFilter === 'urgent' ? 'Urgent' : undefined,
        appointmentStatus:
          summaryFilter === 'completed'
            ? 'Recording Completed'
            : summaryFilter === 'cancelled'
            ? 'Cancelled'
            : undefined,
        search: debouncedSearch || undefined,
        includeSummary: 'true',
        sort: summaryFilter === 'completed' || summaryFilter === 'cancelled' ? 'latest' : 'soonest',
      });

      if (res.summary) setSummary(res.summary);

      const nowMs = Date.now();
      let filtered = res.items;

      if (summaryFilter === 'upcoming') {
        filtered = filtered.filter((a) =>
          ['Scheduled', 'Confirmed', 'Artist Arrived', 'Rescheduled'].includes(a.appointmentStatus)
        );
      } else if (summaryFilter === 'urgent') {
        filtered = filtered.filter(
          (a) => !['Cancelled', 'No Show', 'Recording Completed'].includes(a.appointmentStatus)
        );
      } else if (summaryFilter === 'overdue') {
        filtered = filtered.filter(
          (a) =>
            new Date(a.endDateTime).getTime() < nowMs &&
            ['Scheduled', 'Confirmed', 'Rescheduled', 'Artist Arrived'].includes(a.appointmentStatus)
        );
      } else if (summaryFilter === 'today') {
        filtered = filtered.filter((a) => a.appointmentStatus !== 'Cancelled');
      } else if (!summaryFilter && !showCancelledInRange) {
        // Hide cancelled items from active queue views while keeping them accessible via Cancelled card or toggle
        filtered = filtered.filter((a) => a.appointmentStatus !== 'Cancelled');
      }

      setItems(filtered);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('schedPage.loadError'));
    } finally {
      setLoading(false);
    }
  }, [activeRange, summaryFilter, debouncedSearch, showCancelledInRange, t]);

  useEffect(() => {
    void loadQueue();
  }, [loadQueue]);

  useEffect(() => {
    const onUpdated = () => void loadQueue();
    window.addEventListener('adibrass:appointments-updated', onUpdated);
    return () => window.removeEventListener('adibrass:appointments-updated', onUpdated);
  }, [loadQueue]);

  const handleStatusChange = async (aptId: string, status: AppointmentStatus) => {
    setBusyId(aptId);
    setError(null);
    setFeedback(null);
    try {
      const res = await appointmentService.updateStatus(aptId, status);
      setFeedback(res.message);
      if (status === 'Recording Completed') {
        showSuccess('success.recordingCompleted');
      }
      window.dispatchEvent(new Event('adibrass:appointments-updated'));
      await loadQueue();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('schedPage.actionError'));
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmCancel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancelTarget) return;
    setCancelling(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await appointmentService.cancel(
        cancelTarget.appointmentId,
        cancelReason.trim() || 'Cancelled by admin'
      );
      setFeedback(res.message);
      setCancelTarget(null);
      setCancelReason('');
      window.dispatchEvent(new Event('adibrass:appointments-updated'));
      await loadQueue();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('schedPage.actionError'));
    } finally {
      setCancelling(false);
    }
  };

  const handleCopyPhone = async (id: string, phone: string) => {
    try {
      await navigator.clipboard.writeText(phone);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // ignore clipboard errors
    }
  };

  const selectQueueMode = (mode: QueueMode) => {
    setQueueMode(mode);
    setSummaryFilter('');
    setSearchParams({});
  };

  const selectSummaryFilter = (sf: SummaryFilter) => {
    const next = summaryFilter === sf ? '' : sf;
    setSummaryFilter(next);
    setSearchParams(next ? { tab: next } : {});
  };

  const stepMonth = (delta: number) => {
    const maxM = calendarMode === 'ethiopian' ? 13 : 12;
    let m = monthPickMonth + delta;
    let y = monthPickYear;
    if (m < 1) {
      m = maxM;
      y -= 1;
    } else if (m > maxM) {
      m = 1;
      y += 1;
    }
    setMonthPickMonth(m);
    setMonthPickYear(y);
  };

  const months =
    calendarMode === 'ethiopian' ? ETHIOPIAN_MONTHS[language] : GREGORIAN_MONTHS[language];
  const baseYear = calendarMode === 'ethiopian' ? todayEth.year : todayGreg.year;
  const yearOptions = Array.from({ length: 12 }, (_, i) => baseYear - 5 + i);

  const summaryCards: Array<{
    id: Exclude<SummaryFilter, ''>;
    label: string;
    count: number;
    cardCls: string;
    valCls: string;
    waveStroke: string;
    waveFill: string;
    icon: React.ElementType;
  }> = [
    {
      id: 'today',
      label: t('schedPage.sumToday'),
      count: summary.today,
      cardCls: 'studio-card-emerald border-[#00FF66]/45',
      valCls: 'text-[#00FF66]',
      waveStroke: '#00FF66',
      waveFill: 'rgba(0,255,102,0.18)',
      icon: Mic2,
    },
    {
      id: 'upcoming',
      label: t('schedPage.sumUpcoming'),
      count: summary.upcoming,
      cardCls: 'studio-card-cyan border-cyan-400/40',
      valCls: 'text-cyan-300',
      waveStroke: '#22d3ee',
      waveFill: 'rgba(34,211,238,0.16)',
      icon: CalendarClock,
    },
    {
      id: 'urgent',
      label: t('schedPage.sumUrgent'),
      count: summary.urgent,
      cardCls: 'studio-card-rose border-[#FF3B30]/55',
      valCls: 'text-[#FF5B45]',
      waveStroke: '#FF3B30',
      waveFill: 'rgba(255,59,48,0.22)',
      icon: Zap,
    },
    {
      id: 'overdue',
      label: t('schedPage.sumOverdue'),
      count: summary.overdue,
      cardCls: 'studio-card-amber border-amber-400/45',
      valCls: 'text-amber-300',
      waveStroke: '#f59e0b',
      waveFill: 'rgba(245,158,11,0.18)',
      icon: AlertTriangle,
    },
    {
      id: 'completed',
      label: t('schedPage.sumCompleted'),
      count: summary.completed,
      cardCls: 'studio-card-teal border-teal-400/40',
      valCls: 'text-teal-300',
      waveStroke: '#2dd4bf',
      waveFill: 'rgba(45,212,191,0.16)',
      icon: CheckCircle2,
    },
    {
      id: 'cancelled',
      label: t('schedPage.sumCancelled'),
      count: summary.cancelled,
      cardCls: 'border-zinc-500/35 bg-zinc-900/55',
      valCls: 'text-zinc-300',
      waveStroke: '#94a3b8',
      waveFill: 'rgba(148,163,184,0.12)',
      icon: Ban,
    },
  ];

  const activeRangeLabel = summaryFilter
    ? t(`schedPage.sum${summaryFilter.charAt(0).toUpperCase()}${summaryFilter.slice(1)}`)
    : activeRange.fromDate && activeRange.toDate
    ? activeRange.fromDate === activeRange.toDate
      ? formatDate(activeRange.fromDate)
      : `${formatDate(activeRange.fromDate)} → ${formatDate(activeRange.toDate)}`
    : '';

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3.5">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
            {t('queue.title')}
          </h2>
          <p className="mt-0.5 text-xs sm:text-sm text-zinc-400">
            {formatDate(todayStr)} • Africa/Addis_Ababa
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <DualCalendarToggle />
          <PopupLink
            to="/appointments/new"
            className="cta-register-neon inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-extrabold min-h-[42px]"
          >
            <CalendarPlus className="h-4 w-4" />
            <span>{t('workflow.scheduleNew')}</span>
          </PopupLink>
        </div>
      </div>

      {/* 1. Six Animated Queue Summary Cards (Click to filter!) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-2.5">
        {summaryCards.map((card) => {
          const Icon = card.icon;
          const active = summaryFilter === card.id;
          return (
            <button
              key={card.id}
              type="button"
              data-testid={`queue-summary-${card.id}`}
              onClick={() => selectSummaryFilter(card.id)}
              className={cn(
                'relative overflow-hidden rounded-2xl border p-3.5 text-left transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.98]',
                card.cardCls,
                active && 'ring-2 ring-white/80 shadow-[0_0_24px_rgba(255,255,255,0.22)]'
              )}
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 200 40"
                preserveAspectRatio="none"
                className="pointer-events-none absolute bottom-0 left-0 h-9 w-[200%] opacity-85 music-wave-track"
              >
                <path
                  d="M0 24 Q 20 8, 40 24 T 80 24 T 120 24 T 160 24 T 200 24 V40 H0 Z"
                  fill={card.waveFill}
                />
                <path
                  d="M0 24 Q 20 8, 40 24 T 80 24 T 120 24 T 160 24 T 200 24"
                  fill="none"
                  stroke={card.waveStroke}
                  strokeWidth="1.8"
                />
              </svg>

              <div className="relative z-10 flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-300 truncate">
                    {card.label}
                  </div>
                  <div className={cn('mt-1 font-display text-2xl font-extrabold tabular-nums', card.valCls)}>
                    {card.count}
                  </div>
                </div>
                <Icon className={cn('h-4 w-4 shrink-0', card.valCls)} />
              </div>
            </button>
          );
        })}
      </div>

      {/* 2. Queue Selection Toolbar (Daily / Weekly / Monthly / Custom + Date Navigation) */}
      <GlassCard className="p-4 space-y-3 border border-white/10">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'daily', label: t('schedPage.dailyQueue'), icon: Clock3 },
                { id: 'weekly', label: t('schedPage.weeklyQueue'), icon: CalendarDays },
                { id: 'monthly', label: t('schedPage.monthlyQueue'), icon: CalendarRange },
                { id: 'custom', label: t('schedPage.customQueue'), icon: CalendarClock },
              ] as const
            ).map((q) => {
              const Icon = q.icon;
              const isSelected = !summaryFilter && queueMode === q.id;
              return (
                <button
                  key={q.id}
                  type="button"
                  data-testid={`queue-mode-${q.id}`}
                  onClick={() => selectQueueMode(q.id)}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold border transition-all min-h-[38px]',
                    isSelected
                      ? 'bg-[#00FF66]/20 text-[#7DFFAD] border-[#00FF66]/65 shadow-[0_0_16px_rgba(0,255,102,0.22)]'
                      : 'studio-surface-subtle text-zinc-300 hover:text-white'
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{q.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="rounded-full border border-[#00FF66]/35 bg-[#003B20]/45 px-3 py-1 font-mono text-[#7DFFAD]">
              {activeRangeLabel}
            </span>
            <span className="text-zinc-400">
              {items.length} {t('schedPage.recordsCount')}
            </span>
            <button
              type="button"
              onClick={() => void loadQueue()}
              className="studio-btn-ghost py-1.5 px-2.5 min-h-[34px]"
              aria-label={t('dash.refresh')}
            >
              <RefreshCw className={cn('h-3.5 w-3.5', loading && 'animate-spin')} />
            </button>
          </div>
        </div>

        {/* Dynamic Date Navigation per Queue Mode */}
        {!summaryFilter && queueMode === 'daily' && (
          <div className="flex flex-col sm:flex-row sm:items-end gap-2.5 pt-2 border-t border-white/10">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setDailyDate((d) => addDays(d, -1))}
                className="studio-btn-ghost px-3 py-2 min-h-[40px]"
                aria-label="Previous day"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setDailyDate(todayStr)}
                className="studio-btn-ghost px-3 py-2 text-xs font-semibold min-h-[40px]"
              >
                {t('common.today')}
              </button>
              <button
                type="button"
                onClick={() => setDailyDate((d) => addDays(d, 1))}
                className="studio-btn-ghost px-3 py-2 min-h-[40px]"
                aria-label="Next day"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 max-w-sm">
              <DualDatePicker
                value={dailyDate}
                onChange={setDailyDate}
                label={t('schedPage.selectDay')}
                required={false}
              />
            </div>
          </div>
        )}

        {!summaryFilter && queueMode === 'weekly' && (
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/10">
            <button
              type="button"
              onClick={() => setWeeklyAnchor((d) => addDays(d, -7))}
              className="studio-btn-ghost px-3 py-2 text-xs min-h-[38px]"
            >
              <ChevronLeft className="h-4 w-4" />
              <span>{t('schedPage.prevWeek')}</span>
            </button>
            <button
              type="button"
              onClick={() => setWeeklyAnchor(todayStr)}
              className="studio-btn-ghost px-3 py-2 text-xs font-semibold min-h-[38px]"
            >
              {t('filter.thisWeek')}
            </button>
            <button
              type="button"
              onClick={() => setWeeklyAnchor((d) => addDays(d, 7))}
              className="studio-btn-ghost px-3 py-2 text-xs min-h-[38px]"
            >
              <span>{t('schedPage.nextWeek')}</span>
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}

        {!summaryFilter && queueMode === 'monthly' && (
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/10">
            <button
              type="button"
              onClick={() => stepMonth(-1)}
              className="studio-btn-ghost px-2.5 py-2 min-h-[38px]"
              aria-label="Previous month"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <select
              value={monthPickMonth}
              onChange={(e) => setMonthPickMonth(Number(e.target.value))}
              className="studio-input py-2 text-xs min-h-[38px] w-40"
              aria-label={t('filter.monthLabel')}
            >
              {months.map((mName, idx) => (
                <option key={mName} value={idx + 1}>
                  {mName}
                </option>
              ))}
            </select>
            <select
              value={monthPickYear}
              onChange={(e) => setMonthPickYear(Number(e.target.value))}
              className="studio-input py-2 text-xs min-h-[38px] w-28"
              aria-label={t('filter.yearLabel')}
            >
              {yearOptions.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => stepMonth(1)}
              className="studio-btn-ghost px-2.5 py-2 min-h-[38px]"
              aria-label="Next month"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                if (calendarMode === 'ethiopian') {
                  setMonthPickYear(todayEth.year);
                  setMonthPickMonth(todayEth.month);
                } else {
                  setMonthPickYear(todayGreg.year);
                  setMonthPickMonth(todayGreg.month);
                }
              }}
              className="studio-btn-ghost px-3 py-2 text-xs font-semibold min-h-[38px]"
            >
              {t('filter.thisMonth')}
            </button>
          </div>
        )}

        {!summaryFilter && queueMode === 'custom' && (
          <div className="space-y-2.5 pt-2 border-t border-white/10">
            <div className="inline-flex rounded-xl border border-white/10 bg-black/30 p-0.5">
              {(['single', 'range'] as const).map((cm) => (
                <button
                  key={cm}
                  type="button"
                  onClick={() => setCustomMode(cm)}
                  className={cn(
                    'rounded-lg px-3 py-1.5 text-xs font-semibold transition-all',
                    customMode === cm ? 'bg-[#00FF66]/20 text-[#7DFFAD]' : 'text-zinc-400'
                  )}
                >
                  {cm === 'single' ? t('filter.singleDate') : t('filter.customRange')}
                </button>
              ))}
            </div>

            {customMode === 'single' ? (
              <div className="max-w-sm">
                <DualDatePicker
                  value={customFrom}
                  onChange={(d) => {
                    setCustomFrom(d);
                    setCustomTo(d);
                  }}
                  label={t('filter.singleDate')}
                  required={false}
                />
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <DualDatePicker
                  value={customFrom}
                  onChange={(d) => {
                    setCustomFrom(d);
                    if (customTo < d) setCustomTo(d);
                  }}
                  label={t('filter.startDate')}
                  required={false}
                />
                <DualDatePicker
                  value={customTo}
                  onChange={(d) => {
                    setCustomTo(d);
                    if (customFrom > d) setCustomFrom(d);
                  }}
                  label={t('filter.endDate')}
                  required={false}
                />
              </div>
            )}
          </div>
        )}

        {/* Search Field Inside Queue Toolbar + Show Cancelled toggle */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 pt-2 border-t border-white/10">
          <div className="global-search-shell flex items-center px-3 min-h-[42px] flex-1 min-w-0">
            <Search className="h-4 w-4 text-rose-400 shrink-0 mr-2" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder={t('schedPage.searchPlaceholder')}
              className="w-full bg-transparent text-xs sm:text-sm text-white placeholder:text-zinc-500 focus:outline-none py-1.5"
              aria-label={t('schedPage.searchPlaceholder')}
              data-testid="queue-search-input"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => setSearchInput('')}
                className="text-zinc-400 hover:text-white p-1"
                aria-label={t('common.clear')}
              >
                <X className="h-4 w-4" />
              </button>
            )}
            <span className="global-search-line" aria-hidden="true" />
          </div>

          {!summaryFilter && (
            <label className="inline-flex items-center gap-2 text-xs text-zinc-300 cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={showCancelledInRange}
                onChange={(e) => setShowCancelledInRange(e.target.checked)}
                className="accent-rose-500 h-4 w-4"
              />
              <span>{t('schedPage.showCancelled')}</span>
            </label>
          )}
        </div>
      </GlassCard>

      {feedback && (
        <div className="rounded-xl border border-[#00FF66]/45 bg-[#003B20]/55 px-4 py-2.5 text-xs sm:text-sm text-[#b7ffcf] flex items-center justify-between gap-2">
          <span>{feedback}</span>
          <button type="button" onClick={() => setFeedback(null)}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/12 px-4 py-2.5 text-xs sm:text-sm text-rose-200 flex items-start gap-2">
          <AlertCircle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* 3. Animated Musical Schedule Cards */}
      {loading ? (
        <GlassCard className="p-14 flex flex-col items-center justify-center gap-3 text-zinc-400">
          <Loader2 className="h-7 w-7 animate-spin text-[#00FF66]" />
          <span className="text-sm">{t('common.loading')}</span>
        </GlassCard>
      ) : items.length === 0 ? (
        <GlassCard className="p-12 text-center space-y-3">
          <Clock3 className="mx-auto h-10 w-10 text-[#00FF66]/45" />
          <p className="font-display text-base font-semibold text-white">
            {t('calendar.noSessions')}
          </p>
          <p className="text-xs text-zinc-400">{activeRangeLabel}</p>
        </GlassCard>
      ) : (
        <div className="space-y-3">
          {items.map((apt) => {
            const isUrgent = apt.priority === 'Urgent';
            const isCancelled = apt.appointmentStatus === 'Cancelled';
            const isCompleted = apt.appointmentStatus === 'Recording Completed';
            const isExpanded = Boolean(expandedCards[apt.id]);
            const telHref = `tel:${apt.artistPhoneSnapshot.replace(/[^\d+]/g, '')}`;
            const hasRemaining = typeof apt.remainingBalance === 'number' && apt.remainingBalance > 0;

            return (
              <div
                key={apt.id}
                data-testid={`schedule-card-${apt.appointmentId}`}
                data-urgency={isUrgent ? 'urgent' : 'normal'}
                className={cn(
                  'group relative overflow-hidden rounded-2xl border p-4 sm:p-5 transition-all duration-300',
                  isCancelled
                    ? 'border-zinc-600/45 bg-zinc-900/55 opacity-80'
                    : isUrgent
                    ? 'dash-signal-urgent'
                    : 'dash-signal-normal'
                )}
              >
                {/* Flowing Internal Musical Wave */}
                {!isCancelled && (
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 600 64"
                    preserveAspectRatio="none"
                    className="pointer-events-none absolute bottom-0 left-0 h-14 w-[200%] opacity-30 music-wave-track"
                  >
                    <path
                      d="M0 38 Q 38 10, 75 38 T 150 38 T 225 38 T 300 38 T 375 38 T 450 38 T 525 38 T 600 38 V64 H0 Z"
                      fill={isUrgent ? 'rgba(255,59,48,0.5)' : 'rgba(0,255,102,0.42)'}
                    />
                  </svg>
                )}

                <div className="relative z-10 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
                  {/* Left: Date/Time Signal Block + Complete Artist Metadata */}
                  <div className="flex flex-col sm:flex-row sm:items-start gap-3.5 min-w-0 flex-1">
                    <div
                      className={cn(
                        'rounded-xl border px-3.5 py-2.5 text-center shrink-0 sm:min-w-[148px]',
                        isCancelled
                          ? 'border-zinc-600/45 bg-black/35'
                          : isUrgent
                          ? 'bg-[#35100B]/85 border-[#FF3B30]/75'
                          : 'bg-[#052D17]/85 border-[#00FF66]/70'
                      )}
                    >
                      <div className="flex items-center justify-center gap-1.5 mb-1">
                        {isUrgent ? (
                          <Zap className="h-3.5 w-3.5 text-[#FF5B45]" />
                        ) : (
                          <Mic2 className="h-3.5 w-3.5 text-[#00FF66]" />
                        )}
                        <span
                          className={cn(
                            'text-[10px] font-extrabold uppercase tracking-wider',
                            isCancelled ? 'text-zinc-400' : isUrgent ? 'text-[#FF5B45]' : 'text-[#00FF66]'
                          )}
                        >
                          {apt.priority}
                        </span>
                      </div>
                      <div className="text-xs font-semibold text-white whitespace-nowrap">
                        {formatDate(apt.appointmentDate)}
                      </div>
                      <div className="font-mono text-[11px] font-bold text-zinc-200 tabular-nums mt-0.5">
                        {formatTime(apt.startTime)} – {formatTime(apt.endTime)}
                      </div>
                      {!isCancelled && (
                        <div className="mt-1.5 flex justify-center">
                          <SignalBars urgent={isUrgent} count={5} maxH={14} />
                        </div>
                      )}
                    </div>

                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <PopupLink
                          to={`/artists/${apt.artistId}`}
                          className="font-display text-base sm:text-lg font-bold text-white hover:underline truncate"
                        >
                          {apt.artistNameSnapshot}
                        </PopupLink>
                        <StatusBadge value={apt.appointmentStatus} />
                        <StatusBadge value={apt.projectType} />
                        {apt.paymentStatus && <StatusBadge value={apt.paymentStatus} />}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-200">
                        <span className="font-mono text-zinc-300">{apt.artistId}</span>
                        <span className="font-mono">{apt.artistPhoneSnapshot}</span>
                        <span>{apt.genreName}</span>
                        {apt.projectNameSnapshot && (
                          <span className="text-zinc-300 truncate">{apt.projectNameSnapshot}</span>
                        )}
                        {hasRemaining && (
                          <span className="inline-flex items-center gap-1 rounded-md border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 text-[11px] font-bold text-amber-300 tabular-nums">
                            <Wallet className="h-3 w-3" />
                            <span>{t('artists.colBalance')}: {formatETB(apt.remainingBalance!)}</span>
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Right: Functional Action Buttons */}
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    {apt.artistPhoneSnapshot && (
                      <>
                        <a
                          href={telHref}
                          className="studio-btn-ghost px-2.5 py-2 min-h-[38px]"
                          title={t('workflow.callArtist')}
                        >
                          <PhoneCall className="h-3.5 w-3.5 text-[#00FF66]" />
                        </a>
                        <button
                          type="button"
                          onClick={() => void handleCopyPhone(apt.id, apt.artistPhoneSnapshot)}
                          className="studio-btn-ghost px-2.5 py-2 min-h-[38px]"
                          title={t('workflow.copyPhone')}
                        >
                          {copiedId === apt.id ? (
                            <Check className="h-3.5 w-3.5 text-[#00FF66]" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </>
                    )}

                    <PopupLink
                      to={`/appointments/${apt.appointmentId}`}
                      className="studio-btn-ghost px-3 py-2 text-xs min-h-[38px]"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      <span>{t('schedPage.viewDetails')}</span>
                    </PopupLink>

                    {!isCancelled && !isCompleted && (
                      <>
                        <button
                          type="button"
                          disabled={busyId === apt.appointmentId}
                          onClick={() => setRescheduleTarget(apt)}
                          className="studio-btn-ghost px-3 py-2 text-xs min-h-[38px] border-cyan-400/35 text-cyan-200 hover:bg-cyan-500/15"
                        >
                          <CalendarClock className="h-3.5 w-3.5" />
                          <span>{t('schedule.rescheduleBtn')}</span>
                        </button>

                        <button
                          type="button"
                          disabled={busyId === apt.appointmentId}
                          onClick={() => void handleStatusChange(apt.appointmentId, 'Recording Completed')}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-[#00FF66] hover:bg-[#33ff85] text-[#03150a] px-3 py-2 text-xs font-extrabold min-h-[38px] shadow-[0_0_16px_rgba(0,255,102,0.3)]"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>{t('schedPage.markCompleted')}</span>
                        </button>

                        <button
                          type="button"
                          disabled={busyId === apt.appointmentId}
                          onClick={() => {
                            setCancelTarget(apt);
                            setCancelReason('');
                          }}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/45 bg-rose-500/15 hover:bg-rose-500/25 text-rose-200 px-3 py-2 text-xs font-bold min-h-[38px]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>{t('schedPage.cancelBtn')}</span>
                        </button>
                      </>
                    )}

                    <button
                      type="button"
                      onClick={() =>
                        setExpandedCards((prev) => ({ ...prev, [apt.id]: !prev[apt.id] }))
                      }
                      aria-expanded={isExpanded}
                      className="studio-btn-ghost px-2.5 py-2 text-xs min-h-[38px]"
                      title={t('schedPage.historyToggle')}
                    >
                      {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                {/* Desktop Hover Preview + Accessible Mobile Tap-to-Expand Details & History */}
                <div
                  className={cn(
                    'relative z-10 mt-3 pt-3 border-t border-white/15 space-y-2 text-xs text-zinc-200',
                    isExpanded ? 'block' : 'hidden lg:group-hover:block'
                  )}
                >
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px]">
                    <span>
                      <strong className="text-zinc-400">{t('schedPage.roomLabel')}:</strong>{' '}
                      {apt.studioRoom}
                    </span>
                    <span>
                      <strong className="text-zinc-400">{t('schedPage.contactLabel')}:</strong>{' '}
                      {apt.contactStatus}
                    </span>
                    <span>
                      <strong className="text-zinc-400">{t('schedPage.apptIdLabel')}:</strong>{' '}
                      <span className="font-mono">{apt.appointmentId}</span>
                    </span>
                  </div>

                  {apt.producerNotes && (
                    <p className="text-[11px] text-zinc-300 bg-black/25 rounded-lg px-3 py-2 border border-white/10">
                      {apt.producerNotes}
                    </p>
                  )}

                  {apt.rescheduleHistory && apt.rescheduleHistory.length > 0 && (
                    <div className="space-y-1">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                        {t('schedPage.rescheduleHistory')} ({apt.rescheduleHistory.length})
                      </div>
                      {apt.rescheduleHistory.slice(-3).map((rh, i) => (
                        <div
                          key={i}
                          className="text-[11px] rounded-lg bg-black/25 border border-white/10 px-2.5 py-1.5"
                        >
                          {formatDate(rh.previousDate)} ({formatTime(rh.previousStartTime)}) →{' '}
                          <span className="text-[#00FF66] font-semibold">
                            {formatDate(rh.newDate)} ({formatTime(rh.newStartTime)})
                          </span>
                          {rh.reason ? ` — ${rh.reason}` : ''}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Reusable Reschedule Popup (preserves schedule history & updates queue immediately) */}
      {rescheduleTarget && (
        <ScheduleAppointmentPopup
          open
          artistId={rescheduleTarget.artistId}
          artistName={rescheduleTarget.artistNameSnapshot}
          existingAppointment={rescheduleTarget}
          onClose={() => setRescheduleTarget(null)}
          onSaved={(_apt, msg) => {
            setFeedback(msg);
            setRescheduleTarget(null);
            window.dispatchEvent(new Event('adibrass:appointments-updated'));
            void loadQueue();
          }}
        />
      )}

      {/* Cancel Appointment Confirmation Modal */}
      {cancelTarget &&
        createPortal(
          <div
            className="fixed inset-0 z-[9500] flex items-center justify-center p-4 bg-black/68 backdrop-blur-sm"
            onClick={() => !cancelling && setCancelTarget(null)}
            role="dialog"
            aria-modal="true"
          >
            <form
              onSubmit={handleConfirmCancel}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-3xl border border-rose-500/45 bg-[#120b0d]/95 backdrop-blur-xl p-6 space-y-4 shadow-glass"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-display text-lg font-bold text-white">
                    {t('schedPage.cancelModalTitle')}
                  </h3>
                  <p className="text-xs text-zinc-300 mt-1">
                    {cancelTarget.artistNameSnapshot} • {formatDate(cancelTarget.appointmentDate)} (
                    {formatTime(cancelTarget.startTime)})
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setCancelTarget(null)}
                  className="h-8 w-8 rounded-lg flex items-center justify-center text-zinc-400 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-300 mb-1.5">
                  {t('schedPage.cancelReasonLabel')}
                </label>
                <textarea
                  rows={3}
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder={t('schedPage.cancelReasonPlaceholder')}
                  className="studio-input min-h-[82px]"
                />
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  disabled={cancelling}
                  onClick={() => setCancelTarget(null)}
                  className="studio-btn-ghost text-xs"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={cancelling}
                  className="inline-flex items-center gap-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white px-4 py-2.5 text-xs font-bold min-h-[40px]"
                >
                  {cancelling ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                  <span>{t('schedPage.confirmCancelBtn')}</span>
                </button>
              </div>
            </form>
          </div>,
          document.body
        )}
    </div>
  );
};
