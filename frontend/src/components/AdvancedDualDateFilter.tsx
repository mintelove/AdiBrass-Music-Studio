import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  RotateCcw,
} from 'lucide-react';
import { DualCalendarToggle } from './DualCalendarToggle';
import { usePreferences } from '../contexts/PreferencesContext';
import {
  ETHIOPIAN_MONTHS,
  ethiopianToGregorian,
  getAddisAbabaTodayStr,
  getEthiopianDaysInMonth,
  gregorianToEthiopian,
  parseDateStr,
  toDateStr,
  type CalendarMode,
} from '../utils/ethiopianCalendar';
import { cn } from '../utils/cn';

export type PaymentDatePreset = 'today' | 'week' | 'month' | 'year' | 'all' | 'custom';
export type DateSelectionMode = 'single' | 'range';

interface CompactDateFieldProps {
  label: string;
  value: string; // canonical Gregorian YYYY-MM-DD
  calendarMode: CalendarMode;
  onChange: (nextGregorianDateStr: string) => void;
  onValidationError?: (msg: string | null) => void;
  testId?: string;
}

/**
 * Compact single-line date input supporting BOTH:
 * - Manual typing + validation
 * - Small native calendar popup
 * - Ethiopian OR Gregorian calendar mode (no large month-grid!)
 */
