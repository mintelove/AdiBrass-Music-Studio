import os from 'os';
import { Notification } from '../models/Notification.js';
import { ReminderEvent } from '../models/ReminderEvent.js';
import { Appointment } from '../models/Appointment.js';
import { StudioSettings } from '../models/StudioSettings.js';
import { getNextSequenceId } from '../utils/idGenerator.js';
import {
  buildNotificationIdempotencyKey,
  planRemindersForAppointment,
} from '../utils/reminderPlanner.js';
import { sendPushToAdminDevices } from './firebaseService.js';
import { sendWebPushToAdmin } from './webPushService.js';
import { buildRecordingNotificationCopy } from '../utils/ethiopianDate.js';
import { logger } from '../utils/logger.js';

const WORKER_ID = `${os.hostname()}-${process.pid}`;
const LOCK_TTL_MS = 2 * 60 * 1000;

export async function getNotificationPreferences() {
  const settings = await StudioSettings.findOne({ key: 'global' }).lean();
  const prefs = settings?.notificationPreferences || {};
  return {
    pushEnabled: prefs.pushEnabled !== false,
    inAppEnabled: prefs.inAppEnabled !== false,
    soundEnabled: prefs.soundEnabled !== false,
    historyRetentionDays: prefs.historyRetentionDays || 90,
    reminders: {
      enabled: prefs.reminders?.enabled !== false,
      before24h: prefs.reminders?.before24h !== false,
      before2h: prefs.reminders?.before2h !== false,
      before30m: prefs.reminders?.before30m !== false,
      confirmationPendingEnabled: prefs.reminders?.confirmationPendingEnabled !== false,
      confirmationPendingHoursBefore: prefs.reminders?.confirmationPendingHoursBefore || 12,
      missedCheckEnabled: prefs.reminders?.missedCheckEnabled !== false,
    },
    dailyQueue: {
      showUnconfirmedFirst: prefs.dailyQueue?.showUnconfirmedFirst !== false,
      autoHighlightUrgent: prefs.dailyQueue?.autoHighlightUrgent !== false,
      upcomingDays: prefs.dailyQueue?.upcomingDays || 7,
    },
  };
}

/**
 * Creates a notification idempotently using a unique DB-enforced idempotencyKey.
 * Safe across restarts, multiple instances, and repeated requests.
 */
