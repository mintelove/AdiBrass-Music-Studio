/**
 * Pure, deterministic reminder planning helper.
 * Computes exact UTC reminder timestamps and idempotent eventKeys
 * scoped to (appointmentId, scheduleVersion, reminderType).
 */
export function buildReminderEventKey({
  appointmentId,
  scheduleVersion,
  reminderType,
}) {
  return `apt:${String(appointmentId).toUpperCase()}:v${scheduleVersion}:${reminderType}`;
}

export function buildNotificationIdempotencyKey({
  scope,
  entityId,
  version = 1,
  event,
}) {
  return `${scope}:${String(entityId).toUpperCase()}:v${version}:${event}`;
}

export function planRemindersForAppointment({
  appointmentId,
  scheduleVersion = 1,
  startDateTime,
  endDateTime,
  contactStatus = 'Not Contacted',
  appointmentStatus = 'Scheduled',
  reminderPrefs = {},
  now = new Date(),
}) {
  // Never schedule reminders for cancelled, no-show, or completed appointments
  if (['Cancelled', 'No Show', 'Recording Completed'].includes(appointmentStatus)) {
    return [];
  }

  const startMs = new Date(startDateTime).getTime();
  const endMs = new Date(endDateTime).getTime();
  const nowMs = new Date(now).getTime();
  if (Number.isNaN(startMs) || Number.isNaN(endMs)) return [];

  const prefs = {
    enabled: reminderPrefs.enabled !== false,
    before24h: reminderPrefs.before24h !== false,
    before2h: reminderPrefs.before2h !== false,
    before30m: reminderPrefs.before30m !== false,
    confirmationPendingEnabled: reminderPrefs.confirmationPendingEnabled !== false,
    confirmationPendingHoursBefore: Number(reminderPrefs.confirmationPendingHoursBefore ?? 12),
    missedCheckEnabled: reminderPrefs.missedCheckEnabled !== false,
  };

  if (!prefs.enabled) return [];

  const planned = [];

  const pushIfFuture = (reminderType, targetMs, minutesBefore = null) => {
    if (targetMs > nowMs - 60_000) {
      planned.push({
        eventKey: buildReminderEventKey({ appointmentId, scheduleVersion, reminderType }),
        reminderType,
        minutesBefore,
        scheduledFor: new Date(targetMs),
      });
    }
  };

  if (prefs.before24h) {
    pushIfFuture('reminder_24h', startMs - 24 * 60 * 60 * 1000, 1440);
  }
  if (prefs.before2h) {
    pushIfFuture('reminder_2h', startMs - 2 * 60 * 60 * 1000, 120);
  }
  if (prefs.before30m) {
    pushIfFuture('reminder_30m', startMs - 30 * 60 * 1000, 30);
  }
  if (
    prefs.confirmationPendingEnabled &&
    contactStatus !== 'Confirmed' &&
    contactStatus !== 'Cancelled'
  ) {
    const hours = Math.max(1, prefs.confirmationPendingHoursBefore);
    pushIfFuture('confirmation_pending', startMs - hours * 60 * 60 * 1000, hours * 60);
  }
  if (prefs.missedCheckEnabled) {
    // Check 15 minutes after scheduled end time; never auto-cancels!
    pushIfFuture('missed_check', endMs + 15 * 60 * 1000, null);
  }

  return planned;
}

export function isAppointmentOverdue(appointment, now = new Date()) {
  if (!appointment?.endDateTime) return false;
  if (
    ['Recording Completed', 'Cancelled', 'No Show', 'Recording Started'].includes(
      appointment.appointmentStatus
    )
  ) {
    return false;
  }
  return new Date(appointment.endDateTime).getTime() < new Date(now).getTime();
}
