import { apiRequest } from './api';
import type { ApiSuccess } from '../types/auth';

export type IncomeSeriesMode =
  | 'last7Days'
  | 'thisWeek'
  | 'thisMonth'
  | 'allTime'
  | 'single'
  | 'multi'
  | 'custom';

export interface IncomeSeriesPoint {
  date: string;
  payments: number;
  refunds: number;
  income: number;
  count: number;
}

export interface IncomeSeriesResponse {
  mode: IncomeSeriesMode;
  dateFrom: string;
  dateTo: string;
  dates: string[];
  totalPayments: number;
  totalRefunds: number;
  totalIncome: number;
  transactionCount: number;
  activeDaysCount: number;
  series: IncomeSeriesPoint[];
}

export async function fetchIncomeSeries(params: {
  mode: IncomeSeriesMode;
  dateFrom?: string;
  dateTo?: string;
  dates?: string[];
}): Promise<IncomeSeriesResponse> {
  const sp = new URLSearchParams();
  sp.set('mode', params.mode);
  if (params.dateFrom) sp.set('dateFrom', params.dateFrom);
  if (params.dateTo) sp.set('dateTo', params.dateTo);
  if (params.dates && params.dates.length > 0) sp.set('dates', params.dates.join(','));
  const res = await apiRequest<ApiSuccess<IncomeSeriesResponse>>(
    `/api/studio/income-series?${sp.toString()}`
  );
  return res.data;
}