const CompactDateField: React.FC<CompactDateFieldProps> = ({
  label,
  value,
  calendarMode,
  onChange,
  onValidationError,
  testId,
}) => {
  const { language, formatDate } = usePreferences();
  const safeValue = /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : getAddisAbabaTodayStr();
  const g = parseDateStr(safeValue);
  const e = gregorianToEthiopian(g.year, g.month, g.day);

  const [ethYearText, setEthYearText] = useState(String(e.year));
  const [ethMonth, setEthMonth] = useState(e.month);
  const [ethDayText, setEthDayText] = useState(String(e.day));

  useEffect(() => {
    const ng = parseDateStr(safeValue);
    const ne = gregorianToEthiopian(ng.year, ng.month, ng.day);
    setEthYearText(String(ne.year));
    setEthMonth(ne.month);
    setEthDayText(String(ne.day));
  }, [safeValue]);

  const commitEth = (yStr: string, m: number, dStr: string) => {
    const y = Number.parseInt(yStr, 10);
    const d = Number.parseInt(dStr, 10);
    if (!Number.isInteger(y) || y < 1900 || y > 2200) {
      onValidationError?.('Invalid Ethiopian year (1900–2200).');
      return;
    }
    if (!Number.isInteger(m) || m < 1 || m > 13) {
      onValidationError?.('Invalid Ethiopian month (1–13).');
      return;
    }
    const maxD = getEthiopianDaysInMonth(y, m);
    if (!Number.isInteger(d) || d < 1 || d > maxD) {
      onValidationError?.(
        `Invalid day for ${ETHIOPIAN_MONTHS[language][m - 1]} ${y} (1–${maxD}).`
      );
      return;
    }
    onValidationError?.(null);
    onChange(toDateStr(ethiopianToGregorian(y, m, d)));
  };

  if (calendarMode === 'gregorian') {
    return (
      <div className="space-y-1 min-w-0">
        <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-300">
          {label}
        </label>
        <input
          type="date"
          value={safeValue}
          data-testid={testId}
          onChange={(ev) => {
            const v = ev.target.value;
            if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) {
              onValidationError?.('Please enter a valid date.');
              return;
            }
            onValidationError?.(null);
            onChange(v);
          }}
          className="studio-input cal-date-input text-xs sm:text-sm py-2 min-h-[42px] tabular-nums"
        />
      </div>
    );
  }

  return (
    <div className="space-y-1 min-w-0">
      <div className="flex items-center justify-between gap-2">
        <label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-300">
          {label}
        </label>
        <span className="text-[10px] text-zinc-400 truncate">
          {formatDate(safeValue, 'gregorian')}
        </span>
      </div>
      <div className="flex items-center gap-1.5">
        <input
          type="number"
          inputMode="numeric"
          min={1}
          max={getEthiopianDaysInMonth(Number.parseInt(ethYearText, 10) || e.year, ethMonth)}
          value={ethDayText}
          aria-label={`${label} day`}
          onChange={(ev) => {
            setEthDayText(ev.target.value);
            commitEth(ethYearText, ethMonth, ev.target.value);
          }}
          className="studio-input text-xs sm:text-sm py-2 px-2 min-h-[42px] w-[58px] text-center tabular-nums"
          placeholder="DD"
        />

        <select
          value={ethMonth}
          aria-label={`${label} month`}
          onChange={(ev) => {
            const nextM = Number(ev.target.value);
            setEthMonth(nextM);
            const maxD = getEthiopianDaysInMonth(Number.parseInt(ethYearText, 10) || e.year, nextM);
            const clamped = String(Math.min(Number.parseInt(ethDayText, 10) || 1, maxD));
            setEthDayText(clamped);
            commitEth(ethYearText, nextM, clamped);
          }}
          className="studio-input text-xs sm:text-sm py-2 px-2 min-h-[42px] flex-1 min-w-[96px]"
        >
          {ETHIOPIAN_MONTHS[language].map((mName, idx) => (
            <option key={mName} value={idx + 1}>
              {mName}
            </option>
          ))}
        </select>

        <input
          type="number"
          inputMode="numeric"
          min={1900}
          max={2200}
          value={ethYearText}
          aria-label={`${label} year`}
          onChange={(ev) => {
            setEthYearText(ev.target.value);
            commitEth(ev.target.value, ethMonth, ethDayText);
          }}
          className="studio-input text-xs sm:text-sm py-2 px-2 min-h-[42px] w-[72px] text-center tabular-nums"
          placeholder="YYYY"
        />

        {/* Compact native calendar popup trigger synced with Ethiopian fields */}
        <label
          title="Open calendar popup"
          className="relative h-[42px] w-[40px] shrink-0 rounded-xl border border-rose-500/40 bg-white/[0.05] hover:border-rose-400/70 flex items-center justify-center text-rose-300 cursor-pointer overflow-hidden"
        >
          <CalendarDays className="h-4 w-4 pointer-events-none" />
          <input
            type="date"
            value={safeValue}
            data-testid={testId}
            aria-label={`${label} calendar popup`}
            onChange={(ev) => {
              if (/^\d{4}-\d{2}-\d{2}$/.test(ev.target.value)) {
                onValidationError?.(null);
                onChange(ev.target.value);
              }
            }}
            className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
          />
        </label>
      </div>
    </div>
  );
};

interface AdvancedDualDateFilterProps {
  calendarMode: CalendarMode;
  onCalendarModeChange: (mode: CalendarMode) => void;
  selectionMode: DateSelectionMode;
  onSelectionModeChange: (mode: DateSelectionMode) => void;
  appliedPreset: PaymentDatePreset;
  appliedFrom: string;
  appliedTo: string;
  appliedType: 'payment' | 'schedule';
  draftFrom: string;
  draftTo: string;
  draftType: 'payment' | 'schedule';
  onDraftChange: (next: { from: string; to: string }) => void;
  onDraftTypeChange: (next: 'payment' | 'schedule') => void;
  onApplyPreset: (preset: PaymentDatePreset) => void;
  onApplyCustom: () => void;
  onResetToToday: () => void;
  loading?: boolean;
}

