import mongoose from 'mongoose';

const deviceTokenSchema = new mongoose.Schema(
  {
    adminObjectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Admin',
      required: true,
    },
    token: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      minlength: 20,
      maxlength: 4096,
    },
    platform: {
      type: String,
      enum: ['web', 'ios', 'android', 'desktop'],
      default: 'web',
    },
    deviceLabel: {
      type: String,
      default: '',
      trim: true,
      maxlength: 120,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    lastSeenAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
    collection: 'device_tokens',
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

deviceTokenSchema.index({ adminObjectId: 1, isActive: 1 });

export const DeviceToken = mongoose.model('DeviceToken', deviceTokenSchema);