export async function createNotificationIdempotent({
  idempotencyKey,
  type,
  severity = 'info',
  title,
  message,
  relatedArtistId = null,
  relatedProjectId = null,
  relatedAppointmentId = null,
  metadata = {},
}) {
  try {
    const existing = await Notification.findOne({ idempotencyKey });
    if (existing) {
      return { notification: existing, created: false };
    }

    const prefs = await getNotificationPreferences();
    if (!prefs.inAppEnabled && !prefs.pushEnabled) {
      return { notification: null, created: false, skipped: true };
    }

    const notificationId = await getNextSequenceId('notification', 'ADS-NTF', 4);
    let doc;
    try {
      doc = await Notification.create({
        notificationId,
        idempotencyKey,
        type,
        severity,
        title,
        message,
        relatedArtistId,
        relatedProjectId,
        relatedAppointmentId,
        channelStatus: {
          inApp: prefs.inAppEnabled ? 'Sent' : 'Skipped',
          push: prefs.pushEnabled ? 'Pending' : 'Skipped',
        },
        metadata,
      });
    } catch (err) {
      if (err.code === 11000) {
        const dup = await Notification.findOne({ idempotencyKey });
        return { notification: dup, created: false };
      }
      throw err;
    }

    // Attempt real browser push delivery (W3C Web Push VAPID + optional FCM) if enabled
    if (prefs.pushEnabled) {
      const settingsDoc = await StudioSettings.findOne({ key: 'global' })
        .select('defaultCalendar defaultLanguage timeDisplayFormat')
        .lean();
      const calendar = settingsDoc?.defaultCalendar || 'ethiopian';
      const language = settingsDoc?.defaultLanguage || 'en';
      const timeFormat = settingsDoc?.timeDisplayFormat || '12h';

      const targetUrl = relatedAppointmentId
        ? `/appointments/${relatedAppointmentId}`
        : relatedArtistId
        ? `/artists/${relatedArtistId}`
        : relatedProjectId
        ? `/projects/${relatedProjectId}`
        : '/notifications';

      const isUrgent =
        severity === 'urgent' ||
        metadata?.priority === 'Urgent' ||
        type === 'urgent_project_attention' ||
        type === 'appointment_missed';
      const priority = isUrgent ? 'Urgent' : 'Normal';

      let pushTitle = title;
      let pushBody = message;
      if (metadata?.pushTitleOverride && metadata?.pushBodyOverride) {
        pushTitle = metadata.pushTitleOverride;
        pushBody = metadata.pushBodyOverride;
      } else if (metadata?.artistName && (metadata?.appointmentDate || metadata?.startTime)) {
        const formatted = buildRecordingNotificationCopy({
          headingEn: metadata.headingEn || 'Recording Session Reminder',
          headingAm: metadata.headingAm || 'የቀረጻ ቀጠሮ ማስታወሻ',
          artistName: metadata.artistName,
          appointmentDate: metadata.appointmentDate,
          startTime: metadata.startTime,
          endTime: metadata.endTime,
          appointmentType: metadata.appointmentType,
          priority,
          calendar,
          language,
          timeFormat,
        });
        pushTitle = formatted.title;
        pushBody = formatted.message;
      } else {
        pushTitle = isUrgent ? `🔴 ${title}` : `🟢 ${title}`;
      }

      const [webPushRes, fcmRes] = await Promise.all([
        sendWebPushToAdmin({
          title: pushTitle,
          body: pushBody,
          url: targetUrl,
          tag: idempotencyKey,
          priority,
          type,
          notificationId: doc.notificationId,
          relatedArtistId: relatedArtistId || '',
          relatedAppointmentId: relatedAppointmentId || '',
          relatedProjectId: relatedProjectId || '',
        }),
        sendPushToAdminDevices({
          title: pushTitle,
          message: pushBody,
          data: {
            url: targetUrl,
            notificationId: doc.notificationId,
            type,
            priority,
            relatedArtistId: relatedArtistId || '',
            relatedProjectId: relatedProjectId || '',
            relatedAppointmentId: relatedAppointmentId || '',
          },
        }),
      ]);

      const anySent = webPushRes.status === 'Sent' || fcmRes.status === 'Sent';
      const anyFailed = webPushRes.status === 'Failed' || fcmRes.status === 'Failed';
      doc.channelStatus.push = anySent ? 'Sent' : anyFailed ? 'Failed' : 'Skipped';
      doc.pushAttempts =
        (webPushRes.status === 'Skipped' ? 0 : 1) + (fcmRes.status === 'Skipped' ? 0 : 1);
      doc.pushLastError = anySent
        ? ''
        : [webPushRes.error, fcmRes.error].filter(Boolean).join(' | ').slice(0, 300);
      if (anySent) {
        doc.pushSentAt = new Date();
      }
      await doc.save();
    }

    return { notification: doc, created: true };
  } catch (err) {
    logger.error('Failed to create notification', {
      idempotencyKey,
      type,
      reason: err.message,
    });
    return { notification: null, created: false, error: err.message };
  }
}

export async function cancelRemindersForAppointment(
  appointmentId,
  reason = 'Superseded or cancelled'
) {
  const result = await ReminderEvent.updateMany(
    {
      appointmentId: String(appointmentId).toUpperCase(),
      status: { $in: ['Pending', 'Failed'] },
    },
    {
      $set: {
        status: 'Cancelled',
        cancelReason: reason,
        lockedAt: null,
        lockedBy: null,
      },
    }
  );
  return result.modifiedCount || 0;
}