export const AdvancedDualDateFilter: React.FC<AdvancedDualDateFilterProps> = ({
  calendarMode,
  onCalendarModeChange,
  selectionMode,
  onSelectionModeChange,
  appliedPreset,
  appliedFrom,
  appliedTo,
  draftFrom,
  draftTo,
  draftType,
  onDraftChange,
  onDraftTypeChange,
  onApplyPreset,
  onApplyCustom,
  onResetToToday,
  loading = false,
}) => {
  const { t, formatDate } = usePreferences();

  // Mobile-only collapsible state: collapsed by default on mobile; ignored on lg+ desktop!
  const [mobileOpen, setMobileOpen] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  const presetLabel =
    appliedPreset === 'today'
      ? t('common.today')
      : appliedPreset === 'week'
      ? t('dateFilter.thisWeek', 'This Week')
      : appliedPreset === 'month'
      ? t('dateFilter.thisMonth', 'This Month')
      : appliedPreset === 'year'
      ? t('fin.thisYear')
      : appliedPreset === 'all'
      ? t('fin.allTime')
      : t('fin.dateRange');

  const appliedSummary =
    appliedPreset === 'all'
      ? t('fin.allTime')
      : appliedFrom && appliedTo && appliedFrom === appliedTo
      ? formatDate(appliedFrom, calendarMode)
      : appliedFrom && appliedTo
      ? `${formatDate(appliedFrom, calendarMode)} – ${formatDate(appliedTo, calendarMode)}`
      : t('common.today');

  const handleApplyClick = () => {
    if (selectionMode === 'range' && draftFrom && draftTo && draftFrom > draftTo) {
      setValidationError('Start date cannot be after end date.');
      return;
    }
    if (validationError) return;
    setValidationError(null);
    onApplyCustom();
    setMobileOpen(false);
  };

  return (
    <div
      data-testid="payments-top-date-filter"
      className="glass-panel rounded-2xl border border-rose-500/45 shadow-[0_0_24px_rgba(225,29,72,0.16)] p-3.5 sm:p-4"
    >
      {/* Mobile-Only Collapsible Header (Hidden on lg+ Desktop!) */}
      <button
        type="button"
        data-testid="mobile-date-filter-toggle"
        aria-expanded={mobileOpen}
        onClick={() => setMobileOpen((prev) => !prev)}
        className="lg:hidden w-full flex items-center justify-between gap-2 text-left"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="h-8 w-8 rounded-lg dash-icon-green border flex items-center justify-center shrink-0">
            <CalendarDays className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold text-white truncate">{t('filter.panelTitle')}</div>
            <div className="text-[11px] cal-text-green truncate font-medium">
              {presetLabel} • {calendarMode === 'ethiopian' ? t('calendar.ethiopian') : t('calendar.gregorian')} • {appliedSummary}
            </div>
          </div>
        </div>
        <div className="h-8 w-8 rounded-lg border border-white/15 bg-white/[0.06] text-zinc-200 flex items-center justify-center shrink-0">
          {mobileOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </div>
      </button>

      {/* Compact Filter Body — Collapsed on Mobile, Always Expanded on Desktop */}
      <div className={cn('space-y-3', mobileOpen ? 'block pt-3 lg:pt-0' : 'hidden lg:block')}>
        {/* Row 1: [ Single Date | Date Range ]  •  Scope  •  Ethiopian/Gregorian */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl border border-rose-500/40 studio-surface-subtle p-0.5 gap-0.5">
              {(['single', 'range'] as DateSelectionMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  data-testid={`date-mode-${mode}`}
                  onClick={() => {
                    setValidationError(null);
                    onSelectionModeChange(mode);
                    if (mode === 'single' && draftFrom) {
                      onDraftChange({ from: draftFrom, to: draftFrom });
                    }
                  }}
                  className={cn(
                    'rounded-lg px-3 py-1.5 text-xs font-bold transition-all min-h-[32px]',
                    selectionMode === mode
                      ? 'dash-badge-green border'
                      : 'text-zinc-300 hover:text-white border border-transparent'
                  )}
                >
                  {mode === 'single' ? t('fin.singleDate') : t('fin.dateRange')}
                </button>
              ))}
            </div>

            <select
              value={draftType}
              onChange={(e) => onDraftTypeChange(e.target.value as 'payment' | 'schedule')}
              aria-label="Date filter scope"
              className="studio-input text-xs py-1.5 min-h-[36px] w-auto"
            >
              <option value="payment">{t('fin.filterByPaymentDate')}</option>
              <option value="schedule">{t('fin.filterByScheduleDate')}</option>
            </select>
          </div>

          <DualCalendarToggle value={calendarMode} onChange={onCalendarModeChange} />
        </div>

        {/* Row 2: Quick Filter Pills */}
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'today', label: t('common.today') },
              { id: 'week', label: t('dateFilter.thisWeek', 'This Week') },
              { id: 'month', label: t('dateFilter.thisMonth', 'This Month') },
              { id: 'year', label: t('fin.thisYear') },
              { id: 'all', label: t('fin.allTime') },
            ] as const
          ).map((p) => (
            <button
              key={p.id}
              type="button"
              data-testid={`payments-preset-${p.id}`}
              onClick={() => {
                setValidationError(null);
                onApplyPreset(p.id);
                setMobileOpen(false);
              }}
              className={cn(
                'rounded-xl px-3 py-1.5 text-xs font-semibold border transition-all min-h-[32px]',
                appliedPreset === p.id
                  ? 'dash-badge-green'
                  : 'studio-surface-subtle text-zinc-200 hover:border-rose-400/50'
              )}
            >
              {p.label}
            </button>
          ))}
        </div>

        {/* Row 3: Compact Input(s) — Single Date OR Start + End Date */}
        <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-3 pt-1 border-t border-white/10">
          {selectionMode === 'single' ? (
            <div className="w-full xl:max-w-md">
              <CompactDateField
                label={t('fin.singleDate')}
                value={draftFrom}
                calendarMode={calendarMode}
                testId="payments-single-date-input"
                onValidationError={setValidationError}
                onChange={(next) => onDraftChange({ from: next, to: next })}
              />
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 flex-1 min-w-0">
              <CompactDateField
                label={t('fin.startDate')}
                value={draftFrom}
                calendarMode={calendarMode}
                testId="payments-start-date-input"
                onValidationError={setValidationError}
                onChange={(next) => {
                  onDraftChange({ from: next, to: draftTo });
                  if (draftTo && next > draftTo) {
                    setValidationError('Start date cannot be after end date.');
                  }
                }}
              />
              <CompactDateField
                label={t('fin.endDate')}
                value={draftTo}
                calendarMode={calendarMode}
                testId="payments-end-date-input"
                onValidationError={setValidationError}
                onChange={(next) => {
                  onDraftChange({ from: draftFrom, to: next });
                  if (draftFrom && draftFrom > next) {
                    setValidationError('Start date cannot be after end date.');
                  }
                }}
              />
            </div>
          )}

          {/* Action Buttons: [ Reset Filter ] [ Apply Filter ] */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="payments-reset-filter-btn"
              onClick={() => {
                setValidationError(null);
                onResetToToday();
                setMobileOpen(false);
              }}
              className="studio-btn-ghost text-xs px-3.5 py-2 min-h-[42px]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{t('fin.resetFilter')}</span>
            </button>
            <button
              type="button"
              data-testid="payments-apply-filter-btn"
              disabled={loading || Boolean(validationError)}
              onClick={handleApplyClick}
              className="rounded-xl bg-[#00FF66] text-[#04140b] font-extrabold text-xs px-4 py-2 min-h-[42px] hover:bg-[#33ff85] shadow-[0_0_18px_rgba(0,255,102,0.34)] inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>{t('fin.applyFilter')}</span>
            </button>
          </div>
        </div>

        {validationError && (
          <div className="rounded-xl border border-[#FF1744]/55 bg-[#3B000B]/65 px-3 py-2 text-xs text-rose-200 flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{validationError}</span>
          </div>
        )}

        <div className="text-[11px] text-zinc-400">
          <strong className="cal-text-green">{t('fin.selectedRange')}:</strong>{' '}
          <span className="text-zinc-200 font-medium">{appliedSummary}</span>
        </div>
      </div>
    </div>
  );
};
