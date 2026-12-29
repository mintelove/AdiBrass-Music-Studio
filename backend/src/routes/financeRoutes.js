import { Router } from 'express';
import {
  createPayment,
  listPayments,
  getPaymentById,
  updatePayment,
  updateProjectPricing,
  createRefund,
  getProjectFinancials,
  getArtistsFinancialLedger,
} from '../controllers/paymentController.js';
import {
  listExpenseCategories,
  createExpenseCategory,
  updateExpenseCategoryStatus,
  createExpense,
  listExpenses,
  getExpenseById,
  updateExpense,
  voidExpense,
} from '../controllers/expenseController.js';
import {
  getFinancialDashboard,
  getFinancialReports,
} from '../controllers/financeReportController.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validateMiddleware.js';
import {
  createPaymentSchema,
  updatePaymentSchema,
  updateProjectPricingSchema,
  createRefundSchema,
  createExpenseSchema,
  updateExpenseSchema,
  voidExpenseSchema,
  createExpenseCategorySchema,
  updateExpenseCategoryStatusSchema,
} from '../middleware/financeSchemas.js';

const router = Router();
router.use(requireAuth);

// Payments & Refunds
router.get('/artists-ledger', getArtistsFinancialLedger);
router.get('/payments', listPayments);
router.post('/payments', validate(createPaymentSchema), createPayment);
router.get('/payments/:id', getPaymentById);
router.put('/payments/:id', validate(updatePaymentSchema), updatePayment);
router.post('/payments/:id/refunds', validate(createRefundSchema), createRefund);
router.patch('/projects/:id/pricing', validate(updateProjectPricingSchema), updateProjectPricing);
router.get('/projects/:id/financials', getProjectFinancials);

// Expense Categories
router.get('/expense-categories', listExpenseCategories);
router.post('/expense-categories', validate(createExpenseCategorySchema), createExpenseCategory);
router.patch(
  '/expense-categories/:id/status',
  validate(updateExpenseCategoryStatusSchema),
  updateExpenseCategoryStatus
);

// Expenses
router.get('/expenses', listExpenses);
router.post('/expenses', validate(createExpenseSchema), createExpense);
router.get('/expenses/:id', getExpenseById);
router.put('/expenses/:id', validate(updateExpenseSchema), updateExpense);
router.patch('/expenses/:id/void', validate(voidExpenseSchema), voidExpense);

// Dashboard & Reports
router.get('/dashboard', getFinancialDashboard);
router.get('/reports', getFinancialReports);

export default router;