export async function scheduleRemindersForAppointment(appointment) {
  if (!appointment) return [];

  // Invalidate any stale pending reminders from prior schedules
  await ReminderEvent.updateMany(
    {
      appointmentId: appointment.appointmentId,
      scheduleVersion: { $lt: appointment.scheduleVersion || 1 },
      status: { $in: ['Pending', 'Failed'] },
    },
    {
      $set: {
        status: 'Cancelled',
        cancelReason: 'Appointment rescheduled',
      },
    }
  );

  const prefs = await getNotificationPreferences();
  const planned = planRemindersForAppointment({
    appointmentId: appointment.appointmentId,
    scheduleVersion: appointment.scheduleVersion || 1,
    startDateTime: appointment.startDateTime,
    endDateTime: appointment.endDateTime,
    contactStatus: appointment.contactStatus,
    appointmentStatus: appointment.appointmentStatus,
    reminderPrefs: prefs.reminders,
  });

  for (const item of planned) {
    await ReminderEvent.updateOne(
      { eventKey: item.eventKey },
      {
        $setOnInsert: {
          eventKey: item.eventKey,
          appointmentObjectId: appointment._id,
          appointmentId: appointment.appointmentId,
          artistId: appointment.artistId,
          projectId: appointment.projectId,
          scheduleVersion: appointment.scheduleVersion || 1,
          reminderType: item.reminderType,
          minutesBefore: item.minutesBefore,
          scheduledFor: item.scheduledFor,
          status: 'Pending',
          attempts: 0,
          maxAttempts: 3,
        },
      },
      { upsert: true }
    );
  }

  return planned;
}

function buildReminderNotificationPayload(event, appointment) {
  const base = {
    idempotencyKey: event.eventKey,
    relatedArtistId: appointment.artistId,
    relatedProjectId: appointment.projectId,
    relatedAppointmentId: appointment.appointmentId,
    metadata: {
      artistName: appointment.artistNameSnapshot,
      appointmentDate: appointment.appointmentDate,
      startTime: appointment.startTime,
      endTime: appointment.endTime,
      appointmentType: appointment.appointmentType,
      priority: appointment.priority || 'Normal',
      scheduleVersion: event.scheduleVersion,
      reminderType: event.reminderType,
      headingEn:
        event.reminderType === 'reminder_24h'
          ? 'Tomorrow Recording Session'
          : event.reminderType === 'reminder_2h'
          ? 'Session in 2 Hours'
          : event.reminderType === 'reminder_30m'
          ? 'Recording Starts in 30 Min'
          : event.reminderType === 'confirmation_pending'
          ? 'Artist Confirmation Needed'
          : 'Missed Recording Session',
      headingAm:
        event.reminderType === 'reminder_24h'
          ? 'የነገ የቀረጻ ቀጠሮ'
          : event.reminderType === 'reminder_2h'
          ? 'ቀጠሮ በ2 ሰዓት ውስጥ'
          : event.reminderType === 'reminder_30m'
          ? 'ቀረጻ በ30 ደቂቃ ውስጥ ይጀምራል'
          : event.reminderType === 'confirmation_pending'
          ? 'የአርቲስት ማረጋገጫ ያስፈልጋል'
          : 'ያለፈ የቀረጻ ቀጠሮ',
    },
  };

  switch (event.reminderType) {
    case 'reminder_24h':
      return {
        ...base,
        type: 'upcoming_appointment_reminder',
        severity: 'info',
        title: `Upcoming Session Tomorrow: ${appointment.artistNameSnapshot}`,
        message: `${appointment.projectNameSnapshot} (${appointment.appointmentId}) is scheduled for ${appointment.appointmentDate} at ${appointment.startTime}.`,
      };
    case 'reminder_2h':
      return {
        ...base,
        type: 'upcoming_appointment_reminder',
        severity: 'warning',
        title: `Session in 2 Hours: ${appointment.artistNameSnapshot}`,
        message: `${appointment.projectNameSnapshot} starts at ${appointment.startTime} in ${appointment.studioRoom}.`,
      };
    case 'reminder_30m':
      return {
        ...base,
        type: 'appointment_starting_soon',
        severity: appointment.priority === 'Urgent' ? 'urgent' : 'warning',
        title: `Starting Soon (30m): ${appointment.artistNameSnapshot}`,
        message: `${appointment.projectNameSnapshot} (${appointment.appointmentId}) begins at ${appointment.startTime}.`,
      };
    case 'confirmation_pending':
      return {
        ...base,
        type: 'artist_confirmation_pending',
        severity: 'warning',
        title: `Confirmation Pending: ${appointment.artistNameSnapshot}`,
        message: `Artist has not confirmed ${appointment.projectNameSnapshot} scheduled for ${appointment.appointmentDate} at ${appointment.startTime}.`,
      };
    case 'missed_check':
    default:
      return {
        ...base,
        type: 'appointment_missed',
        severity: 'urgent',
        title: `Missed Session Alert: ${appointment.artistNameSnapshot}`,
        message: `${appointment.projectNameSnapshot} (${appointment.appointmentDate} ${appointment.startTime}–${appointment.endTime}) passed without completion.`,
      };
  }
}

