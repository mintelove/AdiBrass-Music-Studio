import React, { useCallback, useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts';
import {
  AlertCircle,
  Download,
  Loader2,
  Printer,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { GlassCard } from '../components/GlassCard';
import { StatusBadge } from '../components/StatusBadge';
import { DualCalendarToggle } from '../components/DualCalendarToggle';
import { financeService } from '../services/financeService';
import { usePreferences } from '../contexts/PreferencesContext';
import { ApiError } from '../services/api';
import {
  addDaysToDateStr,
  ethiopianToGregorian,
  getAddisAbabaTodayStr,
  gregorianToEthiopian,
  isEthiopianLeapYear,
  parseDateStr,
  toDateStr,
} from '../utils/ethiopianCalendar';
import { formatETB } from '../utils/money';
import type { FinancialDashboardData, FinancialReportData } from '../types/finance';
import { cn } from '../utils/cn';

const CHART_COLORS = ['#19ff8c', '#10b981', '#06b6d4', '#f59e0b', '#f43f5e', '#a78bfa', '#38bdf8'];

type PresetKey =
  | 'all'
  | 'today'
  | 'yesterday'
  | 'thisWeek'
  | 'lastWeek'
  | 'thisMonth'
  | 'thisEthYear'
  | 'thisGregYear'
  | 'custom';

function computePresetRange(preset: PresetKey): { fromDate: string; toDate: string } {
  const today = getAddisAbabaTodayStr();
  const g = parseDateStr(today);
  const e = gregorianToEthiopian(g.year, g.month, g.day);

  switch (preset) {
    case 'today':
      return { fromDate: today, toDate: today };
    case 'yesterday': {
      const y = addDaysToDateStr(today, -1);
      return { fromDate: y, toDate: y };
    }
    case 'thisWeek':
      return { fromDate: addDaysToDateStr(today, -6), toDate: today };
    case 'lastWeek':
      return { fromDate: addDaysToDateStr(today, -13), toDate: addDaysToDateStr(today, -7) };
    case 'thisMonth': {
      const first = `${g.year}-${String(g.month).padStart(2, '0')}-01`;
      return { fromDate: first, toDate: today };
    }
    case 'thisEthYear': {
      const start = toDateStr(ethiopianToGregorian(e.year, 1, 1));
      const pagumeDays = isEthiopianLeapYear(e.year) ? 6 : 5;
      const end = toDateStr(ethiopianToGregorian(e.year, 13, pagumeDays));
      return { fromDate: start, toDate: end };
    }
    case 'thisGregYear':
      return { fromDate: `${g.year}-01-01`, toDate: `${g.year}-12-31` };
    default:
      return { fromDate: '', toDate: '' };
  }
}

function downloadCsv(filename: string, rows: Array<Array<string | number>>) {
  const csv = rows
    .map((r) =>
      r.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(',')
    )
    .join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export const FinancialReportsPage: React.FC = () => {
  const { t, formatDate } = usePreferences();

  const [preset, setPreset] = useState<PresetKey>('thisMonth');
  const [fromDate, setFromDate] = useState(() => computePresetRange('thisMonth').fromDate);
  const [toDate, setToDate] = useState(() => computePresetRange('thisMonth').toDate);
  const [reportTab, setReportTab] = useState<'overview' | 'income' | 'expenses' | 'outstanding'>('overview');

  const [dashboard, setDashboard] = useState<FinancialDashboardData | null>(null);
  const [report, setReport] = useState<FinancialReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadFinance = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = {
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
      };
      const [dashData, repData] = await Promise.all([
        financeService.getDashboard(params),
        financeService.getReports(params),
      ]);
      setDashboard(dashData);
      setReport(repData);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load financial reports.');
    } finally {
      setLoading(false);
    }
  }, [fromDate, toDate]);

  useEffect(() => {
    loadFinance();
  }, [loadFinance]);

  const applyPreset = (p: PresetKey) => {
    setPreset(p);
    if (p !== 'custom') {
      const r = computePresetRange(p);
      setFromDate(r.fromDate);
      setToDate(r.toDate);
    }
  };

  const handleExportCsv = () => {
    if (!report) return;
    if (reportTab === 'expenses') {
      downloadCsv('adibrass-expenses.csv', [
        ['Expense ID', 'Category', 'Description', 'Amount (ETB)', 'Method', 'Date', 'Status'],
        ...report.expenses.map((e) => [
          e.expenseId,
          e.categoryName,
          e.description,
          e.amount,
          e.paymentMethod,
          e.expenseDate,
          e.status,
        ]),
      ]);
    } else if (reportTab === 'outstanding') {
      downloadCsv('adibrass-outstanding.csv', [
        ['Project ID', 'Project', 'Artist ID', 'Artist', 'Price (ETB)', 'Paid (ETB)', 'Refunds (ETB)', 'Balance (ETB)', 'Status'],
        ...report.outstanding.map((o) => [
          o.projectId,
          o.projectName,
          o.artistId,
          o.artistName,
          o.totalProjectPrice,
          o.totalPaymentsReceived,
          o.totalRefunds,
          o.remainingBalance,
          o.paymentStatus,
        ]),
      ]);
    } else {
      downloadCsv('adibrass-income.csv', [
        ['Payment ID', 'Receipt #', 'Artist ID', 'Artist', 'Project ID', 'Project', 'Amount (ETB)', 'Method', 'Date', 'Status'],
        ...report.income.map((p) => [
          p.paymentId,
          p.receiptNumber,
          p.artistId,
          p.artistNameSnapshot,
          p.projectId,
          p.projectNameSnapshot,
          p.amount,
          p.paymentMethod,
          p.paymentDate,
          p.status,
        ]),
      ]);
    }
  };

  const kpis = dashboard?.kpis;

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 print:hidden">
        <div>
          <h2 className="font-display text-2xl font-bold text-white">
            {t('nav.financial-reports')}
          </h2>
          <p className="mt-1 text-sm text-zinc-400">{t('finance.reportsSubtitle')}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <DualCalendarToggle />
          <button type="button" onClick={handleExportCsv} className="studio-btn-ghost text-xs">
            <Download className="h-4 w-4" />
            <span>CSV</span>
          </button>
          <button type="button" onClick={() => window.print()} className="studio-btn-primary text-xs">
            <Printer className="h-4 w-4" />
            <span>{t('receipt.print')}</span>
          </button>
        </div>
      </div>

      {/* Date range presets */}
      <GlassCard className="p-4 space-y-3 print:hidden">
        <div className="flex flex-wrap gap-2">
          {(
            [
              ['today', t('common.today')],
              ['yesterday', t('finance.yesterday')],
              ['thisWeek', t('finance.thisWeek')],
              ['lastWeek', t('finance.lastWeek')],
              ['thisMonth', t('finance.thisMonth')],
              ['thisEthYear', t('finance.thisEthYear')],
              ['thisGregYear', t('finance.thisGregYear')],
              ['all', t('notifications.all')],
              ['custom', t('finance.customRange')],
            ] as Array<[PresetKey, string]>
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => applyPreset(key)}
              className={cn(
                'rounded-lg px-3 py-1.5 text-xs font-medium border min-h-[34px]',
                preset === key
                  ? 'bg-emerald-500/20 text-emerald-neon border-emerald-400/40'
                  : 'bg-black/30 text-zinc-400 border-emerald-500/15 hover:text-white'
              )}
            >
              {label}
            </button>
          ))}
        </div>

        {preset === 'custom' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-md">
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="studio-input text-xs"
            />
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="studio-input text-xs"
            />
          </div>
        )}
      </GlassCard>

      {error && (
        <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-sm text-rose-200 flex items-start gap-2">
          <AlertCircle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="p-16 flex flex-col items-center gap-3 text-zinc-400">
          <Loader2 className="h-7 w-7 animate-spin text-emerald-neon" />
          <span>{t('common.loading')}</span>
        </div>
      ) : (
        <>
          {/* 8 KPI Cards */}
          {kpis && (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <GlassCard className="p-4">
                <div className="flex items-center justify-between text-[11px] uppercase tracking-wider text-zinc-400">
                  <span>{t('finance.totalIncome')}</span>
                  <TrendingUp className="h-4 w-4 text-emerald-neon" />
                </div>
                <div className="mt-1.5 font-display text-xl font-bold text-emerald-neon tabular-nums">
                  {formatETB(kpis.totalIncome)}
                </div>
              </GlassCard>
              <GlassCard className="p-4">
                <div className="flex items-center justify-between text-[11px] uppercase tracking-wider text-zinc-400">
                  <span>{t('finance.totalExpenses')}</span>
                  <TrendingDown className="h-4 w-4 text-rose-400" />
                </div>
                <div className="mt-1.5 font-display text-xl font-bold text-rose-300 tabular-nums">
                  {formatETB(kpis.totalExpenses)}
                </div>
              </GlassCard>
              <GlassCard className="p-4">
                <div className="flex items-center justify-between text-[11px] uppercase tracking-wider text-zinc-400">
                  <span>{t('finance.netIncome')}</span>
                  <Wallet className="h-4 w-4 text-cyan-300" />
                </div>
                <div
                  className={cn(
                    'mt-1.5 font-display text-xl font-bold tabular-nums',
                    kpis.netIncome >= 0 ? 'text-white' : 'text-rose-400'
                  )}
                >
                  {formatETB(kpis.netIncome)}
                </div>
              </GlassCard>
              <GlassCard className="p-4">
                <div className="text-[11px] uppercase tracking-wider text-zinc-400">
                  {t('finance.outstandingBalances')}
                </div>
                <div className="mt-1.5 font-display text-xl font-bold text-amber-300 tabular-nums">
                  {formatETB(kpis.outstandingBalances)}
                </div>
              </GlassCard>
              <GlassCard className="p-4">
                <div className="text-[11px] uppercase tracking-wider text-zinc-400">
                  {t('finance.incomeToday')}
                </div>
                <div className="mt-1 font-display text-lg font-semibold text-emerald-300 tabular-nums">
                  {formatETB(kpis.incomeToday)}
                </div>
              </GlassCard>
              <GlassCard className="p-4">
                <div className="text-[11px] uppercase tracking-wider text-zinc-400">
                  {t('finance.expensesToday')}
                </div>
                <div className="mt-1 font-display text-lg font-semibold text-zinc-200 tabular-nums">
                  {formatETB(kpis.expensesToday)}
                </div>
              </GlassCard>
              <GlassCard className="p-4">
                <div className="text-[11px] uppercase tracking-wider text-zinc-400">
                  {t('finance.unpaidProjects')}
                </div>
                <div className="mt-1 font-display text-lg font-semibold text-rose-300 tabular-nums">
                  {kpis.unpaidProjects}
                </div>
              </GlassCard>
              <GlassCard className="p-4">
                <div className="text-[11px] uppercase tracking-wider text-zinc-400">
                  {t('finance.partialProjects')}
                </div>
                <div className="mt-1 font-display text-lg font-semibold text-amber-300 tabular-nums">
                  {kpis.partiallyPaidProjects}
                </div>
              </GlassCard>
            </div>
          )}

          {/* Report Tabs */}
          <div className="flex flex-wrap gap-2 print:hidden">
            {(
              [
                ['overview', t('finance.tabCharts')],
                ['income', t('finance.incomeReport')],
                ['expenses', t('finance.expenseReport')],
                ['outstanding', t('finance.outstandingReport')],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setReportTab(id)}
                className={cn(
                  'rounded-xl px-4 py-2 text-xs font-semibold border min-h-[40px]',
                  reportTab === id
                    ? 'bg-emerald-500/15 text-emerald-neon border-emerald-400/40'
                    : 'bg-white/[0.03] text-zinc-400 border-emerald-500/15 hover:text-white'
                )}
              >
                {label}
              </button>
            ))}
          </div>

          {reportTab === 'overview' && dashboard && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <GlassCard className="p-5 space-y-3">
                <h3 className="font-display font-semibold text-white">
                  {t('finance.incomeVsExpenses')}
                </h3>
                <div className="h-64 w-full">
                  {dashboard.charts.trendSeries.length === 0 ? (
                    <div className="h-full flex items-center justify-center text-xs text-zinc-500">
                      {t('common.noResults')}
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={dashboard.charts.trendSeries}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(16,185,129,0.12)" />
                        <XAxis dataKey="date" stroke="#71717a" fontSize={11} />
                        <YAxis stroke="#71717a" fontSize={11} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#09120f',
                            border: '1px solid rgba(16,185,129,0.3)',
                            borderRadius: 12,
                          }}
                        />
                        <Legend />
                        <Bar dataKey="income" name="Income" fill="#19ff8c" radius={[6, 6, 0, 0]} />
                        <Bar dataKey="expenses" name="Expenses" fill="#f43f5e" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </GlassCard>

              <GlassCard className="p-5 space-y-3">
                <h3 className="font-display font-semibold text-white">
                  {t('finance.netIncomeTrend')}
                </h3>
                <div className="h-64 w-full">
                  {dashboard.charts.trendSeries.length === 0 ? (
                    <div className="h-full flex items-center justify-center text-xs text-zinc-500">
                      {t('common.noResults')}
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={dashboard.charts.trendSeries}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(16,185,129,0.12)" />
                        <XAxis dataKey="date" stroke="#71717a" fontSize={11} />
                        <YAxis stroke="#71717a" fontSize={11} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#09120f',
                            border: '1px solid rgba(16,185,129,0.3)',
                            borderRadius: 12,
                          }}
                        />
                        <Line
                          type="monotone"
                          dataKey="netIncome"
                          name="Net Income"
                          stroke="#10b981"
                          strokeWidth={2.5}
                          dot={{ fill: '#19ff8c' }}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </GlassCard>

              <GlassCard className="p-5 space-y-3">
                <h3 className="font-display font-semibold text-white">
                  {t('finance.expenseBreakdown')}
                </h3>
                <div className="h-64 w-full">
                  {dashboard.charts.expenseByCategory.length === 0 ? (
                    <div className="h-full flex items-center justify-center text-xs text-zinc-500">
                      {t('common.noResults')}
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={dashboard.charts.expenseByCategory}
                          dataKey="value"
                          nameKey="name"
                          outerRadius={88}
                          label
                        >
                          {dashboard.charts.expenseByCategory.map((_, i) => (
                            <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip />
                        <Legend />
                      </PieChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </GlassCard>

              <GlassCard className="p-5 space-y-3">
                <h3 className="font-display font-semibold text-white">
                  {t('finance.paymentStatusChart')}
                </h3>
                <div className="h-64 w-full">
                  {dashboard.charts.paymentStatusBreakdown.length === 0 ? (
                    <div className="h-full flex items-center justify-center text-xs text-zinc-500">
                      {t('common.noResults')}
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={dashboard.charts.paymentStatusBreakdown}
                          dataKey="value"
                          nameKey="name"
                          innerRadius={48}
                          outerRadius={86}
                          label
                        >
                          {dashboard.charts.paymentStatusBreakdown.map((_, i) => (
                            <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip />
                        <Legend />
                      </PieChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </GlassCard>
            </div>
          )}

          {reportTab === 'income' && report && (
            <GlassCard className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-black/30 border-b border-emerald-500/15 text-[11px] uppercase tracking-wider text-zinc-400">
                    <tr>
                      <th className="px-4 py-3">{t('finance.paymentId')}</th>
                      <th className="px-4 py-3">{t('common.artist')}</th>
                      <th className="px-4 py-3">{t('common.project')}</th>
                      <th className="px-4 py-3 text-right">{t('finance.amount')}</th>
                      <th className="px-4 py-3">{t('finance.method')}</th>
                      <th className="px-4 py-3">{t('finance.paymentDate')}</th>
                      <th className="px-4 py-3">{t('common.status')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-emerald-500/10">
                    {report.income.map((p) => (
                      <tr key={p.id}>
                        <td className="px-4 py-3 font-mono text-xs text-emerald-300">{p.paymentId}</td>
                        <td className="px-4 py-3">{p.artistNameSnapshot}</td>
                        <td className="px-4 py-3">{p.projectNameSnapshot}</td>
                        <td className="px-4 py-3 text-right font-semibold text-emerald-neon tabular-nums">
                          {formatETB(p.amount)}
                        </td>
                        <td className="px-4 py-3 text-xs">{p.paymentMethod}</td>
                        <td className="px-4 py-3 text-xs">{formatDate(p.paymentDate)}</td>
                        <td className="px-4 py-3"><StatusBadge value={p.status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </GlassCard>
          )}

          {reportTab === 'expenses' && report && (
            <GlassCard className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-black/30 border-b border-emerald-500/15 text-[11px] uppercase tracking-wider text-zinc-400">
                    <tr>
                      <th className="px-4 py-3">ID</th>
                      <th className="px-4 py-3">Category</th>
                      <th className="px-4 py-3">{t('finance.description')}</th>
                      <th className="px-4 py-3 text-right">{t('finance.amount')}</th>
                      <th className="px-4 py-3">{t('finance.method')}</th>
                      <th className="px-4 py-3">{t('finance.expenseDate')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-emerald-500/10">
                    {report.expenses.map((e) => (
                      <tr key={e.id}>
                        <td className="px-4 py-3 font-mono text-xs text-emerald-300">{e.expenseId}</td>
                        <td className="px-4 py-3">{e.categoryName}</td>
                        <td className="px-4 py-3">{e.description}</td>
                        <td className="px-4 py-3 text-right font-semibold text-rose-300 tabular-nums">
                          {formatETB(e.amount)}
                        </td>
                        <td className="px-4 py-3 text-xs">{e.paymentMethod}</td>
                        <td className="px-4 py-3 text-xs">{formatDate(e.expenseDate)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </GlassCard>
          )}

          {reportTab === 'outstanding' && report && (
            <GlassCard className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-black/30 border-b border-emerald-500/15 text-[11px] uppercase tracking-wider text-zinc-400">
                    <tr>
                      <th className="px-4 py-3">{t('common.artist')}</th>
                      <th className="px-4 py-3">{t('common.project')}</th>
                      <th className="px-4 py-3 text-right">{t('finance.agreedPrice')}</th>
                      <th className="px-4 py-3 text-right">{t('finance.totalPaid')}</th>
                      <th className="px-4 py-3 text-right">{t('finance.remainingBalance')}</th>
                      <th className="px-4 py-3">{t('common.status')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-emerald-500/10">
                    {report.outstanding.map((o) => (
                      <tr key={o.projectId}>
                        <td className="px-4 py-3">{o.artistName}</td>
                        <td className="px-4 py-3">
                          {o.projectName}
                          <div className="font-mono text-[10px] text-emerald-400">{o.projectId}</div>
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums">{formatETB(o.totalProjectPrice)}</td>
                        <td className="px-4 py-3 text-right text-emerald-300 tabular-nums">{formatETB(o.totalPaymentsReceived)}</td>
                        <td className="px-4 py-3 text-right font-semibold text-amber-300 tabular-nums">
                          {formatETB(o.remainingBalance)}
                        </td>
                        <td className="px-4 py-3"><StatusBadge value={o.paymentStatus} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </GlassCard>
          )}
        </>
      )}
    </div>
  );
};
