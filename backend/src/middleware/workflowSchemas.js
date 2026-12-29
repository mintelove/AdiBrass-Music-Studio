import { z } from 'zod';
import {
  APPOINTMENT_STATUSES,
  APPOINTMENT_TYPES,
  CONTACT_STATUSES,
} from '../models/Appointment.js';
import { isValidDateStr, isValidTimeStr, minutesBetweenTimes } from '../utils/dateTime.js';

const dateStrSchema = z
  .string({ required_error: 'Appointment date is required.' })
  .trim()
  .refine(isValidDateStr, 'Invalid appointment date. Use YYYY-MM-DD format.');

const timeStrSchema = z
  .string({ required_error: 'Time is required.' })
  .trim()
  .refine(isValidTimeStr, 'Invalid time format. Use HH:mm.');

const reminderSchema = z
  .object({
    enabled: z.boolean().default(true),
    minutesBefore: z.coerce.number().int().min(0).max(10080).default(60),
  })
  .optional()
  .default({ enabled: true, minutesBefore: 60 });

export const createAppointmentSchema = z
  .object({
    artistId: z.string().trim().min(1, 'Please select a registered artist.'),
    projectId: z.string().trim().min(1, 'Please select a project.'),
    appointmentDate: dateStrSchema,
    startTime: timeStrSchema,
    endTime: timeStrSchema,
    appointmentType: z.enum(APPOINTMENT_TYPES).default('Single Recording'),
    priority: z.enum(['Normal', 'Urgent']).optional(),
    studioRoom: z.string().trim().max(80).optional().default('Main Studio Room'),
    contactStatus: z.enum(CONTACT_STATUSES).optional().default('Not Contacted'),
    producerNotes: z.string().trim().max(1500).optional().default(''),
    reminderSettings: reminderSchema,
  })
  .refine((data) => minutesBetweenTimes(data.startTime, data.endTime) > 0, {
    message: 'End time must be after start time.',
    path: ['endTime'],
  });

export const updateAppointmentSchema = z
  .object({
    appointmentDate: dateStrSchema,
    startTime: timeStrSchema,
    endTime: timeStrSchema,
    appointmentType: z.enum(APPOINTMENT_TYPES),
    priority: z.enum(['Normal', 'Urgent']),
    studioRoom: z.string().trim().min(1).max(80).default('Main Studio Room'),
    contactStatus: z.enum(CONTACT_STATUSES),
    producerNotes: z.string().trim().max(1500).optional().default(''),
    reminderSettings: reminderSchema,
  })
  .refine((data) => minutesBetweenTimes(data.startTime, data.endTime) > 0, {
    message: 'End time must be after start time.',
    path: ['endTime'],
  });

export const rescheduleAppointmentSchema = z
  .object({
    appointmentDate: dateStrSchema,
    startTime: timeStrSchema,
    endTime: timeStrSchema,
    studioRoom: z.string().trim().max(80).optional(),
    priority: z.enum(['Normal', 'Urgent']).optional(),
    reason: z.string().trim().max(400).optional().default(''),
  })
  .refine((data) => minutesBetweenTimes(data.startTime, data.endTime) > 0, {
    message: 'End time must be after start time.',
    path: ['endTime'],
  });

export const updateAppointmentStatusSchema = z.object({
  status: z.enum(APPOINTMENT_STATUSES),
  note: z.string().trim().max(400).optional().default(''),
});

export const updateContactStatusSchema = z.object({
  contactStatus: z.enum(CONTACT_STATUSES),
  note: z.string().trim().max(400).optional().default(''),
});

export const notificationPreferencesSchema = z
  .object({
    pushEnabled: z.boolean().default(true),
    inAppEnabled: z.boolean().default(true),
    soundEnabled: z.boolean().default(true),
    historyRetentionDays: z.coerce.number().int().min(7).max(3650).default(90),
    reminders: z
      .object({
        enabled: z.boolean().default(true),
        before24h: z.boolean().default(true),
        before2h: z.boolean().default(true),
        before30m: z.boolean().default(true),
        confirmationPendingEnabled: z.boolean().default(true),
        confirmationPendingHoursBefore: z.coerce.number().int().min(1).max(72).default(12),
        missedCheckEnabled: z.boolean().default(true),
      })
      .optional(),
    dailyQueue: z
      .object({
        showUnconfirmedFirst: z.boolean().default(true),
        autoHighlightUrgent: z.boolean().default(true),
        upcomingDays: z.coerce.number().int().min(1).max(30).default(7),
      })
      .optional(),
  })
  .optional();

