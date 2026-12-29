import { z } from 'zod';
import { PAYMENT_METHODS } from '../models/Payment.js';
import { isValidDateStr } from '../utils/dateTime.js';
import { hasAtMostTwoDecimals } from '../utils/money.js';

const positiveMoney = z.coerce
  .number({ required_error: 'Amount is required.' })
  .positive('Amount must be greater than zero.')
  .max(100_000_000, 'Amount exceeds maximum limit.')
  .refine(hasAtMostTwoDecimals, 'Amount may have at most 2 decimal places.');

const dateStr = z
  .string({ required_error: 'Date is required.' })
  .trim()
  .refine(isValidDateStr, 'Invalid date format (YYYY-MM-DD).');

export const createPaymentSchema = z.object({
  artistId: z.string().trim().min(1, 'Please select an artist.'),
  projectId: z.string().trim().min(1, 'Please select a project.'),
  amount: positiveMoney,
  paymentDate: dateStr,
  paymentMethod: z.enum(PAYMENT_METHODS),
  referenceNumber: z.string().trim().max(120).optional().default(''),
  notes: z.string().trim().max(1000).optional().default(''),
  idempotencyKey: z
    .string({ required_error: 'Idempotency key is required.' })
    .trim()
    .min(8, 'Invalid idempotency key.')
    .max(160),
});

export const createRefundSchema = z.object({
  amount: positiveMoney,
  refundDate: dateStr,
  reason: z.string().trim().min(3, 'Refund reason is required.').max(500),
  idempotencyKey: z
    .string({ required_error: 'Idempotency key is required.' })
    .trim()
    .min(8, 'Invalid idempotency key.')
    .max(160),
});

export const createExpenseSchema = z.object({
  categoryId: z.string().trim().min(1, 'Expense category is required.'),
  description: z.string().trim().min(2, 'Description is required.').max(300),
  amount: positiveMoney,
  expenseDate: dateStr,
  paymentMethod: z.enum(PAYMENT_METHODS).default('Cash'),
  referenceNumber: z.string().trim().max(120).optional().default(''),
  notes: z.string().trim().max(1000).optional().default(''),
});

export const updateExpenseSchema = createExpenseSchema;

export const voidExpenseSchema = z.object({
  reason: z.string().trim().min(3, 'Void reason is required.').max(400),
});

export const createExpenseCategorySchema = z.object({
  name: z.string().trim().min(2, 'Category name must be at least 2 characters.').max(80),
  description: z.string().trim().max(300).optional().default(''),
});

export const updateExpenseCategoryStatusSchema = z.object({
  status: z.enum(['Active', 'Inactive']),
});

export const updatePaymentSchema = z.object({
  amount: positiveMoney,
  paymentDate: dateStr,
  paymentMethod: z.enum(PAYMENT_METHODS),
  referenceNumber: z.string().trim().max(120).optional().default(''),
  notes: z.string().trim().max(1000).optional().default(''),
  reason: z.string().trim().max(500).optional().default(''),
});

export const updateProjectPricingSchema = z.object({
  totalProjectPrice: positiveMoney,
  reason: z.string().trim().max(500).optional().default(''),
});
