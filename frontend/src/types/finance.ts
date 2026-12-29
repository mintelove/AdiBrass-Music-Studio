export type PaymentMethod = 'Cash' | 'Bank Transfer' | 'Telebirr' | 'Other';
export const PAYMENT_METHODS: PaymentMethod[] = ['Cash', 'Bank Transfer', 'Telebirr', 'Other'];

export interface PaymentRecord {
  id: string;
  paymentId: string;
  receiptNumber: string;
  idempotencyKey: string;
  artistObjectId: string;
  artistId: string;
  artistNameSnapshot: string;
  artistPhoneSnapshot: string;
  projectObjectId: string;
  projectId: string;
  projectNameSnapshot: string;
  projectType: 'Single' | 'Album';
  amount: number;
  agreedProjectPrice: number;
  previousPaidAmount: number;
  previousBalance: number;
  totalPaidAfter: number;
  remainingBalanceAfter: number;
  paymentDate: string;
  paymentMethod: PaymentMethod;
  referenceNumber: string;
  notes: string;
  isInitialDeposit: boolean;
  status: 'Completed' | 'Partially Refunded' | 'Refunded' | 'Voided';
  refundedAmount: number;
  editHistory?: PaymentEditHistoryEntry[];
  createdBy: string;
  updatedBy?: string;
  createdAt: string;
}

export interface PaymentEditHistoryEntry {
  previousAmount: number;
  newAmount: number;
  previousDate: string;
  newDate: string;
  previousMethod: string;
  newMethod: string;
  reason: string;
  editedBy: string;
  editedAt: string;
}

export interface ArtistLedgerProject {
  projectId: string;
  projectName: string;
  projectType: 'Single' | 'Album';
  totalProjectPrice: number;
  totalPaymentsReceived: number;
  totalRefunds: number;
  remainingBalance: number;
  paymentStatus: 'Unpaid' | 'Partially Paid' | 'Paid' | 'Overpaid' | 'Refunded';
  priority: 'Normal' | 'Urgent';
  sampleRecordingDate: string;
}

export interface ArtistLedgerPayment {
  id: string;
  paymentId: string;
  receiptNumber: string;
  projectId: string;
  projectNameSnapshot: string;
  amount: number;
  paymentDate: string;
  paymentMethod: PaymentMethod;
  referenceNumber: string;
  notes: string;
  isInitialDeposit: boolean;
  status: 'Completed' | 'Partially Refunded' | 'Refunded' | 'Voided';
  refundedAmount: number;
  editHistory: PaymentEditHistoryEntry[];
  createdBy: string;
  createdAt: string;
}

export interface ArtistLedgerAppointment {
  appointmentId: string;
  projectNameSnapshot: string;
  appointmentDate: string;
  startTime: string;
  endTime: string;
  appointmentStatus: string;
  priority: 'Normal' | 'Urgent';
  studioRoom: string;
}

export interface ArtistLedgerRow {
  artistId: string;
  fullName: string;
  phoneNumber: string;
  preferredGenre: string;
  recordingType: string;
  firstSampleDate: string;
  scheduledRecordingDate: string;
  scheduledStartTime: string;
  scheduledEndTime: string;
  appointmentStatus: string;
  appointmentUrgency: 'Normal' | 'Urgent';
  appointmentId: string;
  totalAppointmentsCount: number;
  totalAgreedPayment: number;
  totalReceived: number;
  filteredReceived: number;
  remainingBalance: number;
  overpaidAmount: number;
  paymentStatus: 'Unpaid' | 'Partially Paid' | 'Paid' | 'Overpaid';
  lastPaymentDate: string;
  projects: ArtistLedgerProject[];
  payments: ArtistLedgerPayment[];
  filteredPayments?: ArtistLedgerPayment[];
  appointments: ArtistLedgerAppointment[];
}

export interface ArtistsLedgerData {
  filters: {
    search: string;
    dateFrom: string;
    dateTo: string;
    dateFilterType: 'payment' | 'schedule';
    status: string;
  };
  summary: {
    totalIncomeReceived: number;
    totalAgreedPayments: number;
    totalRemainingBalance: number;
    lifetimeIncomeReceived: number;
    lifetimeAgreedPayments: number;
    lifetimeRemainingBalance: number;
    todayIncome: number;
    weekIncome: number;
    monthIncome: number;
    fullyPaidArtists: number;
    partiallyPaidArtists: number;
    unpaidArtists: number;
    overpaidArtists: number;
    outstandingArtists: number;
    totalArtists: number;
  };
  series: {
    dailySeries: Array<{ label: string; income: number }>;
    trend7Days: Array<{ date: string; income: number }>;
  };
  artists: ArtistLedgerRow[];
}

export interface RefundRecord {
  id: string;
  refundId: string;
  paymentId: string;
  artistId: string;
  projectId: string;
  amount: number;
  refundDate: string;
  reason: string;
  createdBy: string;
  createdAt: string;
}

export interface ExpenseCategory {
  id: string;
  name: string;
  description: string;
  status: 'Active' | 'Inactive';
  isSeeded: boolean;
}

export interface ExpenseRecord {
  id: string;
  expenseId: string;
  categoryId: string;
  categoryName: string;
  description: string;
  amount: number;
  expenseDate: string;
  paymentMethod: PaymentMethod;
  referenceNumber: string;
  notes: string;
  status: 'Active' | 'Voided';
  voidReason: string;
  voidedBy: string | null;
  voidedAt: string | null;
  createdBy: string;
  updatedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface FinancialDashboardData {
  currency: 'ETB';
  today: string;
  period: { fromDate: string | null; toDate: string | null };
  kpis: {
    totalIncome: number;
    totalRefunds: number;
    totalExpenses: number;
    netIncome: number;
    outstandingBalances: number;
    incomeToday: number;
    expensesToday: number;
    unpaidProjects: number;
    partiallyPaidProjects: number;
    paidProjects: number;
  };
  charts: {
    trendSeries: Array<{ date: string; income: number; expenses: number; netIncome: number }>;
    expenseByCategory: Array<{ name: string; value: number }>;
    paymentStatusBreakdown: Array<{ name: string; value: number }>;
  };
}

export interface FinancialReportData {
  currency: 'ETB';
  period: { fromDate: string | null; toDate: string | null };
  summary: {
    totalPayments: number;
    totalRefunds: number;
    totalIncome: number;
    totalExpenses: number;
    netIncome: number;
    totalOutstanding: number;
  };
  income: PaymentRecord[];
  expenses: ExpenseRecord[];
  outstanding: Array<{
    projectId: string;
    projectName: string;
    projectType: 'Single' | 'Album';
    artistId: string;
    artistName: string;
    totalProjectPrice: number;
    totalPaymentsReceived: number;
    totalRefunds: number;
    remainingBalance: number;
    paymentStatus: string;
  }>;
}
