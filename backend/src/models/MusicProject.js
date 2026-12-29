import mongoose from 'mongoose';

export const PROJECT_STATUSES = [
  'Registered',
  'Planning',
  'Awaiting Artist Contact',
  'Appointment Scheduled',
  'Ready for Recording',
  'In Recording',
  'Recording Completed',
  'Mixing',
  'Mastering',
  'Completed',
  'Cancelled',
];

export const TRACK_STATUSES = [
  'Pending',
  'In Recording',
  'Recording Completed',
  'Mixing',
  'Mastering',
  'Completed',
];

const durationSchema = new mongoose.Schema(
  {
    hours: { type: Number, default: 0, min: 0, max: 500 },
    minutes: { type: Number, default: 0, min: 0, max: 59 },
    totalMinutes: { type: Number, default: 0, min: 0 },
  },
  { _id: false }
);

const statusHistorySchema = new mongoose.Schema(
  {
    previousStatus: { type: String, default: null },
    status: { type: String, enum: PROJECT_STATUSES, required: true },
    changedAt: { type: Date, default: Date.now },
    note: { type: String, default: '', trim: true, maxlength: 300 },
    changedBy: { type: String, default: 'admin', trim: true },
  },
  { _id: false }
);

const albumTrackSchema = new mongoose.Schema(
  {
    trackId: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },
    trackNumber: {
      type: Number,
      required: true,
      min: 1,
    },
    trackName: {
      type: String,
      required: [true, 'Track name is required'],
      trim: true,
      maxlength: 140,
    },
    genreId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'MusicGenre',
      default: null,
    },
    genreName: {
      type: String,
      required: true,
      trim: true,
    },
    estimatedDuration: {
      type: durationSchema,
      default: () => ({ hours: 0, minutes: 0, totalMinutes: 0 }),
    },
    notes: {
      type: String,
      default: '',
      trim: true,
      maxlength: 600,
    },
    status: {
      type: String,
      enum: TRACK_STATUSES,
      default: 'Pending',
    },
  },
  {
    _id: false,
    timestamps: true,
  }
);

const musicProjectSchema = new mongoose.Schema(
  {
    projectId: {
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
    projectName: {
      type: String,
      required: [true, 'Project name is required'],
      trim: true,
      minlength: 2,
      maxlength: 140,
    },
    normalizedProjectName: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
    projectType: {
      type: String,
      enum: ['Single', 'Album'],
      required: true,
      immutable: true,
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
    priority: {
      type: String,
      enum: ['Normal', 'Urgent'],
      default: 'Normal',
    },
    estimatedDuration: {
      type: durationSchema,
      required: true,
    },
    totalProjectPrice: {
      type: Number,
      required: true,
      min: [0.01, 'Total project price must be greater than zero'],
    },
    initialPayment: {
      type: Number,
      required: true,
      min: [0, 'Initial payment cannot be negative'],
      default: 0,
    },
    totalPaymentsReceived: {
      type: Number,
      required: true,
      min: [0, 'Total payments received cannot be negative'],
      default: 0,
    },
    totalRefunds: {
      type: Number,
      required: true,
      min: [0, 'Total refunds cannot be negative'],
      default: 0,
    },
    remainingBalance: {
      type: Number,
      required: true,
      min: [0, 'Remaining balance cannot be negative'],
    },
    paymentStatus: {
      type: String,
      enum: ['Unpaid', 'Partially Paid', 'Paid', 'Overpaid', 'Refunded'],
      default: 'Unpaid',
    },
    manualFinancialOverride: {
      type: Boolean,
      default: false,
    },
    financialCorrectedAt: {
      type: Date,
      default: null,
    },
    financialCorrectedBy: {
      type: String,
      default: '',
      trim: true,
    },
    description: {
      type: String,
      required: [true, 'Project description is required'],
      trim: true,
      maxlength: 1500,
    },
    notes: {
      type: String,
      default: '',
      trim: true,
      maxlength: 1500,
    },
    referenceSong: {
      type: String,
      default: '',
      trim: true,
      maxlength: 240,
    },
    musicalStyle: {
      type: String,
      default: '',
      trim: true,
      maxlength: 120,
    },
    producerNotes: {
      type: String,
      default: '',
      trim: true,
      maxlength: 1500,
    },
    status: {
      type: String,
      enum: PROJECT_STATUSES,
      default: 'Registered',
    },
    statusHistory: {
      type: [statusHistorySchema],
      default: [],
    },
    tracks: {
      type: [albumTrackSchema],
      default: [],
    },
    finalRecordingAppointmentDate: {
      type: Date,
      default: null,
    },
    sampleRecordingDate: {
      type: Date,
      default: null,
    },
    expectedNextVisitDate: {
      type: Date,
      default: null,
    },
    activeAppointmentId: {
      type: String,
      default: null,
      trim: true,
    },
    activeAppointmentObjectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Appointment',
      default: null,
    },
    registrationDate: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
    collection: 'music_projects',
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

musicProjectSchema.index({ artistObjectId: 1, createdAt: -1 });
musicProjectSchema.index({ artistId: 1 });
musicProjectSchema.index({ genreId: 1 });
musicProjectSchema.index({ projectType: 1, status: 1, createdAt: -1 });
musicProjectSchema.index({ normalizedProjectName: 1 });
musicProjectSchema.index({ priority: 1, createdAt: -1 });

export const MusicProject = mongoose.model('MusicProject', musicProjectSchema);
