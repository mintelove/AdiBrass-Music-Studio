import mongoose from 'mongoose';

const backupRecordSchema = new mongoose.Schema(
  {
    backupId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },
    fileName: { type: String, required: true, trim: true },
    type: { type: String, enum: ['manual', 'pre_restore', 'pre_reset', 'scheduled'], default: 'manual' },
    status: { type: String, enum: ['Completed', 'Failed'], default: 'Completed' },
    sizeBytes: { type: Number, default: 0, min: 0 },
    checksumSha256: { type: String, default: '', trim: true },
    collections: { type: [String], default: [] },
    documentCounts: { type: mongoose.Schema.Types.Mixed, default: {} },
    createdBy: { type: String, default: 'admin', trim: true },
    errorMessage: { type: String, default: '' },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    collection: 'backup_records',
    toJSON: {
      transform(_doc, ret) {
        ret.id = ret._id;
        delete ret._id;
        delete ret.__v;
        // Never expose internal filesystem paths
        return ret;
      },
    },
  }
);

backupRecordSchema.index({ createdAt: -1 });

export const BackupRecord = mongoose.model('BackupRecord', backupRecordSchema);
