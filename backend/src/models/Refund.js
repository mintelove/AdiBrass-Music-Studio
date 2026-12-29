import mongoose from 'mongoose';

const refundSchema = new mongoose.Schema(
  {
    refundId: {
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
    paymentObjectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Payment',
      required: true,
    },
    paymentId: { type: String, required: true, trim: true, uppercase: true },
    artistObjectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Artist',
      required: true,
    },
    artistId: { type: String, required: true, trim: true, uppercase: true },
    projectObjectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'MusicProject',
      required: true,
    },
    projectId: { type: String, required: true, trim: true, uppercase: true },
    amount: { type: Number, required: true, min: 0.01 },
    amountSantim: { type: Number, required: true, min: 1 },
    refundDate: {
      type: String,
      required: true,
      match: [/^\d{4}-\d{2}-\d{2}$/, 'Invalid refund date (YYYY-MM-DD)'],
    },
    reason: { type: String, required: true, trim: true, maxlength: 500 },
    createdBy: { type: String, default: 'admin', trim: true },
  },
  {
    timestamps: true,
    collection: 'refunds',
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

refundSchema.index({ paymentObjectId: 1 });
refundSchema.index({ projectObjectId: 1, refundDate: -1 });
refundSchema.index({ artistObjectId: 1, refundDate: -1 });

export const Refund = mongoose.model('Refund', refundSchema);
