import mongoose from 'mongoose';

const financialAuditLogSchema = new mongoose.Schema(
  {
    entityType: {
      type: String,
      enum: ['artist', 'project', 'payment', 'refund', 'expense', 'expense_category'],
      required: true,
    },
    entityId: { type: String, required: true, trim: true },
    action: { type: String, required: true, trim: true },
    amount: { type: Number, default: null },
    reason: { type: String, default: '', trim: true, maxlength: 500 },
    previousState: { type: mongoose.Schema.Types.Mixed, default: null },
    newState: { type: mongoose.Schema.Types.Mixed, default: null },
    performedBy: { type: String, default: 'admin', trim: true },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    collection: 'financial_audit_logs',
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

financialAuditLogSchema.index({ entityType: 1, entityId: 1, createdAt: -1 });
financialAuditLogSchema.index({ createdAt: -1 });

export const FinancialAuditLog = mongoose.model('FinancialAuditLog', financialAuditLogSchema);
