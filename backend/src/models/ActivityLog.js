import mongoose from 'mongoose';

const activityLogSchema = new mongoose.Schema(
  {
    actorId: { type: String, default: null, trim: true },
    actorUsername: { type: String, default: 'system', trim: true },
    action: { type: String, required: true, trim: true },
    module: {
      type: String,
      enum: ['auth', 'artists', 'projects', 'appointments', 'finance', 'settings', 'backup', 'restore', 'system'],
      required: true,
    },
    targetId: { type: String, default: null, trim: true },
    changes: { type: mongoose.Schema.Types.Mixed, default: null },
    requestId: { type: String, default: null, trim: true },
    ipAddress: { type: String, default: null, trim: true },
    result: { type: String, enum: ['Success', 'Failure'], default: 'Success' },
    details: { type: String, default: '', trim: true, maxlength: 500 },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    collection: 'activity_logs',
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

activityLogSchema.index({ createdAt: -1 });
activityLogSchema.index({ module: 1, createdAt: -1 });
activityLogSchema.index({ actorUsername: 1, createdAt: -1 });
activityLogSchema.index({ result: 1, createdAt: -1 });

export const ActivityLog = mongoose.model('ActivityLog', activityLogSchema);
