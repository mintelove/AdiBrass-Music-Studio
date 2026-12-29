import mongoose from 'mongoose';

export const NOTIFICATION_TYPES = [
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

const notificationSchema = new mongoose.Schema(
  {
    notificationId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },
    idempotencyKey: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    type: {
      type: String,
      enum: NOTIFICATION_TYPES,
      required: true,
    },
    severity: {
      type: String,
      enum: ['info', 'success', 'warning', 'urgent'],
      default: 'info',
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },
    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 600,
    },
    relatedArtistId: {
      type: String,
      default: null,
      trim: true,
    },
    relatedProjectId: {
      type: String,
      default: null,
      trim: true,
    },
    relatedAppointmentId: {
      type: String,
      default: null,
      trim: true,
    },
    read: {
      type: Boolean,
      default: false,
    },
    readAt: {
      type: Date,
      default: null,
    },
    channelStatus: {
      inApp: {
        type: String,
        enum: ['Sent', 'Skipped'],
        default: 'Sent',
      },
      push: {
        type: String,
        enum: ['Pending', 'Processing', 'Sent', 'Failed', 'Skipped'],
        default: 'Skipped',
      },
    },
    pushAttempts: {
      type: Number,
      default: 0,
    },
    pushLastError: {
      type: String,
      default: '',
    },
    pushSentAt: {
      type: Date,
      default: null,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  {
    timestamps: true,
    collection: 'notifications',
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

notificationSchema.index({ read: 1, createdAt: -1 });
notificationSchema.index({ type: 1, createdAt: -1 });
notificationSchema.index({ relatedAppointmentId: 1 });
notificationSchema.index({ createdAt: -1 });

export const Notification = mongoose.model('Notification', notificationSchema);
