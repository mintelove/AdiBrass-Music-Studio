import mongoose from 'mongoose';

const studioSettingsSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      default: 'global',
    },
    defaultCalendar: {
      type: String,
      enum: ['ethiopian', 'gregorian'],
      default: 'ethiopian',
    },
    defaultLanguage: {
      type: String,
      enum: ['en', 'am'],
      default: 'en',
    },
    weekStartDay: {
      type: String,
      enum: ['monday', 'sunday'],
      default: 'monday',
    },
    dateDisplayFormat: {
      type: String,
      enum: ['long', 'short', 'numeric'],
      default: 'long',
    },
    timeDisplayFormat: {
      type: String,
      enum: ['12h', '24h'],
      default: '12h',
    },
    defaultStudioRoom: {
      type: String,
      default: 'Main Studio Room',
      trim: true,
      maxlength: 80,
    },
    studioProfile: {
      studioName: { type: String, default: 'Adibrass Music Studio', trim: true, maxlength: 120 },
      logoUrl: { type: String, default: '', trim: true, maxlength: 500 },
      address: { type: String, default: '', trim: true, maxlength: 240 },
      phone: { type: String, default: '', trim: true, maxlength: 40 },
      email: { type: String, default: '', trim: true, maxlength: 120 },
      website: { type: String, default: '', trim: true, maxlength: 200 },
      description: { type: String, default: '', trim: true, maxlength: 600 },
    },
    regionalSettings: {
      defaultTimezone: { type: String, default: 'Africa/Addis_Ababa', trim: true },
      defaultCurrency: { type: String, default: 'ETB', trim: true },
    },
    appPreferences: {
      theme: { type: String, enum: ['dark', 'light'], default: 'dark' },
      navigationLayout: { type: String, enum: ['auto', 'left-sidebar', 'bottom-nav'], default: 'auto' },
      defaultAppointmentDurationMinutes: { type: Number, default: 90, min: 15, max: 720 },
    },
    receiptSettings: {
      logoUrl: { type: String, default: '', trim: true, maxlength: 500 },
      headerText: { type: String, default: 'Official Studio Payment Receipt', trim: true, maxlength: 200 },
      footerText: { type: String, default: 'Thank you for choosing Adibrass Music Studio.', trim: true, maxlength: 300 },
      contactLine: { type: String, default: '', trim: true, maxlength: 200 },
      signatureLabel: { type: String, default: 'Authorized Signature', trim: true, maxlength: 100 },
      numberPrefix: { type: String, default: 'ADS-RCP', trim: true, maxlength: 20 },
    },
    securitySettings: {
      sessionDurationHours: { type: Number, default: 8, min: 1, max: 72 },
      maxLoginAttempts: { type: Number, default: 5, min: 3, max: 20 },
      lockoutMinutes: { type: Number, default: 15, min: 5, max: 120 },
      minPasswordLength: { type: Number, default: 8, min: 8, max: 64 },
    },
    notificationPreferences: {
      pushEnabled: { type: Boolean, default: true },
      inAppEnabled: { type: Boolean, default: true },
      soundEnabled: { type: Boolean, default: true },
      historyRetentionDays: { type: Number, default: 90, min: 7, max: 3650 },
      reminders: {
        enabled: { type: Boolean, default: true },
        before24h: { type: Boolean, default: true },
        before2h: { type: Boolean, default: true },
        before30m: { type: Boolean, default: true },
        confirmationPendingEnabled: { type: Boolean, default: true },
        confirmationPendingHoursBefore: { type: Number, default: 12, min: 1, max: 72 },
        missedCheckEnabled: { type: Boolean, default: true },
      },
      dailyQueue: {
        showUnconfirmedFirst: { type: Boolean, default: true },
        autoHighlightUrgent: { type: Boolean, default: true },
        upcomingDays: { type: Number, default: 7, min: 1, max: 30 },
      },
    },
    updatedBy: {
      type: String,
      default: 'admin',
      trim: true,
    },
  },
  {
    timestamps: true,
    collection: 'studio_settings',
    toJSON: {
      transform(_doc, ret) {
        ret.id = ret._id;
        delete ret._id;
        delete ret.__v;
        delete ret.key;
        return ret;
      },
    },
  }
);

export const StudioSettings = mongoose.model('StudioSettings', studioSettingsSchema);
