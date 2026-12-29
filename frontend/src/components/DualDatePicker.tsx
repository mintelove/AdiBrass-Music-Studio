import React from 'react';
import { usePreferences } from '../contexts/PreferencesContext';
import {
  ETHIOPIAN_MONTHS,
  ethiopianToGregorian,
  formatDateInCalendar,
  getEthiopianDaysInMonth,
  gregorianToEthiopian,
  parseDateStr,
  toDateStr,
  type CalendarMode,
} from '../utils/ethiopianCalendar';
import { CalendarDays } from 'lucide-react';
import { DualCalendarToggle } from './DualCalendarToggle';

interface DualDatePickerProps {
  value: string; // canonical YYYY-MM-DD (Gregorian)
  onChange: (gregorianDateStr: string) => void;
  calendarMode?: CalendarMode;
  onCalendarModeChange?: (mode: CalendarMode) => void;
  label?: string;
  required?: boolean;
}

export const DualDatePicker: React.FC<DualDatePickerProps> = ({
  value,
  onChange,
  calendarMode,
  onCalendarModeChange,
  label = 'Appointment Date',
  required = true,
}) => {
  const prefs = usePreferences();
  const mode = calendarMode || prefs.calendarMode;
  const setMode = onCalendarModeChange || prefs.setCalendarMode;
  const lang = prefs.language;

  const greg = parseDateStr(value || '2026-12-28');
  const eth = gregorianToEthiopian(greg.year, greg.month, greg.day);
  const ethMaxDays = getEthiopianDaysInMonth(eth.year, eth.month);

  const handleEthChange = (nextY: number, nextM: number, nextD: number) => {
    const maxD = getEthiopianDaysInMonth(nextY, nextM);
    const clampedD = Math.min(Math.max(1, nextD), maxD);
    onChange(toDateStr(ethiopianToGregorian(nextY, nextM, clampedD)));
  };

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="text-xs font-medium uppercase tracking-wider text-zinc-300">
          {label} {required ? '*' : ''}
        </label>
        <DualCalendarToggle value={mode} onChange={setMode} />
      </div>

      {mode === 'ethiopian' ? (
        <div className="flex items-center gap-2">
          <input
            type="number"
            inputMode="numeric"
            min={1}
            max={ethMaxDays}
            value={eth.day}
            onChange={(e) => {
              const d = Number.parseInt(e.target.value, 10);
              if (Number.isInteger(d) && d >= 1 && d <= ethMaxDays) {
                handleEthChange(eth.year, eth.month, d);
              }
            }}
            className="studio-input text-xs sm:text-sm w-[64px] text-center tabular-nums"
            aria-label="Ethiopian day"
          />

          <select
            value={eth.month}
            onChange={(e) => handleEthChange(eth.year, Number(e.target.value), eth.day)}
            className="studio-input text-xs sm:text-sm flex-1 min-w-[100px]"
            aria-label="Ethiopian month"
          >
            {ETHIOPIAN_MONTHS[lang].map((mName, idx) => (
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
            value={eth.year}
            onChange={(e) => {
              const y = Number.parseInt(e.target.value, 10);
              if (Number.isInteger(y) && y >= 1900 && y <= 2200) {
                handleEthChange(y, eth.month, eth.day);
              }
            }}
            className="studio-input text-xs sm:text-sm w-[78px] text-center tabular-nums"
            aria-label="Ethiopian year"
          />

          <label
            title="Open calendar popup"
            className="relative h-[46px] w-[42px] shrink-0 rounded-xl border border-rose-500/40 bg-white/[0.05] hover:border-rose-400/70 flex items-center justify-center text-rose-300 cursor-pointer overflow-hidden"
          >
            <CalendarDays className="h-4 w-4 pointer-events-none" />
            <input
              type="date"
              value={value}
              onChange={(e) => e.target.value && onChange(e.target.value)}
              className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
              aria-label="Open date popup"
            />
          </label>
        </div>
      ) : (
        <input
          type="date"
          value={value}
          onChange={(e) => e.target.value && onChange(e.target.value)}
          className="studio-input"
          aria-label="Gregorian date"
        />
      )}

      <div className="rounded-xl border border-emerald-500/15 bg-black/30 px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-400">
        <span>
          <strong className="text-emerald-300">{prefs.t('calendar.ethiopian')}:</strong>{' '}
          {formatDateInCalendar(value, 'ethiopian', lang, 'long')}
        </span>
        <span>
          <strong className="text-zinc-200">{prefs.t('calendar.gregorian')}:</strong>{' '}
          {formatDateInCalendar(value, 'gregorian', lang, 'long')}
        </span>
      </div>
    </div>
  );
};
