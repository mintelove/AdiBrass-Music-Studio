import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  type AppLanguage,
  type CalendarMode,
  type DateDisplayFormat,
  type TimeDisplayFormat,
  type WeekStartDay,
  formatDateInCalendar,
  formatTimeDisplay,
} from '../utils/ethiopianCalendar';
import { en } from '../locales/en';
import { am } from '../locales/am';
import { settingsService } from '../services/settingsService';
import { useAuth } from '../hooks/useAuth';

export type NavigationLayoutMode = 'auto' | 'left-sidebar' | 'bottom-nav';

export interface StudioPreferences {
  language: AppLanguage;
  calendarMode: CalendarMode;
  weekStartDay: WeekStartDay;
  dateDisplayFormat: DateDisplayFormat;
  timeDisplayFormat: TimeDisplayFormat;
  defaultStudioRoom: string;
  theme: 'dark';
  navigationLayout: NavigationLayoutMode;
}

const DEFAULT_PREFS: StudioPreferences = {
  language: 'en',
  calendarMode: 'ethiopian',
  weekStartDay: 'monday',
  dateDisplayFormat: 'long',
  timeDisplayFormat: '12h',
  defaultStudioRoom: 'Main Studio Room',
  theme: 'dark',
  navigationLayout: 'auto',
};

const STORAGE_KEY = 'adibrass_preferences_v1';

interface PreferencesContextValue extends StudioPreferences {
  setLanguage: (lang: AppLanguage) => void;
  setCalendarMode: (mode: CalendarMode) => void;
  setTheme: (theme: 'dark') => void;
  setNavigationLayout: (layout: NavigationLayoutMode) => void;
  updatePreferences: (next: Partial<StudioPreferences>, persistToBackend?: boolean) => Promise<void>;
  t: (key: string, fallback?: string) => string;
  formatDate: (gregorianDateStr: string, overrideCalendar?: CalendarMode) => string;
  formatDateTime: (isoOrDate: string | Date | null | undefined, overrideCalendar?: CalendarMode) => string;
  formatTime: (timeStr: string) => string;
  authStrings: typeof en.auth | typeof am.auth;
  brandStrings: typeof en.brand | typeof am.brand;
}

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

