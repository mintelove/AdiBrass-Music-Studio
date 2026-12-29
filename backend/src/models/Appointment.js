import mongoose from 'mongoose';

export const APPOINTMENT_TYPES = [
  'Single Recording',
  'Album Recording',
  'Vocal Recording',
  'Instrument Recording',
  'Other',
];

export const CONTACT_STATUSES = [
  'Not Contacted',
  'Contacted',
  'Confirmed',
  'Rescheduling Requested',
  'Cancelled',
];

export const APPOINTMENT_STATUSES = [
  'Scheduled',
  'Confirmed',
  'Artist Arrived',
  'Recording Started',
  'Recording Completed',
  'Rescheduled',
  'Cancelled',
  'No Show',
];

export const BLOCKING_APPOINTMENT_STATUSES = [
  'Scheduled',
  'Confirmed',
  'Artist Arrived',
  'Recording Started',
  'Rescheduled',
];

const statusHistorySchema = new mongoose.Schema(
  {
    previousStatus: { type: String, default: null },
    status: { type: String, required: true },
    changedAt: { type: Date, default: Date.now },
    note: { type: String, default: '', trim: true, maxlength: 400 },
    changedBy: { type: String, default: 'admin', trim: true },
  },
  { _id: false }
);

const rescheduleHistorySchema = new mongoose.Schema(
  {
    previousDate: { type: String, required: true },
    previousStartTime: { type: String, required: true },
    previousEndTime: { type: String, required: true },
    previousStartDateTime: { type: Date, required: true },
    previousEndDateTime: { type: Date, required: true },
    newDate: { type: String, required: true },
    newStartTime: { type: String, required: true },
    newEndTime: { type: String, required: true },
    reason: { type: String, default: '', trim: true, maxlength: 400 },
    changedAt: { type: Date, default: Date.now },
    changedBy: { type: String, default: 'admin', trim: true },
  },
  { _id: false }
);

const appointmentSchema = new mongoose.Schema(
  {
    appointmentId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },
    artistObjectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Artist',
      required: true,
    },
    artistId: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },
    artistNameSnapshot: {
      type: String,
      required: true,
      trim: true,
    },
    artistPhoneSnapshot: {
      type: String,
      required: true,
      trim: true,
    },
    projectObjectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'MusicProject',
      required: true,
    },
    projectId: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },
    projectNameSnapshot: {
      type: String,
      required: true,
      trim: true,
    },
    projectType: {
      type: String,
      enum: ['Single', 'Album'],
      required: true,
    },
    genreId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'MusicGenre',
      required: true,
    },
    genreName: {
      type: String,
      required: true,
      trim: true,
    },
    // Canonical local date string in Africa/Addis_Ababa (YYYY-MM-DD)
    appointmentDate: {
      type: String,
      required: true,
      match: [/^\d{4}-\d{2}-\d{2}$/, 'Invalid appointment date format (YYYY-MM-DD)'],
    },
    startTime: {
      type: String,
      required: true,
      match: [/^([01]\d|2[0-3]):[0-5]\d$/, 'Invalid start time format (HH:mm)'],
    },
    endTime: {
      type: String,
      required: true,
      match: [/^([01]\d|2[0-3]):[0-5]\d$/, 'Invalid end time format (HH:mm)'],
    },
    startDateTime: {
      type: Date,
      required: true,
    },
    endDateTime: {
      type: Date,
      required: true,
    },
    durationMinutes: {
      type: Number,
      required: true,
      min: 1,
    },
    timezone: {
      type: String,
      default: 'Africa/Addis_Ababa',
    },
    appointmentType: {
      type: String,
      enum: APPOINTMENT_TYPES,
      default: 'Single Recording',
    },
    priority: {
      type: String,
      enum: ['Normal', 'Urgent'],
      default: 'Normal',
    },
    studioRoom: {
      type: String,
      default: 'Main Studio Room',
      trim: true,
      maxlength: 80,
    },
    contactStatus: {
      type: String,
      enum: CONTACT_STATUSES,
      default: 'Not Contacted',
    },
    appointmentStatus: {
      type: String,
      enum: APPOINTMENT_STATUSES,
      default: 'Scheduled',
    },
    producerNotes: {
      type: String,
      default: '',
      trim: true,
      maxlength: 1500,
    },
    reminderSettings: {
      enabled: { type: Boolean, default: true },
      minutesBefore: { type: Number, default: 60, min: 0, max: 10080 },
    },
    statusHistory: {
      type: [statusHistorySchema],
      default: [],
    },
    rescheduleHistory: {
      type: [rescheduleHistorySchema],
      default: [],
    },
    createdBy: {
      type: String,
      default: 'admin',
      trim: true,
    },
    updatedBy: {
      type: String,
      default: 'admin',
      trim: true,
    },
    cancelledAt: {
      type: Date,
      default: null,
    },
    scheduleVersion: {
      type: Number,
      default: 1,
      min: 1,
    },
    arrivalAcknowledgedAt: {
      type: Date,
      default: null,
    },
    arrivalAcknowledgedBy: {
      type: String,
      default: '',
      trim: true,
    },
    arrivalAcknowledgedVersion: {
      type: Number,
      default: null,
    },
    missedDetectedAt: {
      type: Date,
      default: null,
    },
    recordingStartedAt: {
      type: Date,
      default: null,
    },
    followUpNotes: {
      type: [
        new mongoose.Schema(
          {
            note: { type: String, required: true, trim: true, maxlength: 500 },
            addedBy: { type: String, default: 'admin', trim: true },
            addedAt: { type: Date, default: Date.now },
          },
          { _id: false }
        ),
      ],
      default: [],
    },
  },
  {
    timestamps: true,
    collection: 'appointments',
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

appointmentSchema.index({ studioRoom: 1, appointmentStatus: 1, startDateTime: 1, endDateTime: 1 });
appointmentSchema.index({ appointmentDate: 1, startDateTime: 1 });
appointmentSchema.index({ artistObjectId: 1, startDateTime: -1 });
appointmentSchema.index({ projectObjectId: 1, startDateTime: -1 });
appointmentSchema.index({ appointmentStatus: 1, startDateTime: 1 });

export const Appointment = mongoose.model('Appointment', appointmentSchema);
