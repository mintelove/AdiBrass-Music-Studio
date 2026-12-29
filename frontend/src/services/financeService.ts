import { apiRequest } from './api';
import type { ApiSuccess } from '../types/auth';
import type { PaginationMeta } from '../types/artist';
import type {
  ArtistsLedgerData,
  ExpenseCategory,
  ExpenseRecord,
  FinancialDashboardData,
  FinancialReportData,
  PaymentMethod,
  PaymentRecord,
  RefundRecord,
} from '../types/finance';

function qs(params: Record<string, string | number | undefined>) {
  const sp = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') sp.set(k, String(v));
  });
  return sp.toString() ? `?${sp.toString()}` : '';
}

export const financeService = {
  // Artists Financial Ledger (single source of truth for Payments & Income + PDF Export)
  async getArtistsLedger(params: {
    search?: string;
    dateFrom?: string;
    dateTo?: string;
    dateFilterType?: 'payment' | 'schedule';
    status?: string;
  } = {}): Promise<ArtistsLedgerData> {
    const res = await apiRequest<ApiSuccess<ArtistsLedgerData>>(
      `/api/finance/artists-ledger${qs({ ...params })}`
    );
    return res.data;
  },

  async updatePayment(
    paymentId: string,
    payload: {
      amount: number;
      paymentDate: string;
      paymentMethod: PaymentMethod;
      referenceNumber?: string;
      notes?: string;
      reason?: string;
    }
  ) {
    const res = await apiRequest<ApiSuccess<{ payment: PaymentRecord; projectSummary: unknown }>>(
      `/api/finance/payments/${encodeURIComponent(paymentId)}`,
      { method: 'PUT', body: payload }
    );
    return { ...res.data, message: res.message || 'Payment updated.' };
  },

  async updateProjectPricing(
    projectId: string,
    payload: { totalProjectPrice: number; reason?: string }
  ) {
    const res = await apiRequest<ApiSuccess<{ projectId: string; summary: unknown }>>(
      `/api/finance/projects/${encodeURIComponent(projectId)}/pricing`,
      { method: 'PATCH', body: payload }
    );
    return { ...res.data, message: res.message || 'Agreed total payment updated.' };
  },

  // Payments
  async listPayments(params: {
    page?: number;
    limit?: number;
    search?: string;
    artistId?: string;
    projectId?: string;
    paymentMethod?: string;
    status?: string;
    fromDate?: string;
    toDate?: string;
  } = {}) {
    const res = await apiRequest<
      ApiSuccess<{ items: PaymentRecord[]; pagination: PaginationMeta }>
    >(`/api/finance/payments${qs({ ...params })}`);
    return res.data;
  },

  async createPayment(payload: {
    artistId: string;
    projectId: string;
    amount: number;
    paymentDate: string;
    paymentMethod: PaymentMethod;
    referenceNumber?: string;
    notes?: string;
    idempotencyKey: string;
  }) {
    const res = await apiRequest<
      ApiSuccess<{ payment: PaymentRecord }>
    >('/api/finance/payments', { method: 'POST', body: payload });
    return { payment: res.data.payment, message: res.message || 'Payment recorded.' };
  },

  async getPaymentById(id: string) {
    const res = await apiRequest<
      ApiSuccess<{ payment: PaymentRecord; refunds: RefundRecord[] }>
    >(`/api/finance/payments/${encodeURIComponent(id)}`);
    return res.data;
  },

  async createRefund(
    paymentId: string,
    payload: { amount: number; refundDate: string; reason: string; idempotencyKey: string }
  ) {
    const res = await apiRequest<
      ApiSuccess<{ refund: RefundRecord; payment: PaymentRecord }>
    >(`/api/finance/payments/${encodeURIComponent(paymentId)}/refunds`, {
      method: 'POST',
      body: payload,
    });
    return { ...res.data, message: res.message || 'Refund recorded.' };
  },

  async getProjectFinancials(projectId: string) {
    const res = await apiRequest<
      ApiSuccess<{
        projectId: string;
        projectName: string;
        projectType: 'Single' | 'Album';
        artistId: string;
        summary: {
          totalProjectPrice: number;
          totalPaymentsReceived: number;
          totalRefunds: number;
          netPaymentsReceived: number;
          remainingBalance: number;
          paymentStatus: string;
        };
        payments: PaymentRecord[];
        refunds: RefundRecord[];
      }>
    >(`/api/finance/projects/${encodeURIComponent(projectId)}/financials`);
    return res.data;
  },

  // Expense Categories
  async listCategories(status?: 'Active' | 'Inactive') {
    const res = await apiRequest<ApiSuccess<{ items: ExpenseCategory[] }>>(
      `/api/finance/expense-categories${qs({ status })}`
    );
    return res.data.items;
  },

  async createCategory(payload: { name: string; description?: string }) {
    const res = await apiRequest<ApiSuccess<{ category: ExpenseCategory }>>(
      '/api/finance/expense-categories',
      { method: 'POST', body: payload }
    );
    return { category: res.data.category, message: res.message || 'Category created.' };
  },

  async setCategoryStatus(id: string, status: 'Active' | 'Inactive') {
    const res = await apiRequest<ApiSuccess<{ category: ExpenseCategory }>>(
      `/api/finance/expense-categories/${encodeURIComponent(id)}/status`,
      { method: 'PATCH', body: { status } }
    );
    return res.data.category;
  },

  // Expenses
  async listExpenses(params: {
    page?: number;
    limit?: number;
    search?: string;
    categoryId?: string;
    paymentMethod?: string;
    status?: string;
    fromDate?: string;
    toDate?: string;
  } = {}) {
    const res = await apiRequest<
      ApiSuccess<{ items: ExpenseRecord[]; pagination: PaginationMeta }>
    >(`/api/finance/expenses${qs({ ...params })}`);
    return res.data;
  },

  async createExpense(payload: {
    categoryId: string;
    description: string;
    amount: number;
    expenseDate: string;
    paymentMethod: PaymentMethod;
    referenceNumber?: string;
    notes?: string;
  }) {
    const res = await apiRequest<ApiSuccess<{ expense: ExpenseRecord }>>(
      '/api/finance/expenses',
      { method: 'POST', body: payload }
    );
    return { expense: res.data.expense, message: res.message || 'Expense recorded.' };
  },

  async updateExpense(
    id: string,
    payload: {
      categoryId: string;
      description: string;
      amount: number;
      expenseDate: string;
      paymentMethod: PaymentMethod;
      referenceNumber?: string;
      notes?: string;
    }
  ) {
    const res = await apiRequest<ApiSuccess<{ expense: ExpenseRecord }>>(
      `/api/finance/expenses/${encodeURIComponent(id)}`,
      { method: 'PUT', body: payload }
    );
    return { expense: res.data.expense, message: res.message || 'Expense updated.' };
  },

  async voidExpense(id: string, reason: string) {
    const res = await apiRequest<ApiSuccess<{ expense: ExpenseRecord }>>(
      `/api/finance/expenses/${encodeURIComponent(id)}/void`,
      { method: 'PATCH', body: { reason } }
    );
    return { expense: res.data.expense, message: res.message || 'Expense voided.' };
  },

  // Dashboard & Reports
  async getDashboard(params: { fromDate?: string; toDate?: string } = {}) {
    const res = await apiRequest<ApiSuccess<FinancialDashboardData>>(
      `/api/finance/dashboard${qs({ ...params })}`
    );
    return res.data;
  },

  async getReports(params: {
    fromDate?: string;
    toDate?: string;
    artistId?: string;
    projectId?: string;
    paymentMethod?: string;
    categoryId?: string;
    paymentStatus?: string;
  } = {}) {
    const res = await apiRequest<ApiSuccess<FinancialReportData>>(
      `/api/finance/reports${qs({ ...params })}`
    );
    return res.data;
  },
};