export const updateSettingsSchema = z.object({
  defaultCalendar: z.enum(['ethiopian', 'gregorian']),
  defaultLanguage: z.enum(['en', 'am']),
  weekStartDay: z.enum(['monday', 'sunday']),
  dateDisplayFormat: z.enum(['long', 'short', 'numeric']),
  timeDisplayFormat: z.enum(['12h', '24h']),
  defaultStudioRoom: z.string().trim().min(1).max(80).default('Main Studio Room'),
  studioProfile: z
    .object({
      studioName: z.string().trim().min(2).max(120).default('Adibrass Music Studio'),
      logoUrl: z.string().trim().max(500).optional().default(''),
      address: z.string().trim().max(240).optional().default(''),
      phone: z.string().trim().max(40).optional().default(''),
      email: z.string().trim().max(120).optional().default(''),
      website: z.string().trim().max(200).optional().default(''),
      description: z.string().trim().max(600).optional().default(''),
    })
    .optional(),
  regionalSettings: z
    .object({
      defaultTimezone: z.string().trim().max(60).default('Africa/Addis_Ababa'),
      defaultCurrency: z.string().trim().max(10).default('ETB'),
    })
    .optional(),
  appPreferences: z
    .object({
      theme: z.enum(['dark', 'light']).default('dark'),
      navigationLayout: z.enum(['auto', 'left-sidebar', 'bottom-nav']).default('auto'),
      defaultAppointmentDurationMinutes: z.coerce.number().int().min(15).max(720).default(90),
    })
    .optional(),
  receiptSettings: z
    .object({
      logoUrl: z.string().trim().max(500).optional().default(''),
      headerText: z.string().trim().max(200).optional().default('Official Studio Payment Receipt'),
      footerText: z.string().trim().max(300).optional().default('Thank you for choosing Adibrass Music Studio.'),
      contactLine: z.string().trim().max(200).optional().default(''),
      signatureLabel: z.string().trim().max(100).optional().default('Authorized Signature'),
      numberPrefix: z.string().trim().min(2).max(20).optional().default('ADS-RCP'),
    })
    .optional(),
  securitySettings: z
    .object({
      sessionDurationHours: z.coerce.number().int().min(1).max(72).default(8),
      maxLoginAttempts: z.coerce.number().int().min(3).max(20).default(5),
      lockoutMinutes: z.coerce.number().int().min(5).max(120).default(15),
      minPasswordLength: z.coerce.number().int().min(8).max(64).default(8),
    })
    .optional(),
  notificationPreferences: notificationPreferencesSchema,
});

export const restoreBackupSchema = z.object({
  confirmation: z
    .string({ required_error: 'Confirmation phrase is required.' })
    .refine((v) => v === 'RESTORE_DATABASE', {
      message: 'Type RESTORE_DATABASE to confirm database restore.',
    }),
});

export const resetDatabaseSchema = z
  .object({
    currentPassword: z
      .string({ required_error: 'Current admin password is required.' })
      .min(1, 'Current admin password is required.')
      .max(200),
    confirmPassword: z
      .string({ required_error: 'Password confirmation is required.' })
      .min(1, 'Password confirmation is required.')
      .max(200),
    confirmation: z
      .string({ required_error: 'Confirmation phrase is required.' })
      .trim()
      .refine((v) => v === 'RESET ENTIRE DATABASE', {
        message: 'Type RESET ENTIRE DATABASE to confirm.',
      }),
  })
  .refine((data) => data.currentPassword === data.confirmPassword, {
    message: 'Password confirmation does not match the current password.',
    path: ['confirmPassword'],
  });

export const followUpNoteSchema = z.object({
  note: z.string().trim().min(2, 'Follow-up note cannot be empty.').max(500),
});

export const registerDeviceTokenSchema = z.object({
  token: z.string().trim().min(20, 'Invalid FCM device token.').max(4096),
  platform: z.enum(['web', 'ios', 'android', 'desktop']).optional().default('web'),
  deviceLabel: z.string().trim().max(120).optional().default(''),
});

export const webPushSubscribeSchema = z.object({
  subscription: z.object({
    endpoint: z
      .string({ required_error: 'Push endpoint is required.' })
      .trim()
      .url('Invalid push subscription endpoint.')
      .max(2048)
      .refine((u) => u.startsWith('https://'), 'Push endpoint must use HTTPS.'),
    keys: z.object({
      p256dh: z.string().trim().min(16).max(512),
      auth: z.string().trim().min(8).max(256),
    }),
  }),
  platform: z.enum(['web', 'ios', 'android', 'desktop']).optional().default('web'),
  browser: z.string().trim().max(40).optional().default('other'),
  deviceLabel: z.string().trim().max(120).optional().default(''),
});

export const webPushUnsubscribeSchema = z.object({
  endpoint: z.string().trim().min(12).max(2048),
});

export const webPushTestSchema = z
  .object({
    priority: z.enum(['Normal', 'Urgent']).optional().default('Normal'),
    endpoint: z.string().trim().max(2048).optional().default(''),
    language: z.enum(['en', 'am']).optional(),
  })
  .optional()
  .default({ priority: 'Normal', endpoint: '' });
