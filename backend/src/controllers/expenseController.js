import mongoose from 'mongoose';
import { Expense } from '../models/Expense.js';
import { ExpenseCategory } from '../models/ExpenseCategory.js';
import { FinancialAuditLog } from '../models/FinancialAuditLog.js';
import { getNextSequenceId } from '../utils/idGenerator.js';
import { fromSantim, toSantim } from '../utils/money.js';
import { isValidDateStr } from '../utils/dateTime.js';
import { escapeRegex, normalizeText } from '../utils/phone.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

function isValidObjectId(id) {
  return mongoose.Types.ObjectId.isValid(id) && String(new mongoose.Types.ObjectId(id)) === id;
}

async function resolveExpense(identifier) {
  const clean = String(identifier || '').trim();
  if (isValidObjectId(clean)) return Expense.findById(clean);
  return Expense.findOne({ expenseId: clean.toUpperCase() });
}

export const listExpenseCategories = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.status && ['Active', 'Inactive'].includes(req.query.status)) {
    filter.status = req.query.status;
  }
  const categories = await ExpenseCategory.find(filter).sort({ name: 1 });
  return res.status(200).json({
    success: true,
    data: { items: categories.map((c) => c.toJSON()) },
  });
});

export const createExpenseCategory = asyncHandler(async (req, res) => {
  const { name, description } = req.validatedBody;
  const normalizedName = normalizeText(name);
  const existing = await ExpenseCategory.findOne({ normalizedName });
  if (existing) {
    throw new AppError(`Category "${existing.name}" already exists.`, 409, 'DUPLICATE_CATEGORY');
  }

  const category = await ExpenseCategory.create({
    name,
    normalizedName,
    description: description || '',
    status: 'Active',
    isSeeded: false,
  });

  await FinancialAuditLog.create({
    entityType: 'expense_category',
    entityId: category._id.toString(),
    action: 'category_created',
    newState: { name: category.name },
    performedBy: req.admin?.username || 'admin',
  });

  return res.status(201).json({
    success: true,
    message: `Expense category "${category.name}" created.`,
    data: { category: category.toJSON() },
  });
});

export const updateExpenseCategoryStatus = asyncHandler(async (req, res) => {
  if (!isValidObjectId(req.params.id)) {
    throw new AppError('Invalid category ID.', 400, 'INVALID_ID');
  }
  const category = await ExpenseCategory.findById(req.params.id);
  if (!category) {
    throw new AppError('Expense category not found.', 404, 'CATEGORY_NOT_FOUND');
  }
  const prev = category.status;
  category.status = req.validatedBody.status;
  await category.save();

  await FinancialAuditLog.create({
    entityType: 'expense_category',
    entityId: category._id.toString(),
    action: 'category_status_updated',
    previousState: { status: prev },
    newState: { status: category.status },
    performedBy: req.admin?.username || 'admin',
  });

  return res.status(200).json({
    success: true,
    message: `Category "${category.name}" is now ${category.status}.`,
    data: { category: category.toJSON() },
  });
});

export const createExpense = asyncHandler(async (req, res) => {
  const data = req.validatedBody;
  const adminUsername = req.admin?.username || 'admin';

  if (!isValidObjectId(data.categoryId)) {
    throw new AppError('Invalid expense category.', 400, 'INVALID_CATEGORY');
  }
  const category = await ExpenseCategory.findById(data.categoryId);
  if (!category) {
    throw new AppError('Expense category not found.', 404, 'CATEGORY_NOT_FOUND');
  }
  if (category.status !== 'Active') {
    throw new AppError(`Category "${category.name}" is inactive.`, 400, 'INACTIVE_CATEGORY');
  }

  const amountSantim = toSantim(data.amount);
  const expenseId = await getNextSequenceId('expense', 'ADS-EXP', 4);

  const expense = await Expense.create({
    expenseId,
    categoryId: category._id,
    categoryName: category.name,
    description: data.description,
    amount: fromSantim(amountSantim),
    amountSantim,
    expenseDate: data.expenseDate,
    paymentMethod: data.paymentMethod,
    referenceNumber: data.referenceNumber || '',
    notes: data.notes || '',
    status: 'Active',
    createdBy: adminUsername,
    updatedBy: adminUsername,
  });

  await FinancialAuditLog.create({
    entityType: 'expense',
    entityId: expenseId,
    action: 'expense_created',
    amount: expense.amount,
    reason: expense.description,
    newState: {
      categoryName: expense.categoryName,
      amount: expense.amount,
      expenseDate: expense.expenseDate,
    },
    performedBy: adminUsername,
  });

  return res.status(201).json({
    success: true,
    message: `Expense ${expenseId} recorded.`,
    data: { expense: expense.toJSON() },
  });
});

