import mongoose from 'mongoose';

const pushSubscriptionSchema = new mongoose.Schema(
  {
    adminObjectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Admin',
      required: true,
    },
    endpoint: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      minlength: 12,
      maxlength: 2048,
    },
    keys: {
      p256dh: {
        type: String,
        required: true,
        trim: true,
        minlength: 16,
        maxlength: 512,
      },
      auth: {
        type: String,
        required: true,
        trim: true,
        minlength: 8,
        maxlength: 256,
      },
    },
    platform: {
      type: String,
      enum: ['web', 'ios', 'android', 'desktop'],
      default: 'web',
    },
    browser: {
      type: String,
      default: 'other',
      trim: true,
      maxlength: 40,
    },
    deviceLabel: {
      type: String,
      default: '',
      trim: true,
      maxlength: 120,
    },
    userAgent: {
      type: String,
      default: '',
      trim: true,
      maxlength: 300,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    lastSeenAt: {
      type: Date,
      default: Date.now,
    },
    lastSuccessAt: {
      type: Date,
      default: null,
    },
    lastError: {
      type: String,
      default: '',
      maxlength: 300,
    },
  },
  {
    timestamps: true,
    collection: 'web_push_subscriptions',
    toJSON: {
      transform(_doc, ret) {
        ret.id = ret._id;
        delete ret._id;
        delete ret.__v;
        // Never expose encryption key material in API responses
        delete ret.keys;
        return ret;
      },
    },
  }
);

pushSubscriptionSchema.index({ adminObjectId: 1, isActive: 1 });

export const PushSubscription = mongoose.model('PushSubscription', pushSubscriptionSchema);
