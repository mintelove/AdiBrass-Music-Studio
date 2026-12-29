import React, { useEffect, useState } from 'react';
import { PopupLink } from '../components/PopupLink';
import {
  Activity,
  AlertCircle,
  Bell,
  Building2,
  CheckCircle2,
  DatabaseBackup,
  Globe2,
  Loader2,
  Receipt,
  Save,
  ShieldCheck,
  Shield,
} from 'lucide-react';
import { GlassCard } from '../components/GlassCard';
import { BrowserNotificationsSettings } from '../components/BrowserNotificationsSettings';
import { DatabaseResetSection } from '../components/DatabaseResetSection';
import { usePreferences } from '../contexts/PreferencesContext';
import { settingsService, type StudioSettingsRecord } from '../services/settingsService';
import { notificationService } from '../services/notificationService';
import { ApiError } from '../services/api';
import type {
  AppLanguage,
  CalendarMode,
  DateDisplayFormat,
  TimeDisplayFormat,
  WeekStartDay,
} from '../utils/ethiopianCalendar';
import type { NotificationPreferences, PushStatus } from '../types/notification';
import { cn } from '../utils/cn';

type SettingsTab = 'profile' | 'regional' | 'notifications' | 'receipts' | 'security';

const DEFAULT_NOTIF_PREFS: NotificationPreferences = {
  pushEnabled: true,
  inAppEnabled: true,
  soundEnabled: true,
  historyRetentionDays: 90,
  reminders: {
    enabled: true,
    before24h: true,
    before2h: true,
    before30m: true,
    confirmationPendingEnabled: true,
    confirmationPendingHoursBefore: 12,
    missedCheckEnabled: true,
  },
  dailyQueue: {
    showUnconfirmedFirst: true,
    autoHighlightUrgent: true,
    upcomingDays: 7,
  },
};