export const listExpenses = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
  const skip = (page - 1) * limit;

  const filter = {};
  if (req.query.categoryId && isValidObjectId(req.query.categoryId)) {
    filter.categoryId = req.query.categoryId;
  }
  if (req.query.paymentMethod) filter.paymentMethod = String(req.query.paymentMethod).trim();
  if (req.query.status && ['Active', 'Voided'].includes(req.query.status)) {
    filter.status = req.query.status;
  }

  if (req.query.fromDate || req.query.toDate) {
    filter.expenseDate = {};
    if (req.query.fromDate && isValidDateStr(req.query.fromDate)) {
      filter.expenseDate.$gte = req.query.fromDate;
    }
    if (req.query.toDate && isValidDateStr(req.query.toDate)) {
      filter.expenseDate.$lte = req.query.toDate;
    }
    if (Object.keys(filter.expenseDate).length === 0) delete filter.expenseDate;
  }

  const q = String(req.query.search || req.query.q || '').trim();
  if (q) {
    const rx = new RegExp(escapeRegex(q), 'i');
    filter.$or = [
      { expenseId: rx },
      { description: rx },
      { categoryName: rx },
      { referenceNumber: rx },
    ];
  }

  const [items, total] = await Promise.all([
    Expense.find(filter).sort({ expenseDate: -1, createdAt: -1 }).skip(skip).limit(limit),
    Expense.countDocuments(filter),
  ]);

  return res.status(200).json({
    success: true,
    data: {
      items: items.map((e) => e.toJSON()),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    },
  });
});

export const getExpenseById = asyncHandler(async (req, res) => {
  const expense = await resolveExpense(req.params.id);
  if (!expense) {
    throw new AppError('Expense not found.', 404, 'EXPENSE_NOT_FOUND');
  }
  const auditLogs = await FinancialAuditLog.find({
    entityType: 'expense',
    entityId: expense.expenseId,
  }).sort({ createdAt: -1 });

  return res.status(200).json({
    success: true,
    data: {
      expense: expense.toJSON(),
      auditLogs: auditLogs.map((l) => l.toJSON()),
    },
  });
});

export const updateExpense = asyncHandler(async (req, res) => {
  const expense = await resolveExpense(req.params.id);
  if (!expense) {
    throw new AppError('Expense not found.', 404, 'EXPENSE_NOT_FOUND');
  }
  if (expense.status === 'Voided') {
    throw new AppError('Voided expenses cannot be modified.', 400, 'EXPENSE_VOIDED');
  }

  const data = req.validatedBody;
  if (!isValidObjectId(data.categoryId)) {
    throw new AppError('Invalid expense category.', 400, 'INVALID_CATEGORY');
  }
  const category = await ExpenseCategory.findById(data.categoryId);
  if (!category) {
    throw new AppError('Expense category not found.', 404, 'CATEGORY_NOT_FOUND');
  }

  const previousState = {
    categoryName: expense.categoryName,
    description: expense.description,
    amount: expense.amount,
    expenseDate: expense.expenseDate,
    paymentMethod: expense.paymentMethod,
  };

  const amountSantim = toSantim(data.amount);
  expense.categoryId = category._id;
  expense.categoryName = category.name;
  expense.description = data.description;
  expense.amount = fromSantim(amountSantim);
  expense.amountSantim = amountSantim;
  expense.expenseDate = data.expenseDate;
  expense.paymentMethod = data.paymentMethod;
  expense.referenceNumber = data.referenceNumber || '';
  expense.notes = data.notes || '';
  expense.updatedBy = req.admin?.username || 'admin';
  await expense.save();

  await FinancialAuditLog.create({
    entityType: 'expense',
    entityId: expense.expenseId,
    action: 'expense_updated',
    amount: expense.amount,
    previousState,
    newState: {
      categoryName: expense.categoryName,
      description: expense.description,
      amount: expense.amount,
      expenseDate: expense.expenseDate,
      paymentMethod: expense.paymentMethod,
    },
    performedBy: req.admin?.username || 'admin',
  });

  return res.status(200).json({
    success: true,
    message: `Expense ${expense.expenseId} updated.`,
    data: { expense: expense.toJSON() },
  });
});

export const voidExpense = asyncHandler(async (req, res) => {
  const expense = await resolveExpense(req.params.id);
  if (!expense) {
    throw new AppError('Expense not found.', 404, 'EXPENSE_NOT_FOUND');
  }
  if (expense.status === 'Voided') {
    return res.status(200).json({
      success: true,
      message: 'Expense is already voided.',
      data: { expense: expense.toJSON() },
    });
  }

  const adminUsername = req.admin?.username || 'admin';
  const previousAmount = expense.amount;
  expense.status = 'Voided';
  expense.voidReason = req.validatedBody.reason;
  expense.voidedBy = adminUsername;
  expense.voidedAt = new Date();
  expense.updatedBy = adminUsername;
  await expense.save();

  await FinancialAuditLog.create({
    entityType: 'expense',
    entityId: expense.expenseId,
    action: 'expense_voided',
    amount: previousAmount,
    reason: req.validatedBody.reason,
    previousState: { status: 'Active', amount: previousAmount },
    newState: { status: 'Voided', voidReason: expense.voidReason },
    performedBy: adminUsername,
  });

  return res.status(200).json({
    success: true,
    message: `Expense ${expense.expenseId} voided and preserved for audit history.`,
    data: { expense: expense.toJSON() },
  });
});
