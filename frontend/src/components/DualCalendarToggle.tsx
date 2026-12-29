import React from 'react';
import { CalendarDays } from 'lucide-react';
import { usePreferences } from '../contexts/PreferencesContext';
import type { CalendarMode } from '../utils/ethiopianCalendar';
import { cn } from '../utils/cn';

interface DualCalendarToggleProps {
  value?: CalendarMode;
  onChange?: (mode: CalendarMode) => void;
  className?: string;
}

export const DualCalendarToggle: React.FC<DualCalendarToggleProps> = ({
  value,
  onChange,
  className,
}) => {
  const { calendarMode, setCalendarMode, t } = usePreferences();
  const active = value || calendarMode;
  const handleSelect = (mode: CalendarMode) => {
    if (onChange) onChange(mode);
    else setCalendarMode(mode);
  };

  return (
    <div
      className={cn(
        'inline-flex items-center rounded-xl border border-white/12 bg-black/50 p-1 gap-1',
        className
      )}
      role="group"
      aria-label="Calendar mode switch"
    >
      <CalendarDays className="h-3.5 w-3.5 text-rose-400 ml-2 mr-0.5 shrink-0 hidden sm:block" />
      {(['ethiopian', 'gregorian'] as CalendarMode[]).map((mode) => (
        <button
          key={mode}
          type="button"
          onClick={() => handleSelect(mode)}
          className={cn(
            'rounded-lg px-3 py-1.5 text-xs font-semibold transition-all whitespace-nowrap min-h-[34px]',
            active === mode
              ? 'bg-rose-600/25 text-rose-200 border border-rose-500/45 shadow-[0_0_12px_rgba(225,29,72,0.28)]'
              : 'text-zinc-400 border border-transparent hover:text-zinc-100'
          )}
        >
          {t(`calendar.${mode}`)}
        </button>
      ))}
    </div>
  );
};
