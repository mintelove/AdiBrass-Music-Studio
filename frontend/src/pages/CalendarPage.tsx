import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { PopupLink } from '../components/PopupLink';
import {
  AlertCircle,
  Calendar as CalendarIcon,
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Edit3,
  Eye,
  Loader2,
  Mic2,
  Music2,
  RefreshCw,
  X,
  Zap,
} from 'lucide-react';
import { GlassCard } from '../components/GlassCard';
import { StatusBadge } from '../components/StatusBadge';
import { DualCalendarToggle } from '../components/DualCalendarToggle';
import { appointmentService } from '../services/appointmentService';
import { usePreferences } from '../contexts/PreferencesContext';
import { ApiError } from '../services/api';
import type { Appointment } from '../types/appointment';
import {
  ETHIOPIAN_MONTHS,
  GREGORIAN_MONTHS,
  WEEKDAYS_LONG,
  addDaysToDateStr,
  buildCalendarMonthGrid,
  ethiopianToGregorian,
  getAddisAbabaTodayStr,
  getDayOfWeekFromDateStr,
  getEthiopianDaysInMonth,
  getGregorianDaysInMonth,
  getOrderedWeekdays,
  getWeekDateStrs,
  gregorianToEthiopian,
  parseDateStr,
  stepCalendarMonth,
  toDateStr,
} from '../utils/ethiopianCalendar';
import { cn } from '../utils/cn';

type CalendarViewMode = 'month' | 'week' | 'day';
type UrgencyTone = 'normal' | 'urgent' | 'cancelled';
type CellSignalKind = 'none' | 'normal' | 'urgent' | 'mixed' | 'cancelled';

function getUrgencyTone(apt: Appointment): UrgencyTone {
  if (apt.appointmentStatus === 'Cancelled' || apt.appointmentStatus === 'No Show') {
    return 'cancelled';
  }
  return apt.priority === 'Urgent' ? 'urgent' : 'normal';
}

function summarizeCellSignals(items: Appointment[]): {
  kind: CellSignalKind;
  urgentCount: number;
  normalCount: number;
  cancelledCount: number;
} {
  let urgentCount = 0;
  let normalCount = 0;
  let cancelledCount = 0;
  for (const apt of items) {
    const tone = getUrgencyTone(apt);
    if (tone === 'urgent') urgentCount += 1;
    else if (tone === 'normal') normalCount += 1;
    else cancelledCount += 1;
  }
  let kind: CellSignalKind = 'none';
  if (urgentCount > 0 && normalCount > 0) kind = 'mixed';
  else if (urgentCount > 0) kind = 'urgent';
  else if (normalCount > 0) kind = 'normal';
  else if (cancelledCount > 0) kind = 'cancelled';
  return { kind, urgentCount, normalCount, cancelledCount };
}

function getToneClasses(tone: UrgencyTone) {
  if (tone === 'urgent') {
    return {
      card: 'cal-cell-urgent border-[#FF2442]/70',
      badge: 'cal-badge-red',
      text: 'cal-text-red',
      bar: 'cal-eq-red',
      Icon: Zap,
      labelKey: 'calendar.urgent',
    };
  }
  if (tone === 'cancelled') {
    return {
      card: 'cal-cell-cancelled border-zinc-500/30',
      badge: 'bg-zinc-500/15 border-zinc-400/30 text-zinc-400',
      text: 'text-zinc-400',
      bar: 'bg-zinc-400',
      Icon: X,
      labelKey: 'status.Cancelled',
    };
  }
  return {
    card: 'cal-cell-normal border-[#00FF66]/60',
    badge: 'cal-badge-green',
    text: 'cal-text-green',
    bar: 'cal-eq-green',
    Icon: Music2,
    labelKey: 'calendar.normal',
  };
}

/** Vivid animated equalizer bars visible on both mobile and desktop */
const MiniEqualizer: React.FC<{ tone: UrgencyTone; size?: 'xs' | 'sm' }> = ({
  tone,
  size = 'xs',
}) => {
  if (tone === 'cancelled') {
    return <span className="inline-block h-1.5 w-3 rounded-full bg-zinc-500/50" aria-hidden="true" />;
  }
  const barColor = tone === 'urgent' ? 'cal-eq-red' : 'cal-eq-green';
  const barW = size === 'sm' ? 'w-[3px]' : 'w-[3px]';
  const heights = size === 'sm' ? ['h-2.5', 'h-4', 'h-2', 'h-3.5'] : ['h-2', 'h-3.5', 'h-2.5'];
  const speed = tone === 'urgent' ? '0.85s' : '1.15s';

  return (
    <span
      className="inline-flex items-end gap-[2px] shrink-0"
      data-signal-tone={tone}
      aria-hidden="true"
    >
      {heights.map((h, idx) => (
        <span
          key={idx}
          className={cn('eq-bar rounded-full', barW, h, barColor)}
          style={{ animationDelay: `${idx * 0.14}s`, animationDuration: speed }}
        />
      ))}
    </span>
  );
};

interface HoverState {
  dateStr: string;
  rect: DOMRect;
}