export const SettingsPage: React.FC = () => {
  const prefs = usePreferences();
  const { t } = prefs;
  const [activeTab, setActiveTab] = useState<SettingsTab>('profile');

  const [defaultCalendar, setDefaultCalendar] = useState<CalendarMode>(prefs.calendarMode);
  const [defaultLanguage, setDefaultLanguage] = useState<AppLanguage>(prefs.language);
  const [weekStartDay, setWeekStartDay] = useState<WeekStartDay>(prefs.weekStartDay);
  const [dateDisplayFormat, setDateDisplayFormat] = useState<DateDisplayFormat>(prefs.dateDisplayFormat);
  const [timeDisplayFormat, setTimeDisplayFormat] = useState<TimeDisplayFormat>(prefs.timeDisplayFormat);
  const [defaultStudioRoom, setDefaultStudioRoom] = useState(prefs.defaultStudioRoom);

  const [studioProfile, setStudioProfile] = useState({
    studioName: 'Adi Music Studio',
    logoUrl: '',
    address: '',
    phone: '',
    email: '',
    website: '',
    description: '',
  });
  const [appPreferences, setAppPreferences] = useState<{
    theme: 'dark';
    navigationLayout: 'auto' | 'left-sidebar' | 'bottom-nav';
    defaultAppointmentDurationMinutes: number;
  }>({
    theme: 'dark',
    navigationLayout: prefs.navigationLayout,
    defaultAppointmentDurationMinutes: 90,
  });
  const [receiptSettings, setReceiptSettings] = useState({
    logoUrl: '',
    headerText: 'Official Studio Payment Receipt',
    footerText: 'Thank you for choosing Adi Music Studio.',
    contactLine: '',
    signatureLabel: 'Authorized Signature',
    numberPrefix: 'ADS-RCP',
  });
  const [securitySettings, setSecuritySettings] = useState({
    sessionDurationHours: 8,
    maxLoginAttempts: 5,
    lockoutMinutes: 15,
    minPasswordLength: 8,
  });
  const [notifPrefs, setNotifPrefs] = useState<NotificationPreferences>(DEFAULT_NOTIF_PREFS);
  const [pushStatus, setPushStatus] = useState<PushStatus | null>(null);

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    settingsService
      .get()
      .then((s: StudioSettingsRecord) => {
        if (s.studioProfile) setStudioProfile((p) => ({ ...p, ...s.studioProfile }));
        if (s.appPreferences) {
          setAppPreferences((p) => ({ ...p, ...s.appPreferences, theme: 'dark' }));
          document.documentElement.classList.remove('theme-light');
        }
        if (s.receiptSettings) setReceiptSettings((p) => ({ ...p, ...s.receiptSettings }));
        if (s.securitySettings) setSecuritySettings((p) => ({ ...p, ...s.securitySettings }));
        if (s.notificationPreferences) {
          setNotifPrefs({
            ...DEFAULT_NOTIF_PREFS,
            ...s.notificationPreferences,
            reminders: { ...DEFAULT_NOTIF_PREFS.reminders, ...s.notificationPreferences.reminders },
            dailyQueue: { ...DEFAULT_NOTIF_PREFS.dailyQueue, ...s.notificationPreferences.dailyQueue },
          });
        }
      })
      .catch(() => {});

    notificationService.getPushStatus().then(setPushStatus).catch(() => {});
  }, []);

  const handleNavigationLayoutChange = async (layout: 'auto' | 'left-sidebar' | 'bottom-nav') => {
    const nextApp = { ...appPreferences, navigationLayout: layout };
    setAppPreferences(nextApp);
    prefs.setNavigationLayout(layout);
    setError(null);
    try {
      await settingsService.update({
        defaultCalendar,
        defaultLanguage,
        weekStartDay,
        dateDisplayFormat,
        timeDisplayFormat,
        defaultStudioRoom: defaultStudioRoom.trim() || 'Main Studio Room',
        studioProfile,
        regionalSettings: { defaultTimezone: 'Africa/Addis_Ababa', defaultCurrency: 'ETB' },
        appPreferences: nextApp,
        receiptSettings,
        securitySettings,
        notificationPreferences: notifPrefs,
      });
      setFeedback(t('settings.savedSuccess'));
    } catch {
      // Persisted locally immediately even if Atlas temporarily offline
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setFeedback(null);
    try {
      await prefs.updatePreferences(
        {
          calendarMode: defaultCalendar,
          language: defaultLanguage,
          weekStartDay,
          dateDisplayFormat,
          timeDisplayFormat,
          defaultStudioRoom: defaultStudioRoom.trim() || 'Main Studio Room',
          theme: appPreferences.theme,
          navigationLayout: appPreferences.navigationLayout,
        },
        false
      );
      await settingsService.update({
        defaultCalendar,
        defaultLanguage,
        weekStartDay,
        dateDisplayFormat,
        timeDisplayFormat,
        defaultStudioRoom: defaultStudioRoom.trim() || 'Main Studio Room',
        studioProfile,
        regionalSettings: { defaultTimezone: 'Africa/Addis_Ababa', defaultCurrency: 'ETB' },
        appPreferences,
        receiptSettings,
        securitySettings,
        notificationPreferences: notifPrefs,
      });
      setFeedback(t('settings.savedSuccess'));
    } catch (err) {
      setError(
        err instanceof ApiError
          ? `${err.message} (${t('settings.savedLocallyNote')})`
          : t('settings.savedLocallyNote')
      );
    } finally {
      setSaving(false);
    }
  };

  const tabs: Array<{ id: SettingsTab; label: string; icon: React.ElementType }> = [
    { id: 'profile', label: t('settings.tabProfile'), icon: Building2 },
    { id: 'regional', label: t('settings.tabRegional'), icon: Globe2 },
    { id: 'notifications', label: t('settings.tabNotifs'), icon: Bell },
    { id: 'receipts', label: t('settings.tabReceipts'), icon: Receipt },
    { id: 'security', label: t('settings.tabSecurity'), icon: Shield },
  ];

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-white">{t('settings.title')}</h2>
          <p className="mt-1 text-sm text-zinc-400">{t('settings.subtitle')}</p>
        </div>

        <div className="flex flex-wrap gap-2">
          <PopupLink to="/system/backups" className="studio-btn-ghost text-xs">
            <DatabaseBackup className="h-4 w-4 text-emerald-neon" />
            <span>{t('backups.title')}</span>
          </PopupLink>
          <PopupLink to="/system/activity-logs" className="studio-btn-ghost text-xs">
            <ShieldCheck className="h-4 w-4 text-cyan-300" />
            <span>{t('logs.title')}</span>
          </PopupLink>
          <PopupLink to="/system/health" className="studio-btn-ghost text-xs">
            <Activity className="h-4 w-4 text-emerald-300" />
            <span>{t('health.title')}</span>
          </PopupLink>
        </div>
      </div>

      {/* Always-Visible Navigation Position Control (persisted in localStorage + MongoDB) */}
      <GlassCard className="p-5 sm:p-6 space-y-3 border-emerald-500/25">
        <div>
          <h3 className="font-display text-base font-bold text-white">{t('navSetting.title')}</h3>
          <p className="text-xs text-zinc-400 mt-0.5">{t('navSetting.desc')}</p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {(
            [
              { id: 'auto', title: t('navSetting.auto'), desc: t('navSetting.autoDesc') },
              { id: 'left-sidebar', title: t('navSetting.left'), desc: t('navSetting.leftDesc') },
              { id: 'bottom-nav', title: t('navSetting.bottom'), desc: t('navSetting.bottomDesc') },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => void handleNavigationLayoutChange(opt.id)}
              className={cn(
                'rounded-xl border p-3.5 text-left transition-all',
                appPreferences.navigationLayout === opt.id
                  ? 'studio-card-emerald border-emerald-400/50'
                  : 'studio-surface-subtle hover:border-rose-400/40'
              )}
            >
              <div className="text-xs font-bold text-white">{opt.title}</div>
              <div className="mt-1 text-[11px] text-zinc-400 leading-snug">{opt.desc}</div>
            </button>
          ))}
        </div>
      </GlassCard>

      <div className="flex flex-wrap gap-2">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                'inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold border min-h-[40px] transition-all',
                activeTab === tab.id
                  ? 'bg-emerald-500/15 text-emerald-neon border-emerald-400/40'
                  : 'bg-white/[0.03] text-zinc-400 border-emerald-500/15 hover:text-white'
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {feedback && (
        <div className="rounded-xl border border-emerald-400/35 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-emerald-neon shrink-0" />
          <span>{feedback}</span>
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-sm text-amber-200 flex items-start gap-2">
          <AlertCircle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6">
        {activeTab === 'profile' && (
          <GlassCard className="p-6 sm:p-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs uppercase tracking-wider text-zinc-300 mb-2">Studio Name</label>
              <input
                type="text"
                value={studioProfile.studioName}
                onChange={(e) => setStudioProfile((p) => ({ ...p, studioName: e.target.value }))}
                className="studio-input"
              />
            </div>
            <div>
              <label className="block text-xs uppercase tracking-wider text-zinc-300 mb-2">Phone Number</label>
              <input
                type="tel"
                value={studioProfile.phone}
                onChange={(e) => setStudioProfile((p) => ({ ...p, phone: e.target.value }))}
                className="studio-input"
              />
            </div>
            <div>
              <label className="block text-xs uppercase tracking-wider text-zinc-300 mb-2">Email Address</label>
              <input
                type="email"
                value={studioProfile.email}
                onChange={(e) => setStudioProfile((p) => ({ ...p, email: e.target.value }))}
                className="studio-input"
              />
            </div>
            <div>
              <label className="block text-xs uppercase tracking-wider text-zinc-300 mb-2">Website</label>
              <input
                type="url"
                value={studioProfile.website}
                onChange={(e) => setStudioProfile((p) => ({ ...p, website: e.target.value }))}
                className="studio-input"
              />
            </div>
            <div>
              <label className="block text-xs uppercase tracking-wider text-zinc-300 mb-2">Logo URL</label>
              <input
                type="url"
                value={studioProfile.logoUrl}
                onChange={(e) => setStudioProfile((p) => ({ ...p, logoUrl: e.target.value }))}
                className="studio-input"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs uppercase tracking-wider text-zinc-300 mb-2">Address</label>
              <input
                type="text"
                value={studioProfile.address}
                onChange={(e) => setStudioProfile((p) => ({ ...p, address: e.target.value }))}
                className="studio-input"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs uppercase tracking-wider text-zinc-300 mb-2">Description</label>
              <textarea
                rows={3}
                value={studioProfile.description}
                onChange={(e) => setStudioProfile((p) => ({ ...p, description: e.target.value }))}
                className="studio-input min-h-[88px]"
              />
            </div>
          </GlassCard>
        )}

        {activeTab === 'regional' && (
          <GlassCard className="p-6 sm:p-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs uppercase tracking-wider text-zinc-300 mb-2">{t('settings.defaultCalendar')}</label>
              <select value={defaultCalendar} onChange={(e) => setDefaultCalendar(e.target.value as CalendarMode)} className="studio-input">
                <option value="ethiopian">{t('calendar.ethiopian')}</option>
                <option value="gregorian">{t('calendar.gregorian')}</option>
              </select>
            </div>
            <div>
              <label className="block text-xs uppercase tracking-wider text-zinc-300 mb-2">{t('settings.defaultLanguage')}</label>
              <select value={defaultLanguage} onChange={(e) => setDefaultLanguage(e.target.value as AppLanguage)} className="studio-input">
                <option value="en">English</option>
                <option value="am">አማርኛ (Amharic)</option>
              </select>
            </div>
            <div className="sm:col-span-2 pt-3 border-t border-white/10 space-y-2.5">
              <div>
                <h4 className="text-sm font-semibold text-white">{t('navSetting.title')}</h4>
                <p className="text-xs text-zinc-400">{t('navSetting.desc')}</p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {(
                  [
                    { id: 'auto', title: t('navSetting.auto'), desc: t('navSetting.autoDesc') },
                    { id: 'left-sidebar', title: t('navSetting.left'), desc: t('navSetting.leftDesc') },
                    { id: 'bottom-nav', title: t('navSetting.bottom'), desc: t('navSetting.bottomDesc') },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => void handleNavigationLayoutChange(opt.id)}
                    className={cn(
                      'rounded-xl border p-3.5 text-left transition-all',
                      appPreferences.navigationLayout === opt.id
                        ? 'studio-card-emerald border-emerald-400/50'
                        : 'studio-surface-subtle hover:border-rose-400/40'
                    )}
                  >
                    <div className="text-xs font-bold text-white">{opt.title}</div>
                    <div className="mt-1 text-[11px] text-zinc-400 leading-snug">{opt.desc}</div>
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-xs uppercase tracking-wider text-zinc-300 mb-2">{t('settings.weekStartDay')}</label>
              <select value={weekStartDay} onChange={(e) => setWeekStartDay(e.target.value as WeekStartDay)} className="studio-input">
                <option value="monday">{t('settings.monday')}</option>
                <option value="sunday">{t('settings.sunday')}</option>
              </select>
            </div>
            <div>
              <label className="block text-xs uppercase tracking-wider text-zinc-300 mb-2">{t('settings.dateFormat')}</label>
              <select value={dateDisplayFormat} onChange={(e) => setDateDisplayFormat(e.target.value as DateDisplayFormat)} className="studio-input">
                <option value="long">{t('settings.formatLong')}</option>
                <option value="short">{t('settings.formatShort')}</option>
                <option value="numeric">{t('settings.formatNumeric')}</option>
              </select>
            </div>
            <div>
              <label className="block text-xs uppercase tracking-wider text-zinc-300 mb-2">{t('settings.timeFormat')}</label>
              <select value={timeDisplayFormat} onChange={(e) => setTimeDisplayFormat(e.target.value as TimeDisplayFormat)} className="studio-input">
                <option value="12h">12-hour (AM / PM)</option>
                <option value="24h">24-hour (HH:mm)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs uppercase tracking-wider text-zinc-300 mb-2">{t('settings.studioRoom')}</label>
              <input type="text" value={defaultStudioRoom} onChange={(e) => setDefaultStudioRoom(e.target.value)} className="studio-input" />
            </div>
            <div>
              <label className="block text-xs uppercase tracking-wider text-zinc-300 mb-2">Default Session Duration (min)</label>
              <input
                type="number"
                min="15"
                max="720"
                value={appPreferences.defaultAppointmentDurationMinutes}
                onChange={(e) =>
                  setAppPreferences((p) => ({
                    ...p,
                    defaultAppointmentDurationMinutes: Number(e.target.value) || 90,
                  }))
                }
                className="studio-input"
              />
            </div>
          </GlassCard>
        )}

        {activeTab === 'notifications' && (
          <GlassCard className="p-5 sm:p-8 space-y-5">
            <BrowserNotificationsSettings />

            {pushStatus && (
              <div className="text-xs rounded-xl border border-emerald-500/20 bg-black/30 px-4 py-2.5 text-zinc-300">
                FCM: <strong>{pushStatus.fcm.configured ? 'Configured' : 'Standby'}</strong> • Web Push:{' '}
                <strong>{pushStatus.webPush?.configured ? 'Configured' : 'Not configured'}</strong> •{' '}
                {pushStatus.activeDevices} {t('push.activeDevicesLabel')}
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
              <label className="flex items-center gap-2.5 rounded-xl border border-emerald-500/20 bg-black/30 px-4 py-3 cursor-pointer">
                <input type="checkbox" checked={notifPrefs.inAppEnabled} onChange={(e) => setNotifPrefs((p) => ({ ...p, inAppEnabled: e.target.checked }))} className="accent-emerald-400" />
                <span>{t('settings.inAppEnabled')}</span>
              </label>
              <label className="flex items-center gap-2.5 rounded-xl border border-emerald-500/20 bg-black/30 px-4 py-3 cursor-pointer">
                <input type="checkbox" checked={notifPrefs.pushEnabled} onChange={(e) => setNotifPrefs((p) => ({ ...p, pushEnabled: e.target.checked }))} className="accent-emerald-400" />
                <span>{t('settings.pushEnabled')}</span>
              </label>
              <label className="flex items-center gap-2.5 rounded-xl border border-emerald-500/20 bg-black/30 px-4 py-3 cursor-pointer">
                <input type="checkbox" checked={notifPrefs.soundEnabled} onChange={(e) => setNotifPrefs((p) => ({ ...p, soundEnabled: e.target.checked }))} className="accent-emerald-400" />
                <span>{t('settings.soundEnabled')}</span>
              </label>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs pt-2">
              <label className="flex items-center gap-2 rounded-xl bg-black/25 border border-emerald-500/15 px-3 py-2.5 cursor-pointer">
                <input type="checkbox" checked={notifPrefs.reminders.before24h} onChange={(e) => setNotifPrefs((p) => ({ ...p, reminders: { ...p.reminders, before24h: e.target.checked } }))} className="accent-emerald-400" />
                <span>{t('settings.remind24h')}</span>
              </label>
              <label className="flex items-center gap-2 rounded-xl bg-black/25 border border-emerald-500/15 px-3 py-2.5 cursor-pointer">
                <input type="checkbox" checked={notifPrefs.reminders.before2h} onChange={(e) => setNotifPrefs((p) => ({ ...p, reminders: { ...p.reminders, before2h: e.target.checked } }))} className="accent-emerald-400" />
                <span>{t('settings.remind2h')}</span>
              </label>
              <label className="flex items-center gap-2 rounded-xl bg-black/25 border border-emerald-500/15 px-3 py-2.5 cursor-pointer">
                <input type="checkbox" checked={notifPrefs.reminders.before30m} onChange={(e) => setNotifPrefs((p) => ({ ...p, reminders: { ...p.reminders, before30m: e.target.checked } }))} className="accent-emerald-400" />
                <span>{t('settings.remind30m')}</span>
              </label>
            </div>
          </GlassCard>
        )}

        {activeTab === 'receipts' && (
          <GlassCard className="p-6 sm:p-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs uppercase tracking-wider text-zinc-300 mb-2">Receipt Number Prefix</label>
              <input type="text" value={receiptSettings.numberPrefix} onChange={(e) => setReceiptSettings((p) => ({ ...p, numberPrefix: e.target.value }))} className="studio-input font-mono" />
            </div>
            <div>
              <label className="block text-xs uppercase tracking-wider text-zinc-300 mb-2">Signature Label</label>
              <input type="text" value={receiptSettings.signatureLabel} onChange={(e) => setReceiptSettings((p) => ({ ...p, signatureLabel: e.target.value }))} className="studio-input" />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs uppercase tracking-wider text-zinc-300 mb-2">Receipt Header</label>
              <input type="text" value={receiptSettings.headerText} onChange={(e) => setReceiptSettings((p) => ({ ...p, headerText: e.target.value }))} className="studio-input" />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs uppercase tracking-wider text-zinc-300 mb-2">Receipt Footer</label>
              <input type="text" value={receiptSettings.footerText} onChange={(e) => setReceiptSettings((p) => ({ ...p, footerText: e.target.value }))} className="studio-input" />
            </div>
          </GlassCard>
        )}

        {activeTab === 'security' && (
          <GlassCard className="p-6 sm:p-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs uppercase tracking-wider text-zinc-300 mb-2">Session Expiration (hours)</label>
              <input type="number" min="1" max="72" value={securitySettings.sessionDurationHours} onChange={(e) => setSecuritySettings((p) => ({ ...p, sessionDurationHours: Number(e.target.value) || 8 }))} className="studio-input" />
            </div>
            <div>
              <label className="block text-xs uppercase tracking-wider text-zinc-300 mb-2">Max Failed Login Attempts</label>
              <input type="number" min="3" max="20" value={securitySettings.maxLoginAttempts} onChange={(e) => setSecuritySettings((p) => ({ ...p, maxLoginAttempts: Number(e.target.value) || 5 }))} className="studio-input" />
            </div>
            <div>
              <label className="block text-xs uppercase tracking-wider text-zinc-300 mb-2">Account Lockout (minutes)</label>
              <input type="number" min="5" max="120" value={securitySettings.lockoutMinutes} onChange={(e) => setSecuritySettings((p) => ({ ...p, lockoutMinutes: Number(e.target.value) || 15 }))} className="studio-input" />
            </div>
            <div>
              <label className="block text-xs uppercase tracking-wider text-zinc-300 mb-2">Min Password Length</label>
              <input type="number" min="8" max="64" value={securitySettings.minPasswordLength} onChange={(e) => setSecuritySettings((p) => ({ ...p, minPasswordLength: Number(e.target.value) || 8 }))} className="studio-input" />
            </div>
            <p className="sm:col-span-2 text-xs text-zinc-400">
              Passwords, JWT secrets, database URIs, and Firebase keys are never stored in system settings.
            </p>
          </GlassCard>
        )}

        <div className="flex justify-end">
          <button type="submit" disabled={saving} className="studio-btn-primary">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            <span>{t('settings.saveButton')}</span>
          </button>
        </div>
      </form>

      {/* Secondary Modules (moved out of main sidebar to keep navigation simple) */}
      <GlassCard className="p-5 sm:p-6 space-y-4">
        <div>
          <h3 className="font-display text-base font-semibold text-white">
            {t('settings.moreTools')}
          </h3>
          <p className="text-xs text-zinc-400 mt-0.5">{t('settings.moreToolsDesc')}</p>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
          {[
            { label: t('nav.music-projects'), to: '/music-projects' },
            { label: t('nav.music-genres'), to: '/music-genres' },
            { label: t('nav.notifications'), to: '/notifications' },
            { label: t('payments.expensesNav'), to: '/expenses' },
            { label: t('payments.reportsNav'), to: '/financial-reports' },
            { label: t('backups.title'), to: '/system/backups' },
            { label: t('logs.title'), to: '/system/activity-logs' },
            { label: t('health.title'), to: '/system/health' },
            { label: t('security.title'), to: '/system/security' },
          ].map((tool) => (
            <PopupLink
              key={tool.to}
              to={tool.to}
              className="rounded-xl border border-white/10 bg-black/30 px-3.5 py-3 text-xs font-medium text-zinc-200 hover:border-emerald-400/40 hover:text-emerald-neon transition-colors text-center"
            >
              {tool.label}
            </PopupLink>
          ))}
        </div>
      </GlassCard>

      {/* Danger Zone — Full Business Database Reset with Double Password Confirmation */}
      <DatabaseResetSection />
    </div>
  );
};
