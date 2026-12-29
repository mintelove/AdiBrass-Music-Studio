import mongoose from 'mongoose';

export const PAYMENT_METHODS = ['Cash', 'Bank Transfer', 'Telebirr', 'Other'];
export const PAYMENT_TX_STATUSES = ['Completed', 'Partially Refunded', 'Refunded', 'Voided'];

const paymentSchema = new mongoose.Schema(
  {
    paymentId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },
    receiptNumber: {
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
    artistNameSnapshot: { type: String, required: true, trim: true },
    artistPhoneSnapshot: { type: String, default: '', trim: true },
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
    projectNameSnapshot: { type: String, required: true, trim: true },
    projectType: { type: String, enum: ['Single', 'Album'], required: true },
    amount: { type: Number, required: true, min: 0.01 },
    amountSantim: { type: Number, required: true, min: 1 },
    agreedProjectPrice: { type: Number, required: true, min: 0.01 },
    previousPaidAmount: { type: Number, required: true, min: 0 },
    previousBalance: { type: Number, required: true, min: 0 },
    totalPaidAfter: { type: Number, required: true, min: 0 },
    remainingBalanceAfter: { type: Number, required: true, min: 0 },
    paymentDate: {
      type: String,
      required: true,
      match: [/^\d{4}-\d{2}-\d{2}$/, 'Invalid payment date (YYYY-MM-DD)'],
    },
    paymentMethod: {
      type: String,
      enum: PAYMENT_METHODS,
      required: true,
    },
    referenceNumber: { type: String, default: '', trim: true, maxlength: 120 },
    notes: { type: String, default: '', trim: true, maxlength: 1000 },
    isInitialDeposit: { type: Boolean, default: false },
    status: {
      type: String,
      enum: PAYMENT_TX_STATUSES,
      default: 'Completed',
    },
    refundedAmount: { type: Number, default: 0, min: 0 },
    refundedAmountSantim: { type: Number, default: 0, min: 0 },
    editHistory: {
      type: [
        new mongoose.Schema(
          {
            previousAmount: { type: Number, required: true },
            newAmount: { type: Number, required: true },
            previousDate: { type: String, required: true },
            newDate: { type: String, required: true },
            previousMethod: { type: String, default: '' },
            newMethod: { type: String, default: '' },
            reason: { type: String, default: '', trim: true, maxlength: 500 },
            editedBy: { type: String, default: 'admin', trim: true },
            editedAt: { type: Date, default: Date.now },
          },
          { _id: false }
        ),
      ],
      default: [],
    },
    createdBy: { type: String, default: 'admin', trim: true },
    updatedBy: { type: String, default: '', trim: true },
  },
  {
    timestamps: true,
    collection: 'payments',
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

paymentSchema.index({ artistObjectId: 1, paymentDate: -1 });
paymentSchema.index({ projectObjectId: 1, paymentDate: -1 });
paymentSchema.index({ paymentDate: -1, status: 1 });
paymentSchema.index({ paymentMethod: 1, paymentDate: -1 });

export const Payment = mongoose.model('Payment', paymentSchema);
