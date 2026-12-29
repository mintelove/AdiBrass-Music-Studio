import React from 'react';
import { Languages } from 'lucide-react';
import { usePreferences } from '../contexts/PreferencesContext';
import { cn } from '../utils/cn';

interface LanguageSwitcherProps {
  className?: string;
}

export const LanguageSwitcher: React.FC<LanguageSwitcherProps> = ({ className }) => {
  const { language, setLanguage } = usePreferences();

  return (
    <div
      className={cn(
        'inline-flex items-center rounded-xl border border-white/12 bg-black/50 backdrop-blur-md p-0.5 gap-0.5',
        className
      )}
      role="group"
      aria-label="Language switcher"
    >
      <Languages className="h-3.5 w-3.5 text-rose-400 ml-1.5 mr-0.5 shrink-0 hidden sm:block" />
      <button
        type="button"
        onClick={() => setLanguage('en')}
        className={cn(
          'rounded-lg px-1.5 sm:px-2.5 py-0.5 sm:py-1 text-[10px] sm:text-[11px] font-semibold transition-all min-h-[28px] sm:min-h-[30px] leading-none',
          language === 'en'
            ? 'bg-rose-600/25 text-rose-200 border border-rose-500/45'
            : 'text-zinc-400 border border-transparent hover:text-white'
        )}
      >
        EN
      </button>
      <button
        type="button"
        onClick={() => setLanguage('am')}
        className={cn(
          'rounded-lg px-1.5 sm:px-2.5 py-0.5 sm:py-1 text-[10px] sm:text-[11px] font-semibold transition-all min-h-[28px] sm:min-h-[30px] leading-none',
          language === 'am'
            ? 'bg-rose-600/25 text-rose-200 border border-rose-500/45'
            : 'text-zinc-400 border border-transparent hover:text-white'
        )}
      >
        አማ
      </button>
    </div>
  );
};
