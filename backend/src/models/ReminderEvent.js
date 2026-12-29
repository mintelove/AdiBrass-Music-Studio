import mongoose from 'mongoose';

export const REMINDER_TYPES = [
  'reminder_24h',
  'reminder_2h',
  'reminder_30m',
  'confirmation_pending',
  'missed_check',
];

export const REMINDER_STATUSES = [
  'Pending',
  'Processing',
  'Sent',
  'Failed',
  'Cancelled',
];

const reminderEventSchema = new mongoose.Schema(
  {
    eventKey: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    appointmentObjectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Appointment',
      required: true,
    },
    appointmentId: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },
    artistId: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },
    projectId: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },
    scheduleVersion: {
      type: Number,
      required: true,
      default: 1,
    },
    reminderType: {
      type: String,
      enum: REMINDER_TYPES,
      required: true,
    },
    minutesBefore: {
      type: Number,
      default: null,
    },
    scheduledFor: {
      type: Date,
      required: true,
    },
    status: {
      type: String,
      enum: REMINDER_STATUSES,
      default: 'Pending',
    },
    lockedAt: {
      type: Date,
      default: null,
    },
    lockedBy: {
      type: String,
      default: null,
    },
    attempts: {
      type: Number,
      default: 0,
    },
    maxAttempts: {
      type: Number,
      default: 3,
    },
    nextRetryAt: {
      type: Date,
      default: null,
    },
    lastError: {
      type: String,
      default: '',
    },
    processedAt: {
      type: Date,
      default: null,
    },
    notificationId: {
      type: String,
      default: null,
    },
    cancelReason: {
      type: String,
      default: '',
    },
  },
  {
    timestamps: true,
    collection: 'reminder_events',
    toJSON: {
      transform(_doc, ret) {
        ret.id = ret._id;
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

reminderEventSchema.index({ status: 1, scheduledFor: 1 });
reminderEventSchema.index({ appointmentId: 1, scheduleVersion: 1, status: 1 });
reminderEventSchema.index({ nextRetryAt: 1, status: 1 });

export const ReminderEvent = mongoose.model('ReminderEvent', reminderEventSchema);