export const CalendarPage: React.FC = () => {
  const { calendarMode, language, weekStartDay, t, formatDate, formatTime } = usePreferences();

  const [viewMode, setViewMode] = useState<CalendarViewMode>('month');
  const [selectedDate, setSelectedDate] = useState<string>(() => getAddisAbabaTodayStr());
  const [statusFilter, setStatusFilter] = useState('');
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Desktop hover preview state (never triggers navigation or editing)
  const [hoverPreview, setHoverPreview] = useState<HoverState | null>(null);
  const closeHoverTimer = useRef<number | null>(null);

  // Mobile tap preview state (touch-friendly frosted sheet without leaving calendar)
  const [mobilePreviewDate, setMobilePreviewDate] = useState<string | null>(null);
  const lastPointerTypeRef = useRef<string>('mouse');

  const todayStr = getAddisAbabaTodayStr();

  const clearHoverTimer = () => {
    if (closeHoverTimer.current !== null) {
      window.clearTimeout(closeHoverTimer.current);
      closeHoverTimer.current = null;
    }
  };

  const scheduleCloseHover = () => {
    clearHoverTimer();
    closeHoverTimer.current = window.setTimeout(() => {
      setHoverPreview(null);
    }, 150);
  };

  useEffect(() => () => clearHoverTimer(), []);

  useEffect(() => {
    if (!mobilePreviewDate) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobilePreviewDate(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobilePreviewDate]);

  useEffect(() => {
    if (!hoverPreview) return;
    const dismiss = () => setHoverPreview(null);
    window.addEventListener('scroll', dismiss, true);
    window.addEventListener('resize', dismiss);
    return () => {
      window.removeEventListener('scroll', dismiss, true);
      window.removeEventListener('resize', dismiss);
    };
  }, [hoverPreview]);

  // Canonical Y/M/D in the currently active calendar mode
  const activeYMD = useMemo(() => {
    const g = parseDateStr(selectedDate);
    if (calendarMode === 'ethiopian') {
      const e = gregorianToEthiopian(g.year, g.month, g.day);
      return { year: e.year, month: e.month, day: e.day };
    }
    return { year: g.year, month: g.month, day: g.day };
  }, [selectedDate, calendarMode]);

  const todayBaseYear = useMemo(() => {
    const g = parseDateStr(todayStr);
    return calendarMode === 'ethiopian'
      ? gregorianToEthiopian(g.year, g.month, g.day).year
      : g.year;
  }, [todayStr, calendarMode]);

  const yearOptions = useMemo(() => {
    const min = Math.min(todayBaseYear - 5, activeYMD.year);
    const max = Math.max(todayBaseYear + 8, activeYMD.year);
    return Array.from({ length: max - min + 1 }, (_, i) => min + i);
  }, [todayBaseYear, activeYMD.year]);

  const monthNames = calendarMode === 'ethiopian' ? ETHIOPIAN_MONTHS[language] : GREGORIAN_MONTHS[language];
  const ethMaxDays = useMemo(
    () =>
      calendarMode === 'ethiopian'
        ? getEthiopianDaysInMonth(activeYMD.year, activeYMD.month)
        : 30,
    [calendarMode, activeYMD.year, activeYMD.month]
  );

  const monthGrid = useMemo(
    () => buildCalendarMonthGrid(calendarMode, activeYMD.year, activeYMD.month, weekStartDay),
    [calendarMode, activeYMD.year, activeYMD.month, weekStartDay]
  );

  const weekDates = useMemo(
    () => getWeekDateStrs(selectedDate, weekStartDay),
    [selectedDate, weekStartDay]
  );

  const weekdayHeaders = useMemo(
    () => getOrderedWeekdays(language, weekStartDay, 'short'),
    [language, weekStartDay]
  );

  const queryRange = useMemo(() => {
    if (viewMode === 'month') {
      return {
        fromDate: monthGrid.cells[0]?.gregorianDateStr || selectedDate,
        toDate:
          monthGrid.cells[monthGrid.cells.length - 1]?.gregorianDateStr || selectedDate,
      };
    }
    if (viewMode === 'week') {
      return { fromDate: weekDates[0], toDate: weekDates[6] };
    }
    return { fromDate: selectedDate, toDate: selectedDate };
  }, [viewMode, monthGrid.cells, weekDates, selectedDate]);

  const isUrgencyFilter = statusFilter === '__urgent__' || statusFilter === '__normal__';

  const loadAppointments = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await appointmentService.list({
        fromDate: queryRange.fromDate,
        toDate: queryRange.toDate,
        priority:
          statusFilter === '__urgent__'
            ? 'Urgent'
            : statusFilter === '__normal__'
            ? 'Normal'
            : '',
        appointmentStatus: (isUrgencyFilter ? '' : statusFilter) as
          | Appointment['appointmentStatus']
          | '',
        limit: 200,
      });
      setAppointments(res.items);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load calendar appointments.');
    } finally {
      setLoading(false);
    }
  }, [queryRange.fromDate, queryRange.toDate, statusFilter, isUrgencyFilter]);

  useEffect(() => {
    loadAppointments();
  }, [loadAppointments]);

  // Immediately refresh calendar whenever an appointment urgency/status/date is updated in a popup
  useEffect(() => {
    const onUpdated = () => {
      void loadAppointments();
    };
    window.addEventListener('adibrass:appointments-updated', onUpdated);
    return () => window.removeEventListener('adibrass:appointments-updated', onUpdated);
  }, [loadAppointments]);

  const appointmentsByDate = useMemo(() => {
    const map = new Map<string, Appointment[]>();
    for (const apt of appointments) {
      const list = map.get(apt.appointmentDate) || [];
      list.push(apt);
      map.set(apt.appointmentDate, list);
    }
    for (const [, list] of map.entries()) {
      list.sort((a, b) => a.startTime.localeCompare(b.startTime));
    }
    return map;
  }, [appointments]);

  const jumpToCalendarYMD = (year: number, month: number, day: number) => {
    setHoverPreview(null);
    setMobilePreviewDate(null);
    if (calendarMode === 'ethiopian') {
      const maxD = getEthiopianDaysInMonth(year, month);
      const safeD = Math.min(Math.max(1, day), maxD);
      setSelectedDate(toDateStr(ethiopianToGregorian(year, month, safeD)));
    } else {
      const maxD = getGregorianDaysInMonth(year, month);
      const safeD = Math.min(Math.max(1, day), maxD);
      setSelectedDate(toDateStr({ year, month, day: safeD }));
    }
  };

  const handleSpecificGregorianDateChange = (dateVal: string) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateVal)) return;
    setHoverPreview(null);
    setMobilePreviewDate(null);
    setSelectedDate(dateVal);
  };

  const handleNavigate = (delta: -1 | 1) => {
    setHoverPreview(null);
    setMobilePreviewDate(null);
    if (viewMode === 'month') {
      const next = stepCalendarMonth(calendarMode, activeYMD.year, activeYMD.month, delta);
      jumpToCalendarYMD(next.year, next.month, 1);
    } else if (viewMode === 'week') {
      setSelectedDate((prev) => addDaysToDateStr(prev, delta * 7));
    } else {
      setSelectedDate((prev) => addDaysToDateStr(prev, delta));
    }
  };

  const headingLabel = useMemo(() => {
    if (viewMode === 'month') {
      return `${monthNames[activeYMD.month - 1]} ${activeYMD.year}`;
    }
    if (viewMode === 'week') {
      return `${formatDate(weekDates[0])} – ${formatDate(weekDates[6])}`;
    }
    const dow = getDayOfWeekFromDateStr(selectedDate);
    return `${WEEKDAYS_LONG[language][dow]} • ${formatDate(selectedDate)}`;
  }, [viewMode, monthNames, activeYMD, weekDates, selectedDate, language, formatDate]);

  const dailyAppointments = appointmentsByDate.get(selectedDate) || [];
  const hoverAppointments = hoverPreview ? appointmentsByDate.get(hoverPreview.dateStr) || [] : [];
  const mobileAppointments = mobilePreviewDate
    ? appointmentsByDate.get(mobilePreviewDate) || []
    : [];

  const popoverPosition = useMemo(() => {
    if (!hoverPreview || typeof window === 'undefined') return null;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const width = Math.min(324, vw - 24);
    const { rect } = hoverPreview;

    let left = rect.left + rect.width / 2 - width / 2;
    left = Math.max(12, Math.min(left, vw - width - 12));

    const spaceAbove = rect.top - 12;
    const spaceBelow = vh - rect.bottom - 12;
    const openAbove = spaceAbove >= 220 || spaceAbove > spaceBelow;

    if (openAbove) {
      return {
        left,
        width,
        bottom: vh - rect.top + 8,
        maxHeight: Math.min(340, Math.max(160, spaceAbove - 10)),
      };
    }
    return {
      left,
      width,
      top: rect.bottom + 8,
      maxHeight: Math.min(340, Math.max(160, spaceBelow - 10)),
    };
  }, [hoverPreview]);

  const handleCellPointerEnter = (
    dateStr: string,
    hasItems: boolean,
    e: React.PointerEvent<HTMLButtonElement>
  ) => {
    if (!hasItems || e.pointerType === 'touch') return;
    clearHoverTimer();
    setHoverPreview({
      dateStr,
      rect: e.currentTarget.getBoundingClientRect(),
    });
  };

  const handleCellClick = (dateStr: string, hasItems: boolean) => {
    setSelectedDate(dateStr);
    const isTouchOrCompact =
      lastPointerTypeRef.current === 'touch' ||
      (typeof window !== 'undefined' && window.innerWidth < 1024);

    if (hasItems && isTouchOrCompact) {
      setHoverPreview(null);
      setMobilePreviewDate(dateStr);
      return;
    }

    setHoverPreview(null);
    setViewMode('day');
  };

  const monthlyStats = useMemo(() => {
    let normal = 0;
    let urgent = 0;
    for (const apt of appointments) {
      const tone = getUrgencyTone(apt);
      if (tone === 'urgent') urgent += 1;
      else if (tone === 'normal') normal += 1;
    }
    return { normal, urgent };
  }, [appointments]);

  return (
    <div className="space-y-3">
      {/* Compact Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="font-display text-lg sm:text-xl font-bold text-white truncate">
              {t('calendar.title')}
            </h2>
            {loading && <Loader2 className="h-3.5 w-3.5 animate-spin text-[#00FF66] shrink-0" />}
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-zinc-400">
            <span>
              <strong className="cal-text-green">{t('calendar.ethiopian')}:</strong>{' '}
              {formatDate(selectedDate, 'ethiopian')}
            </span>
            <span>
              <strong className="text-zinc-200">{t('calendar.gregorian')}:</strong>{' '}
              {formatDate(selectedDate, 'gregorian')}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <DualCalendarToggle />
          <PopupLink
            to={`/appointments/new?date=${encodeURIComponent(selectedDate)}`}
            className="studio-btn-primary text-xs px-3.5 py-2 min-h-[38px]"
          >
            <CalendarPlus className="h-3.5 w-3.5" />
            <span>{t('calendar.scheduleSession')}</span>
          </PopupLink>
        </div>
      </div>

      {/* Compact Navigation, Month/Year/Date Picker & Filter Toolbar */}
      <GlassCard className="px-3 py-2.5 space-y-2">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-2">
          {/* Row 1 / Left: Arrows + Today + Direct Month / Year / Day selectors */}
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            <button
              type="button"
              onClick={() => handleNavigate(-1)}
              className="studio-btn-ghost px-2 py-1.5 min-h-[34px]"
              aria-label="Previous"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedDate(todayStr);
                setHoverPreview(null);
              }}
              className="studio-btn-ghost px-2.5 py-1.5 min-h-[34px] text-xs font-semibold"
            >
              {t('common.today')}
            </button>
            <button
              type="button"
              onClick={() => handleNavigate(1)}
              className="studio-btn-ghost px-2 py-1.5 min-h-[34px]"
              aria-label="Next"
            >
              <ChevronRight className="h-4 w-4" />
            </button>

            {/* Month Selector */}
            <select
              value={activeYMD.month}
              data-testid="calendar-month-select"
              aria-label={t('calendar.selectMonth', 'Month')}
              onChange={(e) => jumpToCalendarYMD(activeYMD.year, Number(e.target.value), 1)}
              className="studio-input text-xs font-semibold py-1.5 px-2.5 min-h-[34px] w-auto min-w-[106px]"
            >
              {monthNames.map((mName, idx) => (
                <option key={mName} value={idx + 1}>
                  {mName}
                </option>
              ))}
            </select>

            {/* Year Selector */}
            <select
              value={activeYMD.year}
              data-testid="calendar-year-select"
              aria-label={t('calendar.selectYear', 'Year')}
              onChange={(e) => jumpToCalendarYMD(Number(e.target.value), activeYMD.month, 1)}
              className="studio-input text-xs font-semibold py-1.5 px-2.5 min-h-[34px] w-auto min-w-[78px] tabular-nums"
            >
              {yearOptions.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>

            {/* Specific Date Picker (Native Date in Gregorian, Day Picker in Ethiopian) */}
            {calendarMode === 'ethiopian' ? (
              <div className="inline-flex items-center gap-1">
                <CalendarIcon className="h-3.5 w-3.5 text-zinc-400 shrink-0 hidden sm:inline" />
                <select
                  value={activeYMD.day}
                  data-testid="calendar-day-select"
                  aria-label={t('calendar.selectDate', 'Day')}
                  onChange={(e) =>
                    jumpToCalendarYMD(activeYMD.year, activeYMD.month, Number(e.target.value))
                  }
                  className="studio-input text-xs font-semibold py-1.5 px-2 min-h-[34px] w-auto tabular-nums"
                >
                  {Array.from({ length: ethMaxDays }, (_, i) => i + 1).map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <input
                type="date"
                value={selectedDate}
                data-testid="calendar-date-picker"
                aria-label={t('calendar.selectDate', 'Jump to date')}
                onChange={(e) => handleSpecificGregorianDateChange(e.target.value)}
                className="studio-input cal-date-input text-xs py-1.5 px-2.5 min-h-[34px] w-auto tabular-nums"
              />
            )}
          </div>

          {/* Row 2 / Right: View Switcher + Status / Urgency Filter */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="inline-flex rounded-xl border border-[#00FF66]/25 studio-surface-subtle p-0.5 gap-0.5">
              {(['month', 'week', 'day'] as CalendarViewMode[]).map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => {
                    setViewMode(v);
                    setHoverPreview(null);
                    setMobilePreviewDate(null);
                  }}
                  className={cn(
                    'rounded-lg px-2.5 py-1 text-xs font-semibold transition-all min-h-[30px]',
                    viewMode === v
                      ? 'cal-badge-green border'
                      : 'text-zinc-400 hover:text-white border border-transparent'
                  )}
                >
                  {t(`calendar.${v}`)}
                </button>
              ))}
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter appointments by status or urgency"
              className="studio-input text-xs py-1.5 px-2.5 min-h-[34px] w-auto"
            >
              <option value="">{t('calendar.allStatuses', 'All Statuses')}</option>
              <option value="__urgent__">{t('calendar.urgent', 'Urgent')} (Red)</option>
              <option value="__normal__">{t('calendar.normal', 'Normal')} (Green)</option>
              <option value="Scheduled">{t('status.Scheduled')}</option>
              <option value="Confirmed">{t('status.Confirmed')}</option>
              <option value="Artist Arrived">{t('status.Artist Arrived')}</option>
              <option value="Recording Started">{t('status.Recording Started')}</option>
              <option value="Recording Completed">{t('status.Recording Completed')}</option>
              <option value="Rescheduled">{t('status.Rescheduled')}</option>
              <option value="Cancelled">{t('status.Cancelled')}</option>
            </select>
          </div>
        </div>

        {/* Dynamic Heading & Urgency Count Summary */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-white/10 text-[11px]">
          <span
            data-testid="calendar-heading-label"
            className="font-display font-bold text-xs sm:text-sm text-white"
          >
            {headingLabel}
          </span>
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5 font-semibold cal-text-green">
              <MiniEqualizer tone="normal" size="xs" />
              <span>
                {t('calendar.normal', 'Normal')}: <strong className="tabular-nums">{monthlyStats.normal}</strong>
              </span>
            </span>
            <span className="inline-flex items-center gap-1.5 font-semibold cal-text-red">
              <MiniEqualizer tone="urgent" size="xs" />
              <span>
                {t('calendar.urgent', 'Urgent')}: <strong className="tabular-nums">{monthlyStats.urgent}</strong>
              </span>
            </span>
          </div>
        </div>
      </GlassCard>

      {error && (
        <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200 flex items-center gap-2">
          <AlertCircle className="h-4 w-4 text-rose-400 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* =================================================================
          MONTHLY VIEW — Compact Grid + Vivid Normal (Green) / Urgent (Red)
         ================================================================= */}
      {viewMode === 'month' && (
        <GlassCard className="overflow-hidden spectrum-border-top">
          {/* Hint Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 border-b border-white/10 text-[10px]">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="inline-flex items-center gap-1 font-semibold cal-text-green">
                <Music2 className="h-3 w-3 shrink-0" />
                <span>{t('calendar.normal', 'Normal')}</span>
              </span>
              <span className="inline-flex items-center gap-1 font-semibold cal-text-red">
                <Zap className="h-3 w-3 shrink-0" />
                <span>{t('calendar.urgent', 'Urgent')}</span>
              </span>
              <span className="inline-flex items-center gap-1 font-medium text-zinc-300">
                <span className="inline-flex items-center gap-0.5">
                  <span className="h-2 w-2 rounded-full cal-eq-red" />
                  <span className="h-2 w-2 rounded-full cal-eq-green" />
                </span>
                <span>{t('calendar.mixed', 'Mixed (Normal + Urgent)')}</span>
              </span>
            </div>
            <span className="text-zinc-400 hidden lg:inline">
              {t('calendar.hoverHint', 'Hover any glowing date to preview artists')}
            </span>
            <span className="text-zinc-400 lg:hidden">
              {t('calendar.tapHint', 'Tap any glowing date to preview artists')}
            </span>
          </div>

          {/* Weekday Headers */}
          <div className="grid grid-cols-7 border-b border-white/10 studio-surface-subtle">
            {weekdayHeaders.map((wd) => (
              <div
                key={wd}
                className="py-1.5 px-1 text-center text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-zinc-400"
              >
                {wd}
              </div>
            ))}
          </div>

          {/* Compact Date Grid */}
          <div className="grid grid-cols-7">
            {monthGrid.cells.map((cell) => {
              const dayItems = appointmentsByDate.get(cell.gregorianDateStr) || [];
              const hasItems = dayItems.length > 0;
              const isSelected = cell.gregorianDateStr === selectedDate;
              const isMobileOpen = cell.gregorianDateStr === mobilePreviewDate;
              const signals = summarizeCellSignals(dayItems);

              const cellToneClass =
                signals.kind === 'mixed'
                  ? 'cal-cell-mixed'
                  : signals.kind === 'urgent'
                  ? 'cal-cell-urgent'
                  : signals.kind === 'normal'
                  ? 'cal-cell-normal'
                  : signals.kind === 'cancelled'
                  ? 'cal-cell-cancelled'
                  : 'hover:bg-white/[0.04]';

              const sheenClass =
                signals.kind === 'mixed'
                  ? 'cal-wave-sheen-mixed'
                  : signals.kind === 'urgent'
                  ? 'cal-wave-sheen-red'
                  : signals.kind === 'normal'
                  ? 'cal-wave-sheen-green'
                  : '';

              const firstUrgent = dayItems.find((a) => getUrgencyTone(a) === 'urgent');
              const firstNormal = dayItems.find((a) => getUrgencyTone(a) === 'normal');

              return (
                <button
                  key={cell.gregorianDateStr}
                  type="button"
                  data-date={cell.gregorianDateStr}
                  data-has-sessions={hasItems ? 'true' : 'false'}
                  data-signal-kind={signals.kind}
                  onPointerDown={(e) => {
                    lastPointerTypeRef.current = e.pointerType;
                  }}
                  onPointerEnter={(e) => handleCellPointerEnter(cell.gregorianDateStr, hasItems, e)}
                  onPointerLeave={() => {
                    if (hasItems) scheduleCloseHover();
                  }}
                  onClick={() => handleCellClick(cell.gregorianDateStr, hasItems)}
                  className={cn(
                    'group relative h-[60px] sm:h-[70px] lg:h-[76px] p-1 sm:p-1.5 border-b border-r border-white/10 text-left flex flex-col justify-between transition-all duration-150 overflow-hidden',
                    !cell.inCurrentMonth && 'opacity-40',
                    cellToneClass,
                    (isSelected || isMobileOpen) &&
                      'ring-2 ring-inset ring-white/80 z-[1]'
                  )}
                >
                  {/* Animated bottom waveform accent (Green, Red, or Split Mixed!) */}
                  {sheenClass && (
                    <span
                      className={cn('pointer-events-none absolute left-0 right-0 bottom-0 h-[2.5px]', sheenClass)}
                      aria-hidden="true"
                    />
                  )}

                  {/* Top Row: Day Number + Distinct Urgency Counts/Icons */}
                  <div className="flex items-center justify-between gap-0.5 min-w-0">
                    <span
                      className={cn(
                        'inline-flex h-5 w-5 sm:h-6 sm:w-6 items-center justify-center rounded-md text-[11px] sm:text-xs font-bold tabular-nums shrink-0',
                        cell.isToday
                          ? 'bg-[#00FF66] text-[#04140b] shadow-[0_0_12px_rgba(0,255,102,0.75)]'
                          : hasItems
                          ? 'text-white'
                          : 'text-zinc-300'
                      )}
                    >
                      {cell.dayNumber}
                    </span>

                    {hasItems && signals.kind !== 'cancelled' && (
                      <div className="inline-flex items-center gap-1 shrink-0">
                        {signals.urgentCount > 0 && (
                          <span
                            className="inline-flex items-center gap-0.5 cal-text-red font-bold text-[10px] leading-none"
                            title={`${signals.urgentCount} Urgent`}
                          >
                            <Zap className="h-3 w-3 shrink-0" />
                            {signals.urgentCount > 1 || signals.kind === 'mixed' ? signals.urgentCount : ''}
                          </span>
                        )}
                        {signals.normalCount > 0 && (
                          <span
                            className="inline-flex items-center gap-0.5 cal-text-green font-bold text-[10px] leading-none"
                            title={`${signals.normalCount} Normal`}
                          >
                            <Music2 className="h-3 w-3 shrink-0" />
                            {signals.normalCount > 1 || signals.kind === 'mixed' ? signals.normalCount : ''}
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Bottom Row: Bold Animated Equalizer(s) + Separate Desktop Preview Pills */}
                  {hasItems && (
                    <div className="flex items-end justify-between gap-1 min-w-0 mt-auto">
                      {/* Dual equalizers on mixed days, single vivid equalizer otherwise */}
                      <div className="inline-flex items-end gap-1.5 shrink-0">
                        {signals.urgentCount > 0 && <MiniEqualizer tone="urgent" size="xs" />}
                        {signals.normalCount > 0 && <MiniEqualizer tone="normal" size="xs" />}
                        {signals.kind === 'cancelled' && <MiniEqualizer tone="cancelled" size="xs" />}
                      </div>

                      {/* Desktop compact pills (shows separate Red & Green when mixed!) */}
                      <div className="hidden lg:flex items-center gap-1 min-w-0 flex-1 justify-end overflow-hidden">
                        {signals.kind === 'mixed' ? (
                          <>
                            {firstUrgent && (
                              <span className="truncate rounded px-1 py-0.5 text-[9px] font-bold border leading-tight cal-badge-red max-w-[46%]">
                                {firstUrgent.artistNameSnapshot}
                              </span>
                            )}
                            {firstNormal && (
                              <span className="truncate rounded px-1 py-0.5 text-[9px] font-bold border leading-tight cal-badge-green max-w-[46%]">
                                {firstNormal.artistNameSnapshot}
                              </span>
                            )}
                            {dayItems.length > 2 && (
                              <span className="shrink-0 rounded bg-black/50 border border-white/20 px-1 py-0.5 text-[9px] font-bold text-zinc-100 leading-tight">
                                +{dayItems.length - 2}
                              </span>
                            )}
                          </>
                        ) : (
                          <>
                            <span
                              className={cn(
                                'truncate rounded px-1 py-0.5 text-[10px] font-bold border leading-tight max-w-full',
                                signals.kind === 'urgent'
                                  ? 'cal-badge-red'
                                  : signals.kind === 'normal'
                                  ? 'cal-badge-green'
                                  : 'bg-zinc-500/15 border-zinc-400/30 text-zinc-400'
                              )}
                            >
                              {dayItems[0].artistNameSnapshot}
                            </span>
                            {dayItems.length > 1 && (
                              <span className="shrink-0 rounded bg-black/50 border border-white/20 px-1 py-0.5 text-[9px] font-bold text-zinc-100 leading-tight">
                                +{dayItems.length - 1}
                              </span>
                            )}
                          </>
                        )}
                      </div>

                      {/* Mobile/tablet pulse dot indicator */}
                      <span
                        className={cn(
                          'lg:hidden h-1.5 w-1.5 rounded-full shrink-0 cal-signal-dot',
                          signals.urgentCount > 0 ? 'cal-eq-red' : signals.normalCount > 0 ? 'cal-eq-green' : 'bg-zinc-400'
                        )}
                        aria-hidden="true"
                      />
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </GlassCard>
      )}

      {/* =================================================================
          WEEKLY VIEW — Compact Responsive Schedule with Urgency Colors
         ================================================================= */}
      {viewMode === 'week' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7 gap-2.5">
          {weekDates.map((dStr) => {
            const list = appointmentsByDate.get(dStr) || [];
            const isToday = dStr === todayStr;
            const dow = getDayOfWeekFromDateStr(dStr);
            const signals = summarizeCellSignals(list);

            return (
              <GlassCard
                key={dStr}
                className={cn(
                  'p-2.5 space-y-2 min-h-[120px]',
                  isToday && 'border-[#00FF66]/65 shadow-[0_0_20px_rgba(0,255,102,0.18)]'
                )}
              >
                <button
                  type="button"
                  onClick={() => {
                    setSelectedDate(dStr);
                    setViewMode('day');
                  }}
                  className="w-full flex items-center justify-between gap-2 text-left border-b border-white/10 pb-1.5"
                >
                  <div className="min-w-0">
                    <div className="text-[10px] uppercase tracking-wider text-zinc-400">
                      {WEEKDAYS_LONG[language][dow]}
                    </div>
                    <div
                      className={cn(
                        'text-xs font-bold truncate',
                        isToday ? 'cal-text-green' : 'text-white'
                      )}
                    >
                      {formatDate(dStr)}
                    </div>
                  </div>
                  <div className="inline-flex items-end gap-1 shrink-0">
                    {signals.urgentCount > 0 && <MiniEqualizer tone="urgent" size="xs" />}
                    {signals.normalCount > 0 && <MiniEqualizer tone="normal" size="xs" />}
                  </div>
                </button>

                {list.length === 0 ? (
                  <p className="text-[11px] text-zinc-500 text-center py-3">—</p>
                ) : (
                  <div className="space-y-1.5">
                    {list.map((apt) => {
                      const tone = getUrgencyTone(apt);
                      const tc = getToneClasses(tone);
                      const Icon = tc.Icon;
                      return (
                        <PopupLink
                          key={apt.id}
                          to={`/appointments/${apt.appointmentId}`}
                          className={cn('block rounded-lg border p-2 transition-all hover:scale-[1.01]', tc.card)}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className={cn('font-mono text-[10px] font-bold', tc.text)}>
                              {formatTime(apt.startTime)}
                            </span>
                            <Icon className={cn('h-3 w-3 shrink-0', tc.text)} />
                          </div>
                          <div className="text-xs font-bold text-white truncate mt-0.5">
                            {apt.artistNameSnapshot}
                          </div>
                          <div className="text-[10px] text-zinc-300 truncate">
                            {apt.genreName} • {t(`status.${apt.appointmentStatus}`, apt.appointmentStatus)}
                          </div>
                        </PopupLink>
                      );
                    })}
                  </div>
                )}
              </GlassCard>
            );
          })}
        </div>
      )}

      {/* =================================================================
          DAILY VIEW — Clean Studio Agenda with Quick Actions
         ================================================================= */}
      {viewMode === 'day' && (
        <GlassCard className="p-4 sm:p-5 space-y-3 spectrum-border-top">
          <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-white/10 pb-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="h-9 w-9 rounded-xl bg-[#003B20] border border-[#00FF66]/55 flex items-center justify-center shrink-0">
                <Mic2 className="h-4 w-4 cal-text-green" />
              </div>
              <div className="min-w-0">
                <h3 className="font-display text-base font-bold text-white truncate">
                  {formatDate(selectedDate)}
                </h3>
                <p className="text-[11px] text-zinc-400">
                  {dailyAppointments.length} session(s) • Africa/Addis_Ababa
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setViewMode('month')}
                className="studio-btn-ghost text-xs px-3 py-1.5 min-h-[34px]"
              >
                {t('calendar.month')}
              </button>
              <PopupLink
                to={`/appointments/new?date=${encodeURIComponent(selectedDate)}`}
                className="studio-btn-primary text-xs px-3 py-1.5 min-h-[34px]"
              >
                <CalendarPlus className="h-3.5 w-3.5" />
                <span>{t('calendar.scheduleSession')}</span>
              </PopupLink>
            </div>
          </div>

          {dailyAppointments.length === 0 ? (
            <div className="py-8 text-center text-xs text-zinc-400 space-y-2">
              <Clock3 className="mx-auto h-7 w-7 text-[#00FF66]/55" />
              <p>{t('calendar.noSessions')}</p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {dailyAppointments.map((apt) => {
                const tone = getUrgencyTone(apt);
                const tc = getToneClasses(tone);
                const Icon = tc.Icon;
                return (
                  <div
                    key={apt.id}
                    className={cn(
                      'rounded-xl border p-3 sm:p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3',
                      tc.card
                    )}
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={cn('inline-flex items-center gap-1 font-mono text-xs font-bold', tc.text)}>
                          <Icon className="h-3.5 w-3.5 shrink-0" />
                          {formatTime(apt.startTime)} – {formatTime(apt.endTime)}
                        </span>
                        <MiniEqualizer tone={tone} size="xs" />
                        <span className={cn('inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-bold', tc.badge)}>
                          {t(tc.labelKey)}
                        </span>
                      </div>
                      <div className="font-display font-bold text-sm text-white truncate">
                        {apt.artistNameSnapshot} — {apt.projectNameSnapshot}
                      </div>
                      <div className="text-[11px] text-zinc-200 flex flex-wrap gap-x-2 gap-y-0.5">
                        <span>{apt.genreName}</span>
                        <span>•</span>
                        <span>{t(`status.${apt.projectType}`, apt.projectType)}</span>
                        <span>•</span>
                        <span>{apt.studioRoom}</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        <StatusBadge value={apt.appointmentStatus} />
                        <StatusBadge value={apt.contactStatus} />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <PopupLink
                        to={`/appointments/${apt.appointmentId}`}
                        className="studio-btn-ghost text-xs px-2.5 py-1.5 min-h-[34px]"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>{t('common.view', 'View')}</span>
                      </PopupLink>
                      <PopupLink
                        to={`/appointments/${apt.appointmentId}/edit`}
                        className="studio-btn-ghost text-xs px-2.5 py-1.5 min-h-[34px]"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        <span>{t('common.edit', 'Edit')}</span>
                      </PopupLink>
                      <PopupLink
                        to={`/appointments/${apt.appointmentId}?action=reschedule`}
                        className="studio-btn-ghost text-xs px-2.5 py-1.5 min-h-[34px]"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        <span>{t('calendar.reschedule', 'Reschedule')}</span>
                      </PopupLink>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </GlassCard>
      )}

      {/* =================================================================
          DESKTOP HOVER POPOVER (Each Artist Shows Own Red/Green Urgency!)
         ================================================================= */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {hoverPreview && hoverAppointments.length > 0 && popoverPosition && (
              <motion.div
                key={`hover-${hoverPreview.dateStr}`}
                data-testid="calendar-hover-popover"
                role="tooltip"
                onPointerEnter={clearHoverTimer}
                onPointerLeave={scheduleCloseHover}
                initial={{ opacity: 0, scale: 0.96, y: popoverPosition.bottom !== undefined ? 6 : -6 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.97, y: popoverPosition.bottom !== undefined ? 4 : -4 }}
                transition={{ duration: 0.14 }}
                style={{
                  position: 'fixed',
                  left: popoverPosition.left,
                  width: popoverPosition.width,
                  ...(popoverPosition.bottom !== undefined
                    ? { bottom: popoverPosition.bottom }
                    : { top: popoverPosition.top }),
                  maxHeight: popoverPosition.maxHeight,
                  zIndex: 70,
                }}
                className="cal-popover-surface glass-popup-surface rounded-2xl border border-white/20 shadow-2xl flex flex-col overflow-hidden"
              >
                <div className="px-3 py-2 border-b border-white/10 flex items-center justify-between gap-2 shrink-0">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white truncate">
                      {formatDate(hoverPreview.dateStr)}
                    </div>
                    <div className="text-[10px] text-zinc-400 truncate">
                      {hoverAppointments.length} session(s)
                    </div>
                  </div>
                  <div className="inline-flex items-end gap-1.5 shrink-0">
                    {summarizeCellSignals(hoverAppointments).urgentCount > 0 && (
                      <MiniEqualizer tone="urgent" size="sm" />
                    )}
                    {summarizeCellSignals(hoverAppointments).normalCount > 0 && (
                      <MiniEqualizer tone="normal" size="sm" />
                    )}
                  </div>
                </div>

                <div className="p-2 space-y-1.5 overflow-y-auto">
                  {hoverAppointments.map((apt) => {
                    const tone = getUrgencyTone(apt);
                    const tc = getToneClasses(tone);
                    const Icon = tc.Icon;
                    return (
                      <PopupLink
                        key={apt.id}
                        to={`/appointments/${apt.appointmentId}`}
                        onClick={() => setHoverPreview(null)}
                        className={cn(
                          'block rounded-xl border px-2.5 py-2 transition-colors hover:brightness-110',
                          tc.card
                        )}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-white truncate">
                            {apt.artistNameSnapshot}
                          </span>
                          <span className={cn('inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 border text-[9px] font-bold shrink-0', tc.badge)}>
                            <Icon className="h-2.5 w-2.5 shrink-0" />
                            {t(tc.labelKey)}
                          </span>
                        </div>
                        <div className="mt-0.5 flex items-center justify-between gap-2 text-[10px] text-zinc-200">
                          <span className="font-mono font-semibold">
                            {formatTime(apt.startTime)} – {formatTime(apt.endTime)}
                          </span>
                          <span className="truncate text-zinc-300">
                            {apt.genreName} • {t(`status.${apt.appointmentStatus}`, apt.appointmentStatus)}
                          </span>
                        </div>
                      </PopupLink>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedDate(hoverPreview.dateStr);
                    setHoverPreview(null);
                    setViewMode('day');
                  }}
                  className="px-3 py-1.5 border-t border-white/10 text-[11px] font-semibold cal-text-green hover:bg-[#00FF66]/10 text-center shrink-0 transition-colors"
                >
                  {t('calendar.viewDay', 'Daily Agenda')} →
                </button>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}

      {/* =================================================================
          MOBILE / TOUCH PREVIEW SHEET (Separate Red/Green Per Artist!)
         ================================================================= */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {mobilePreviewDate && mobileAppointments.length > 0 && (
              <motion.div
                key="cal-mobile-backdrop"
                role="presentation"
                className="fixed inset-0 z-[72] bg-black/45 backdrop-blur-[2px] cursor-pointer"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0, pointerEvents: 'none' }}
                transition={{ duration: 0.16 }}
                onClick={() => setMobilePreviewDate(null)}
              />
            )}
            {mobilePreviewDate && mobileAppointments.length > 0 && (
              <motion.div
                key="cal-mobile-sheet"
                data-testid="calendar-mobile-preview"
                role="dialog"
                aria-modal="true"
                aria-label="Scheduled artists preview"
                initial={{ y: '100%', opacity: 0.7 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: '100%', opacity: 0, pointerEvents: 'none' }}
                transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                onClick={(e) => e.stopPropagation()}
                className="cal-popover-surface glass-popup-surface fixed inset-x-3 bottom-3 z-[74] rounded-2xl border border-white/25 shadow-2xl max-h-[65dvh] flex flex-col overflow-hidden safe-bottom"
              >
                  <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between gap-2 shrink-0">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="inline-flex items-end gap-1.5 shrink-0">
                        {summarizeCellSignals(mobileAppointments).urgentCount > 0 && (
                          <MiniEqualizer tone="urgent" size="sm" />
                        )}
                        {summarizeCellSignals(mobileAppointments).normalCount > 0 && (
                          <MiniEqualizer tone="normal" size="sm" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-white truncate">
                          {formatDate(mobilePreviewDate)}
                        </div>
                        <div className="text-[11px] text-zinc-400 truncate">
                          {mobileAppointments.length} session(s)
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setMobilePreviewDate(null)}
                      className="h-8 w-8 rounded-xl flex items-center justify-center bg-white/5 border border-white/15 text-zinc-300"
                      aria-label="Close preview"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="p-3 space-y-2 overflow-y-auto">
                    {mobileAppointments.map((apt) => {
                      const tone = getUrgencyTone(apt);
                      const tc = getToneClasses(tone);
                      const Icon = tc.Icon;
                      return (
                        <PopupLink
                          key={apt.id}
                          to={`/appointments/${apt.appointmentId}`}
                          onClick={() => setMobilePreviewDate(null)}
                          className={cn(
                            'block rounded-xl border p-3 transition-all active:scale-[0.99]',
                            tc.card
                          )}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-bold text-white truncate">
                              {apt.artistNameSnapshot}
                            </span>
                            <span className={cn('inline-flex items-center gap-1 rounded px-1.5 py-0.5 border text-[10px] font-bold shrink-0', tc.badge)}>
                              <Icon className="h-3 w-3 shrink-0" />
                              {t(tc.labelKey)}
                            </span>
                          </div>
                          <div className="mt-1 flex items-center justify-between gap-2 text-xs text-zinc-200">
                            <span className="font-mono font-semibold">
                              {formatTime(apt.startTime)} – {formatTime(apt.endTime)}
                            </span>
                            <span className="truncate text-zinc-300">
                              {apt.genreName} • {t(`status.${apt.appointmentStatus}`, apt.appointmentStatus)}
                            </span>
                          </div>
                        </PopupLink>
                      );
                    })}
                  </div>

                  <div className="px-3 py-2.5 border-t border-white/10 flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedDate(mobilePreviewDate);
                        setMobilePreviewDate(null);
                        setViewMode('day');
                      }}
                      className="flex-1 studio-btn-ghost text-xs py-2 min-h-[38px]"
                    >
                      {t('calendar.viewDay', 'Daily Agenda')}
                    </button>
                    <PopupLink
                      to={`/appointments/new?date=${encodeURIComponent(mobilePreviewDate)}`}
                      onClick={() => setMobilePreviewDate(null)}
                      className="flex-1 studio-btn-primary text-xs py-2 min-h-[38px]"
                    >
                      <CalendarPlus className="h-3.5 w-3.5" />
                      <span>{t('calendar.scheduleSession')}</span>
                    </PopupLink>
                  </div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </div>
  );
};
