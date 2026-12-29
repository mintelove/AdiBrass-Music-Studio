import mongoose from 'mongoose';

const expenseCategorySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    normalizedName: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
    },
    description: { type: String, default: '', trim: true, maxlength: 300 },
    status: { type: String, enum: ['Active', 'Inactive'], default: 'Active' },
    isSeeded: { type: Boolean, default: false },
  },
  {
    timestamps: true,
    collection: 'expense_categories',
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

export const ExpenseCategory = mongoose.model('ExpenseCategory', expenseCategorySchema);
