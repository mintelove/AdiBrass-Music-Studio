import React, { useMemo, useState } from 'react';
import {
  CalendarDays,
  ChevronDown,
  ChevronUp,
  Clock,
  Filter,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { DualDatePicker } from './DualDatePicker';
import { DualCalendarToggle } from './DualCalendarToggle';
import { usePreferences } from '../contexts/PreferencesContext';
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
import { cn } from '../utils/cn';

export type DatePreset =
  | 'all'
  | 'today'
  | 'yesterday'
  | 'thisWeek'
  | 'thisMonth'
  | 'lastMonth'
  | 'thisYear'
  | 'next7Days'
  | 'upcoming'
  | 'overdue'
  | 'completed'
  | 'rescheduled'
  | 'single'
  | 'monthYear'
  | 'custom';

export type ArtistDateField = 'any' | 'registration' | 'recording' | 'appointment';

export interface DateFilterValue {
  preset: DatePreset;
  dateFrom: string;
  dateTo: string;
  dateField: ArtistDateField;
  scheduleFilter: '' | 'upcoming' | 'overdue' | 'completed' | 'rescheduled';
}

interface DateFilterToolbarProps {
  value: DateFilterValue;
  onChange: (next: DateFilterValue) => void;
  totalCount?: number;
  showDateField?: boolean;
  showSchedulePresets?: boolean;
}

function addDays(dateStr: string, days: number): string {
  const { year, month, day } = parseDateStr(dateStr);
  const dt = new Date(Date.UTC(year, month - 1, day + days));
  return dt.toISOString().slice(0, 10);
}

function daysInGregorianMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export const DateFilterToolbar: React.FC<DateFilterToolbarProps> = ({
  value,
  onChange,
  totalCount,
  showDateField = true,
  showSchedulePresets = true,
}) => {
  const { t, calendarMode, language, formatDate } = usePreferences();
  const [mobileExpanded, setMobileExpanded] = useState(false);

  const todayStr = useMemo(() => getAddisAbabaTodayStr(), []);
  const todayGreg = useMemo(() => parseDateStr(todayStr), [todayStr]);
  const todayEth = useMemo(
    () => gregorianToEthiopian(todayGreg.year, todayGreg.month, todayGreg.day),
    [todayGreg]
  );

  const [pickMonth, setPickMonth] = useState<number>(
    calendarMode === 'ethiopian' ? todayEth.month : todayGreg.month
  );
  const [pickYear, setPickYear] = useState<number>(
    calendarMode === 'ethiopian' ? todayEth.year : todayGreg.year
  );

  const applyMonthYear = (yr: number, mo: number) => {
    setPickYear(yr);
    setPickMonth(mo);
    if (calendarMode === 'ethiopian') {
      const safeMo = Math.min(13, Math.max(1, mo));
      const start = toDateStr(ethiopianToGregorian(yr, safeMo, 1));
      const end = toDateStr(
        ethiopianToGregorian(yr, safeMo, getEthiopianDaysInMonth(yr, safeMo))
      );
      onChange({ ...value, preset: 'monthYear', dateFrom: start, dateTo: end, scheduleFilter: '' });
    } else {
      const safeMo = Math.min(12, Math.max(1, mo));
      const start = `${yr}-${String(safeMo).padStart(2, '0')}-01`;
      const end = `${yr}-${String(safeMo).padStart(2, '0')}-${String(
        daysInGregorianMonth(yr, safeMo)
      ).padStart(2, '0')}`;
      onChange({ ...value, preset: 'monthYear', dateFrom: start, dateTo: end, scheduleFilter: '' });
    }
  };

  const applyPreset = (preset: DatePreset) => {
    if (preset === 'all') {
      onChange({
        preset,
        dateFrom: '',
        dateTo: '',
        dateField: value.dateField,
        scheduleFilter: '',
      });
      return;
    }

    if (
      preset === 'upcoming' ||
      preset === 'overdue' ||
      preset === 'completed' ||
      preset === 'rescheduled'
    ) {
      onChange({
        preset,
        dateFrom: '',
        dateTo: '',
        dateField: value.dateField,
        scheduleFilter: preset,
      });
      return;
    }

    if (preset === 'today') {
      onChange({ ...value, preset, dateFrom: todayStr, dateTo: todayStr, scheduleFilter: '' });
      return;
    }
    if (preset === 'yesterday') {
      const y = addDays(todayStr, -1);
      onChange({ ...value, preset, dateFrom: y, dateTo: y, scheduleFilter: '' });
      return;
    }
    if (preset === 'next7Days') {
      onChange({
        ...value,
        preset,
        dateFrom: todayStr,
        dateTo: addDays(todayStr, 7),
        scheduleFilter: '',
      });
      return;
    }
    if (preset === 'thisWeek') {
      const dow = new Date(Date.UTC(todayGreg.year, todayGreg.month - 1, todayGreg.day)).getUTCDay();
      const offsetToMon = dow === 0 ? -6 : 1 - dow;
      const start = addDays(todayStr, offsetToMon);
      onChange({ ...value, preset, dateFrom: start, dateTo: addDays(start, 6), scheduleFilter: '' });
      return;
    }
    if (preset === 'thisMonth') {
      if (calendarMode === 'ethiopian') {
        const start = toDateStr(ethiopianToGregorian(todayEth.year, todayEth.month, 1));
        const end = toDateStr(
          ethiopianToGregorian(
            todayEth.year,
            todayEth.month,
            getEthiopianDaysInMonth(todayEth.year, todayEth.month)
          )
        );
        onChange({ ...value, preset, dateFrom: start, dateTo: end, scheduleFilter: '' });
      } else {
        const start = `${todayGreg.year}-${String(todayGreg.month).padStart(2, '0')}-01`;
        const end = `${todayGreg.year}-${String(todayGreg.month).padStart(2, '0')}-${String(
          daysInGregorianMonth(todayGreg.year, todayGreg.month)
        ).padStart(2, '0')}`;
        onChange({ ...value, preset, dateFrom: start, dateTo: end, scheduleFilter: '' });
      }
      return;
    }
    if (preset === 'lastMonth') {
      if (calendarMode === 'ethiopian') {
        const prevM = todayEth.month === 1 ? 13 : todayEth.month - 1;
        const prevY = todayEth.month === 1 ? todayEth.year - 1 : todayEth.year;
        const start = toDateStr(ethiopianToGregorian(prevY, prevM, 1));
        const end = toDateStr(
          ethiopianToGregorian(prevY, prevM, getEthiopianDaysInMonth(prevY, prevM))
        );
        onChange({ ...value, preset, dateFrom: start, dateTo: end, scheduleFilter: '' });
      } else {
        const prevM = todayGreg.month === 1 ? 12 : todayGreg.month - 1;
        const prevY = todayGreg.month === 1 ? todayGreg.year - 1 : todayGreg.year;
        const start = `${prevY}-${String(prevM).padStart(2, '0')}-01`;
        const end = `${prevY}-${String(prevM).padStart(2, '0')}-${String(
          daysInGregorianMonth(prevY, prevM)
        ).padStart(2, '0')}`;
        onChange({ ...value, preset, dateFrom: start, dateTo: end, scheduleFilter: '' });
      }
      return;
    }
    if (preset === 'thisYear') {
      if (calendarMode === 'ethiopian') {
        const start = toDateStr(ethiopianToGregorian(todayEth.year, 1, 1));
        const end = toDateStr(
          ethiopianToGregorian(todayEth.year, 13, getEthiopianDaysInMonth(todayEth.year, 13))
        );
        onChange({ ...value, preset, dateFrom: start, dateTo: end, scheduleFilter: '' });
      } else {
        onChange({
          ...value,
          preset,
          dateFrom: `${todayGreg.year}-01-01`,
          dateTo: `${todayGreg.year}-12-31`,
          scheduleFilter: '',
        });
      }
      return;
    }
    if (preset === 'single') {
      const d = value.dateFrom || todayStr;
      onChange({ ...value, preset, dateFrom: d, dateTo: d, scheduleFilter: '' });
      return;
    }
    if (preset === 'custom') {
      onChange({
        ...value,
        preset,
        dateFrom: value.dateFrom || addDays(todayStr, -7),
        dateTo: value.dateTo || todayStr,
        scheduleFilter: '',
      });
      return;
    }
    if (preset === 'monthYear') {
      applyMonthYear(pickYear, pickMonth);
    }
  };

  const quickChips: Array<{ id: DatePreset; label: string }> = [
    { id: 'all', label: t('filter.allRecorded') },
    { id: 'today', label: t('filter.today') },
    { id: 'thisWeek', label: t('filter.thisWeek') },
    { id: 'thisMonth', label: t('filter.thisMonth') },
    { id: 'next7Days', label: t('filter.next7Days') },
  ];

  const scheduleOptions: Array<{
    id: '' | 'upcoming' | 'overdue' | 'completed' | 'rescheduled';
    label: string;
    activeCls: string;
  }> = [
    {
      id: '',
      label: t('common.all'),
      activeCls: 'bg-emerald-500/20 text-emerald-neon border-emerald-400/50',
    },
    {
      id: 'upcoming',
      label: t('filter.upcoming'),
      activeCls: 'bg-cyan-500/20 text-cyan-300 border-cyan-400/50',
    },
    {
      id: 'overdue',
      label: t('filter.overdue'),
      activeCls: 'bg-rose-500/20 text-rose-300 border-rose-400/50',
    },
    {
      id: 'completed',
      label: t('filter.completed'),
      activeCls: 'bg-emerald-500/25 text-emerald-200 border-emerald-400/55',
    },
    {
      id: 'rescheduled',
      label: t('filter.rescheduled'),
      activeCls: 'bg-amber-500/20 text-amber-300 border-amber-400/50',
    },
  ];

  const months =
    calendarMode === 'ethiopian' ? ETHIOPIAN_MONTHS[language] : GREGORIAN_MONTHS[language];
  const baseYear = calendarMode === 'ethiopian' ? todayEth.year : todayGreg.year;
  const yearOptions = Array.from({ length: 12 }, (_, i) => baseYear - 5 + i);

  const hasActiveFilter =
    value.preset !== 'all' ||
    Boolean(value.dateFrom) ||
    Boolean(value.dateTo) ||
    Boolean(value.scheduleFilter);

  const activeSummaryLabel =
    value.dateFrom && value.dateTo
      ? value.dateFrom === value.dateTo
        ? formatDate(value.dateFrom)
        : `${formatDate(value.dateFrom)} → ${formatDate(value.dateTo)}`
      : value.scheduleFilter
      ? t(`filter.${value.scheduleFilter}`)
      : t('filter.allRecorded');

  const isDatePreset =
    !['upcoming', 'overdue', 'completed', 'rescheduled'].includes(value.preset);

  return (
    <div
      className="glass-panel rounded-2xl p-3.5 sm:p-4 border border-white/10 space-y-3"
      data-testid="artists-date-filter-panel"
    >
      {/* Header Row — Always compact; collapsible on mobile */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setMobileExpanded((p) => !p)}
          className="md:pointer-events-none flex items-center gap-2 text-left min-w-0 flex-1"
          aria-expanded={mobileExpanded}
        >
          <span className="h-8 w-8 rounded-lg border border-rose-500/35 bg-rose-500/12 flex items-center justify-center shrink-0">
            <SlidersHorizontal className="h-4 w-4 text-rose-400" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-semibold text-white">
              <span>{t('filter.panelTitle')}</span>
              {typeof totalCount === 'number' && (
                <span className="rounded-full bg-white/[0.06] border border-white/10 px-2 py-0.5 text-[10px] font-mono text-zinc-300 tabular-nums">
                  {totalCount}
                </span>
              )}
            </div>
            <div className="text-[11px] font-mono text-emerald-neon truncate">
              {activeSummaryLabel}
            </div>
          </div>
          <span className="md:hidden ml-auto h-8 w-8 rounded-lg border border-white/10 bg-white/5 flex items-center justify-center text-zinc-300 shrink-0">
            {mobileExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </span>
        </button>

        <div className="hidden md:flex items-center gap-2 shrink-0">
          <DualCalendarToggle />
          {hasActiveFilter && (
            <button
              type="button"
              onClick={() => applyPreset('all')}
              className="inline-flex items-center gap-1 rounded-xl border border-rose-500/35 bg-rose-500/12 px-2.5 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-500/20 min-h-[34px]"
            >
              <X className="h-3.5 w-3.5" />
              <span>{t('filter.clearFilters')}</span>
            </button>
          )}
        </div>
      </div>

      {/* Organized Filter Body — Collapsed on mobile by default, always expanded on desktop */}
      <div className={cn('space-y-3', !mobileExpanded && 'hidden md:block')}>
        {/* Mobile Calendar Switch & Clear button */}
        <div className="flex md:hidden flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
          <DualCalendarToggle />
          {hasActiveFilter && (
            <button
              type="button"
              onClick={() => applyPreset('all')}
              className="inline-flex items-center gap-1 rounded-xl border border-rose-500/35 bg-rose-500/12 px-2.5 py-1.5 text-xs font-semibold text-rose-200 min-h-[34px]"
            >
              <X className="h-3.5 w-3.5" />
              <span>{t('filter.clearFilters')}</span>
            </button>
          )}
        </div>

        {/* Row 1: Compact Structured Controls Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {/* Date Range Preset Dropdown (all 11 date options neatly grouped!) */}
          <label className="space-y-1">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-1">
              <CalendarDays className="h-3 w-3 text-emerald-neon" />
              <span>{t('filter.datePresetLabel')}</span>
            </span>
            <select
              value={isDatePreset ? value.preset : 'all'}
              onChange={(e) => applyPreset(e.target.value as DatePreset)}
              className="studio-input py-2 text-xs min-h-[38px]"
              aria-label={t('filter.datePresetLabel')}
              data-testid="filter-date-preset-select"
            >
              <optgroup label={t('filter.quickRangesGroup')}>
                <option value="all">{t('filter.allRecorded')}</option>
                <option value="today">{t('filter.today')}</option>
                <option value="yesterday">{t('filter.yesterday')}</option>
                <option value="thisWeek">{t('filter.thisWeek')}</option>
                <option value="thisMonth">{t('filter.thisMonth')}</option>
                <option value="lastMonth">{t('filter.lastMonth')}</option>
                <option value="thisYear">{t('filter.thisYear')}</option>
                <option value="next7Days">{t('filter.next7Days')}</option>
              </optgroup>
              <optgroup label={t('filter.customPickersGroup')}>
                <option value="single">{t('filter.singleDate')}</option>
                <option value="monthYear">{t('filter.selectMonth')}</option>
                <option value="custom">{t('filter.customRange')}</option>
              </optgroup>
            </select>
          </label>

          {/* Filter By Date Field Dropdown */}
          {showDateField && (
            <label className="space-y-1">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-1">
                <Filter className="h-3 w-3 text-rose-400" />
                <span>{t('filter.dateFieldLabel')}</span>
              </span>
              <select
                value={value.dateField}
                onChange={(e) =>
                  onChange({ ...value, dateField: e.target.value as ArtistDateField })
                }
                aria-label={t('filter.dateFieldLabel')}
                className="studio-input py-2 text-xs min-h-[38px]"
              >
                <option value="any">{t('filter.fieldAny')}</option>
                <option value="registration">{t('filter.fieldRegistration')}</option>
                <option value="recording">{t('filter.fieldRecording')}</option>
                <option value="appointment">{t('filter.fieldAppointment')}</option>
              </select>
            </label>
          )}

          {/* Quick 1-Tap Date Pills (desktop right slot or full width) */}
          <div className="space-y-1 sm:col-span-2 lg:col-span-1">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-1">
              <Clock className="h-3 w-3 text-cyan-300" />
              <span>{t('filter.quickAccessLabel')}</span>
            </span>
            <div className="flex flex-wrap gap-1">
              {quickChips.map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => applyPreset(chip.id)}
                  className={cn(
                    'rounded-lg px-2.5 py-1.5 text-[11px] font-semibold border transition-all min-h-[34px]',
                    value.preset === chip.id
                      ? 'bg-emerald-500/20 text-emerald-neon border-emerald-400/50'
                      : 'studio-surface-subtle text-zinc-300 hover:text-white'
                  )}
                >
                  {chip.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Row 2: Schedule Status Segmented Bar */}
        {showSchedulePresets && (
          <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-white/10">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 mr-1">
              {t('filter.scheduleStatusLabel')}:
            </span>
            {scheduleOptions.map((opt) => {
              const active = value.scheduleFilter === opt.id && (opt.id !== '' || !['upcoming', 'overdue', 'completed', 'rescheduled'].includes(value.preset));
              return (
                <button
                  key={opt.id || 'all-sched'}
                  type="button"
                  onClick={() =>
                    opt.id === '' ? applyPreset('all') : applyPreset(opt.id)
                  }
                  className={cn(
                    'rounded-full px-3 py-1 text-[11px] font-semibold border transition-all min-h-[32px]',
                    active
                      ? opt.activeCls
                      : 'studio-surface-subtle text-zinc-400 hover:text-white'
                  )}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        )}

        {/* Row 3: Contextual EC / GC Custom Picker */}
        {value.preset === 'monthYear' && (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2 border-t border-white/10">
            <select
              value={pickMonth}
              onChange={(e) => applyMonthYear(pickYear, Number(e.target.value))}
              className="studio-input text-xs sm:text-sm"
              aria-label={t('filter.monthLabel')}
            >
              {months.map((mName, idx) => (
                <option key={mName} value={idx + 1}>
                  {mName}
                </option>
              ))}
            </select>
            <select
              value={pickYear}
              onChange={(e) => applyMonthYear(Number(e.target.value), pickMonth)}
              className="studio-input text-xs sm:text-sm"
              aria-label={t('filter.yearLabel')}
            >
              {yearOptions.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
        )}

        {value.preset === 'single' && (
          <div className="pt-2 border-t border-white/10 max-w-md">
            <DualDatePicker
              value={value.dateFrom || todayStr}
              onChange={(d) => onChange({ ...value, dateFrom: d, dateTo: d, scheduleFilter: '' })}
              label={t('filter.singleDate')}
              required={false}
            />
          </div>
        )}

        {value.preset === 'custom' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-white/10">
            <DualDatePicker
              value={value.dateFrom || addDays(todayStr, -7)}
              onChange={(d) =>
                onChange({
                  ...value,
                  dateFrom: d,
                  dateTo: value.dateTo && value.dateTo < d ? d : value.dateTo || d,
                  scheduleFilter: '',
                })
              }
              label={t('filter.startDate')}
              required={false}
            />
            <DualDatePicker
              value={value.dateTo || todayStr}
              onChange={(d) =>
                onChange({
                  ...value,
                  dateTo: d,
                  dateFrom: value.dateFrom && value.dateFrom > d ? d : value.dateFrom || d,
                  scheduleFilter: '',
                })
              }
              label={t('filter.endDate')}
              required={false}
            />
          </div>
        )}
      </div>
    </div>
  );
};