/**
 * Atomically claims and processes due reminder events (multi-instance safe).
 */
export async function processDueReminders({ now = new Date(), limit = 25 } = {}) {
  const stats = { claimed: 0, sent: 0, cancelled: 0, failed: 0 };
  const staleLockBefore = new Date(now.getTime() - LOCK_TTL_MS);

  for (let i = 0; i < limit; i += 1) {
    const event = await ReminderEvent.findOneAndUpdate(
      {
        $or: [
          { status: 'Pending', scheduledFor: { $lte: now } },
          {
            status: 'Failed',
            $expr: { $lt: ['$attempts', '$maxAttempts'] },
            nextRetryAt: { $lte: now },
          },
          { status: 'Processing', lockedAt: { $lte: staleLockBefore } },
        ],
      },
      {
        $set: {
          status: 'Processing',
          lockedAt: now,
          lockedBy: WORKER_ID,
        },
        $inc: { attempts: 1 },
      },
      { new: true, sort: { scheduledFor: 1 } }
    );

    if (!event) break;
    stats.claimed += 1;

    try {
      const appointment = await Appointment.findById(event.appointmentObjectId);
      if (
        !appointment ||
        (appointment.scheduleVersion || 1) !== event.scheduleVersion ||
        ['Cancelled', 'No Show', 'Recording Completed'].includes(appointment.appointmentStatus)
      ) {
        event.status = 'Cancelled';
        event.cancelReason = 'Appointment cancelled, completed, or rescheduled';
        event.processedAt = new Date();
        event.lockedAt = null;
        event.lockedBy = null;
        await event.save();
        stats.cancelled += 1;
        continue;
      }

      if (
        event.reminderType === 'confirmation_pending' &&
        appointment.contactStatus === 'Confirmed'
      ) {
        event.status = 'Cancelled';
        event.cancelReason = 'Artist already confirmed';
        event.processedAt = new Date();
        event.lockedAt = null;
        event.lockedBy = null;
        await event.save();
        stats.cancelled += 1;
        continue;
      }

      if (event.reminderType === 'missed_check') {
        if (appointment.appointmentStatus === 'Recording Started') {
          event.status = 'Cancelled';
          event.cancelReason = 'Recording already started';
          event.processedAt = new Date();
          event.lockedAt = null;
          event.lockedBy = null;
          await event.save();
          stats.cancelled += 1;
          continue;
        }
        if (!appointment.missedDetectedAt) {
          appointment.missedDetectedAt = new Date();
          await appointment.save();
        }
      }

      const payload = buildReminderNotificationPayload(event, appointment);
      const { notification, error } = await createNotificationIdempotent(payload);

      if (!notification && error) {
        throw new Error(error);
      }

      event.status = 'Sent';
      event.notificationId = notification?.notificationId || null;
      event.processedAt = new Date();
      event.lastError = '';
      event.lockedAt = null;
      event.lockedBy = null;
      await event.save();
      stats.sent += 1;
    } catch (err) {
      const retryDelayMs = Math.min(30 * 60 * 1000, 60 * 1000 * Math.pow(2, event.attempts));
      event.status = 'Failed';
      event.lastError = err.message;
      event.nextRetryAt = new Date(Date.now() + retryDelayMs);
      event.lockedAt = null;
      event.lockedBy = null;
      await event.save();
      stats.failed += 1;
      logger.error('Reminder event processing failed', {
        eventKey: event.eventKey,
        attempt: event.attempts,
        reason: err.message,
      });
    }
  }

  return stats;
}

export { buildNotificationIdempotencyKey };
