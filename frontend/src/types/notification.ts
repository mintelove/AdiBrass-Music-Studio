export type NotificationType =
  | 'appointment_scheduled'
  | 'appointment_rescheduled'
  | 'appointment_cancelled'
  | 'artist_confirmation_pending'
  | 'upcoming_appointment_reminder'
  | 'appointment_starting_soon'
  | 'appointment_missed'
  | 'recording_started'
  | 'recording_completed'
  | 'urgent_project_attention';

export const NOTIFICATION_TYPES: NotificationType[] = [
  'appointment_scheduled',
  'appointment_rescheduled',
  'appointment_cancelled',
  'artist_confirmation_pending',
  'upcoming_appointment_reminder',
  'appointment_starting_soon',
  'appointment_missed',
  'recording_started',
  'recording_completed',
  'urgent_project_attention',
];

export interface StudioNotification {
  id: string;
  notificationId: string;
  idempotencyKey: string;
  type: NotificationType;
  severity: 'info' | 'success' | 'warning' | 'urgent';
  title: string;
  message: string;
  relatedArtistId: string | null;
  relatedProjectId: string | null;
  relatedAppointmentId: string | null;
  read: boolean;
  readAt: string | null;
  channelStatus: {
    inApp: 'Sent' | 'Skipped';
    push: 'Pending' | 'Processing' | 'Sent' | 'Failed' | 'Skipped';
  };
  pushAttempts: number;
  pushLastError: string;
  pushSentAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface NotificationPreferences {
  pushEnabled: boolean;
  inAppEnabled: boolean;
  soundEnabled: boolean;
  historyRetentionDays: number;
  reminders: {
    enabled: boolean;
    before24h: boolean;
    before2h: boolean;
    before30m: boolean;
    confirmationPendingEnabled: boolean;
    confirmationPendingHoursBefore: number;
    missedCheckEnabled: boolean;
  };
  dailyQueue: {
    showUnconfirmedFirst: boolean;
    autoHighlightUrgent: boolean;
    upcomingDays: number;
  };
}

export interface PushDeviceInfo {
  id: string;
  platform: 'web' | 'ios' | 'android' | 'desktop';
  browser: string;
  deviceLabel: string;
  lastSeenAt: string;
  lastSuccessAt: string | null;
  lastError: string;
}

export interface PushStatus {
  fcm: {
    configured: boolean;
    hasEnvCredentials: boolean;
    lastError: string | null;
  };
  webPush?: {
    configured: boolean;
    hasEnvKeys: boolean;
    lastError: string | null;
    activeSubscriptions: number;
    devices: PushDeviceInfo[];
  };
  activeDevices: number;
}

export type BrowserPushStatus =
  | 'enabled'
  | 'permission-required'
  | 'blocked'
  | 'unsupported'
  | 'disabled';

export interface WebPushTestResult {
  delivered: boolean;
  totalSent: number;
  totalFailed: number;
  webPush: { status: string; sentCount: number; failureCount: number; error: string };
  fcm: { status: string; sentCount: number; failureCount: number; error: string };
  preview: { title: string; body: string; priority: 'Normal' | 'Urgent' };
}
