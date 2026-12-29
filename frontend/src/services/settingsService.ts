import { apiRequest } from './api';
import type { ApiSuccess } from '../types/auth';
import type {
  AppLanguage,
  CalendarMode,
  DateDisplayFormat,
  TimeDisplayFormat,
  WeekStartDay,
} from '../utils/ethiopianCalendar';
import type { NotificationPreferences } from '../types/notification';

export interface StudioSettingsRecord {
  defaultCalendar: CalendarMode;
  defaultLanguage: AppLanguage;
  weekStartDay: WeekStartDay;
  dateDisplayFormat: DateDisplayFormat;
  timeDisplayFormat: TimeDisplayFormat;
  defaultStudioRoom: string;
  studioProfile?: {
    studioName: string;
    logoUrl: string;
    address: string;
    phone: string;
    email: string;
    website: string;
    description: string;
  };
  regionalSettings?: {
    defaultTimezone: string;
    defaultCurrency: string;
  };
  appPreferences?: {
    theme: 'dark' | 'light';
    navigationLayout?: 'auto' | 'left-sidebar' | 'bottom-nav';
    defaultAppointmentDurationMinutes: number;
  };
  receiptSettings?: {
    logoUrl: string;
    headerText: string;
    footerText: string;
    contactLine: string;
    signatureLabel: string;
    numberPrefix: string;
  };
  securitySettings?: {
    sessionDurationHours: number;
    maxLoginAttempts: number;
    lockoutMinutes: number;
    minPasswordLength: number;
  };
  notificationPreferences?: NotificationPreferences;
}

export const settingsService = {
  async get(): Promise<StudioSettingsRecord> {
    const res = await apiRequest<ApiSuccess<{ settings: StudioSettingsRecord }>>(
      '/api/settings'
    );
    return res.data.settings;
  },

  async update(payload: StudioSettingsRecord) {
    const res = await apiRequest<ApiSuccess<{ settings: StudioSettingsRecord }>>(
      '/api/settings',
      { method: 'PUT', body: payload }
    );
    return { settings: res.data.settings, message: res.message || 'Settings saved.' };
  },
};