function loadStoredPrefs(): StudioPreferences {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw);
    return {
      language: parsed.language === 'am' ? 'am' : 'en',
      calendarMode: parsed.calendarMode === 'gregorian' ? 'gregorian' : 'ethiopian',
      weekStartDay: parsed.weekStartDay === 'sunday' ? 'sunday' : 'monday',
      dateDisplayFormat:
        parsed.dateDisplayFormat === 'short' || parsed.dateDisplayFormat === 'numeric'
          ? parsed.dateDisplayFormat
          : 'long',
      timeDisplayFormat: parsed.timeDisplayFormat === '24h' ? '24h' : '12h',
      defaultStudioRoom:
        typeof parsed.defaultStudioRoom === 'string' && parsed.defaultStudioRoom.trim()
          ? parsed.defaultStudioRoom.trim()
          : 'Main Studio Room',
      theme: 'dark',
      navigationLayout:
        parsed.navigationLayout === 'left-sidebar' || parsed.navigationLayout === 'bottom-nav'
          ? parsed.navigationLayout
          : 'auto',
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

function enforceDarkModeDocument() {
  document.documentElement.classList.remove('theme-light');
  document.documentElement.classList.add('dark');
}

export const PreferencesProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated } = useAuth();
  const [prefs, setPrefs] = useState<StudioPreferences>(() => loadStoredPrefs());

  const saveLocal = useCallback((next: StudioPreferences) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...next, theme: 'dark' }));
    } catch {
      // Ignore storage quota errors
    }
    document.documentElement.lang = next.language;
    enforceDarkModeDocument();
  }, []);

  useEffect(() => {
    document.documentElement.lang = prefs.language;
    enforceDarkModeDocument();
  }, [prefs.language]);

  // Sync studio defaults from MongoDB when Admin signs in
  useEffect(() => {
    if (!isAuthenticated) return;
    let active = true;
    settingsService
      .get()
      .then((remote) => {
        if (!active) return;
        const merged: StudioPreferences = {
          language: remote.defaultLanguage,
          calendarMode: remote.defaultCalendar,
          weekStartDay: remote.weekStartDay,
          dateDisplayFormat: remote.dateDisplayFormat,
          timeDisplayFormat: remote.timeDisplayFormat,
          defaultStudioRoom: remote.defaultStudioRoom || 'Main Studio Room',
          theme: 'dark',
          navigationLayout:
            remote.appPreferences?.navigationLayout === 'left-sidebar' ||
            remote.appPreferences?.navigationLayout === 'bottom-nav'
              ? remote.appPreferences.navigationLayout
              : 'auto',
        };
        setPrefs(merged);
        saveLocal(merged);
      })
      .catch(() => {
        // Keep local preferences if backend/DB temporarily unavailable
      });
    return () => {
      active = false;
    };
  }, [isAuthenticated, saveLocal]);

  const updatePreferences = useCallback(
    async (partial: Partial<StudioPreferences>, persistToBackend = false) => {
      let updated: StudioPreferences = prefs;
      setPrefs((prev) => {
        updated = { ...prev, ...partial };
        saveLocal(updated);
        return updated;
      });
      if (persistToBackend && isAuthenticated) {
        await settingsService.update({
          defaultCalendar: updated.calendarMode,
          defaultLanguage: updated.language,
          weekStartDay: updated.weekStartDay,
          dateDisplayFormat: updated.dateDisplayFormat,
          timeDisplayFormat: updated.timeDisplayFormat,
          defaultStudioRoom: updated.defaultStudioRoom,
        });
      }
    },
    [prefs, saveLocal, isAuthenticated]
  );

  const setLanguage = useCallback(
    (language: AppLanguage) => {
      void updatePreferences({ language }, false);
    },
    [updatePreferences]
  );

  const setCalendarMode = useCallback(
    (calendarMode: CalendarMode) => {
      // Persist globally to BOTH localStorage AND MongoDB StudioSettings for logout/login persistence
      void updatePreferences({ calendarMode }, true);
    },
    [updatePreferences]
  );

  const setTheme = useCallback(() => {
    // Dark Mode only — enforce unconditionally
    enforceDarkModeDocument();
  }, []);

  const setNavigationLayout = useCallback(
    (navigationLayout: NavigationLayoutMode) => {
      void updatePreferences({ navigationLayout }, false);
    },
    [updatePreferences]
  );

  const t = useCallback(
    (key: string, fallback?: string) => {
      const table = prefs.language === 'am' ? am.dict : en.dict;
      return table[key] || en.dict[key] || fallback || key;
    },
    [prefs.language]
  );

  const formatDate = useCallback(
    (gregorianDateStr: string, overrideCalendar?: CalendarMode) =>
      formatDateInCalendar(
        gregorianDateStr,
        overrideCalendar || prefs.calendarMode,
        prefs.language,
        prefs.dateDisplayFormat
      ),
    [prefs.calendarMode, prefs.language, prefs.dateDisplayFormat]
  );

  const formatTime = useCallback(
    (timeStr: string) => formatTimeDisplay(timeStr, prefs.timeDisplayFormat),
    [prefs.timeDisplayFormat]
  );

  const formatDateTime = useCallback(
    (isoOrDate: string | Date | null | undefined, overrideCalendar?: CalendarMode) => {
      if (!isoOrDate) return '—';
      const dt = isoOrDate instanceof Date ? isoOrDate : new Date(isoOrDate);
      if (Number.isNaN(dt.getTime())) return '—';
      // Extract local date (YYYY-MM-DD) & HH:mm in Africa/Addis_Ababa (zero off-by-one shift!)
      const dateParts = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Africa/Addis_Ababa',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(dt);
      const timeParts = new Intl.DateTimeFormat('en-US', {
        timeZone: 'Africa/Addis_Ababa',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }).formatToParts(dt);
      const hh = String(Number(timeParts.find((p) => p.type === 'hour')?.value || 0) % 24).padStart(2, '0');
      const mm = timeParts.find((p) => p.type === 'minute')?.value || '00';
      return `${formatDateInCalendar(dateParts, overrideCalendar || prefs.calendarMode, prefs.language, prefs.dateDisplayFormat)} • ${formatTimeDisplay(`${hh}:${mm}`, prefs.timeDisplayFormat)}`;
    },
    [prefs.calendarMode, prefs.language, prefs.dateDisplayFormat, prefs.timeDisplayFormat]
  );

  return (
    <PreferencesContext.Provider
      value={{
        ...prefs,
        setLanguage,
        setCalendarMode,
        setTheme,
        setNavigationLayout,
        updatePreferences,
        t,
        formatDate,
        formatDateTime,
        formatTime,
        authStrings: prefs.language === 'am' ? am.auth : en.auth,
        brandStrings: prefs.language === 'am' ? am.brand : en.brand,
      }}
    >
      {children}
    </PreferencesContext.Provider>
  );
};

export function usePreferences() {
  const ctx = useContext(PreferencesContext);
  if (!ctx) {
    throw new Error('usePreferences must be used within a PreferencesProvider');
  }
  return ctx;
}
