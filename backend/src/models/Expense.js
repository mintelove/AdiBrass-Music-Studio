import mongoose from 'mongoose';
import { PAYMENT_METHODS } from './Payment.js';

const expenseSchema = new mongoose.Schema(
  {
    expenseId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },
    categoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ExpenseCategory',
      required: true,
    },
    categoryName: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true, minlength: 2, maxlength: 300 },
    amount: { type: Number, required: true, min: 0.01 },
    amountSantim: { type: Number, required: true, min: 1 },
    expenseDate: {
      type: String,
      required: true,
      match: [/^\d{4}-\d{2}-\d{2}$/, 'Invalid expense date (YYYY-MM-DD)'],
    },
    paymentMethod: { type: String, enum: PAYMENT_METHODS, default: 'Cash' },
    referenceNumber: { type: String, default: '', trim: true, maxlength: 120 },
    notes: { type: String, default: '', trim: true, maxlength: 1000 },
    status: { type: String, enum: ['Active', 'Voided'], default: 'Active' },
    voidReason: { type: String, default: '', trim: true, maxlength: 400 },
    voidedBy: { type: String, default: null },
    voidedAt: { type: Date, default: null },
    createdBy: { type: String, default: 'admin', trim: true },
    updatedBy: { type: String, default: 'admin', trim: true },
  },
  {
    timestamps: true,
    collection: 'expenses',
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

expenseSchema.index({ expenseDate: -1, status: 1 });
expenseSchema.index({ categoryId: 1, expenseDate: -1 });
expenseSchema.index({ paymentMethod: 1, expenseDate: -1 });

export const Expense = mongoose.model('Expense', expenseSchema);
