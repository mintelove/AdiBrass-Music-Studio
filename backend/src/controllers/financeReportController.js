import { Payment } from '../models/Payment.js';
import { Refund } from '../models/Refund.js';
import { Expense } from '../models/Expense.js';
import { MusicProject } from '../models/MusicProject.js';
import { calculateNetIncome, fromSantim } from '../utils/money.js';
import { getAddisAbabaDateStr, isValidDateStr } from '../utils/dateTime.js';
import { asyncHandler } from '../utils/asyncHandler.js';

function buildDateMatch(field, fromDate, toDate) {
  if (!fromDate && !toDate) return {};
  const cond = {};
  if (fromDate && isValidDateStr(fromDate)) cond.$gte = fromDate;
  if (toDate && isValidDateStr(toDate)) cond.$lte = toDate;
  return Object.keys(cond).length ? { [field]: cond } : {};
}

export const getFinancialDashboard = asyncHandler(async (req, res) => {
  const today = getAddisAbabaDateStr();
  const fromDate = isValidDateStr(req.query.fromDate) ? req.query.fromDate : '';
  const toDate = isValidDateStr(req.query.toDate) ? req.query.toDate : '';

  const paymentDateMatch = buildDateMatch('paymentDate', fromDate, toDate);
  const refundDateMatch = buildDateMatch('refundDate', fromDate, toDate);
  const expenseDateMatch = buildDateMatch('expenseDate', fromDate, toDate);

  const [
    paymentAgg,
    refundAgg,
    expenseAgg,
    todayPayAgg,
    todayRefAgg,
    todayExpAgg,
    projectBalanceAgg,
    dailyPayments,
    dailyExpenses,
    expenseByCategory,
    paymentStatusCounts,
  ] = await Promise.all([
    Payment.aggregate([
      { $match: { status: { $ne: 'Voided' }, ...paymentDateMatch } },
      { $group: { _id: null, totalSantim: { $sum: '$amountSantim' } } },
    ]),
    Refund.aggregate([
      { $match: { ...refundDateMatch } },
      { $group: { _id: null, totalSantim: { $sum: '$amountSantim' } } },
    ]),
    Expense.aggregate([
      { $match: { status: 'Active', ...expenseDateMatch } },
      { $group: { _id: null, totalSantim: { $sum: '$amountSantim' } } },
    ]),
    Payment.aggregate([
      { $match: { status: { $ne: 'Voided' }, paymentDate: today } },
      { $group: { _id: null, totalSantim: { $sum: '$amountSantim' } } },
    ]),
    Refund.aggregate([
      { $match: { refundDate: today } },
      { $group: { _id: null, totalSantim: { $sum: '$amountSantim' } } },
    ]),
    Expense.aggregate([
      { $match: { status: 'Active', expenseDate: today } },
      { $group: { _id: null, totalSantim: { $sum: '$amountSantim' } } },
    ]),
    MusicProject.aggregate([
      { $match: { status: { $ne: 'Cancelled' } } },
      {
        $group: {
          _id: null,
          outstanding: { $sum: '$remainingBalance' },
          unpaidCount: {
            $sum: { $cond: [{ $eq: ['$paymentStatus', 'Unpaid'] }, 1, 0] },
          },
          partialCount: {
            $sum: { $cond: [{ $eq: ['$paymentStatus', 'Partially Paid'] }, 1, 0] },
          },
          paidCount: {
            $sum: { $cond: [{ $eq: ['$paymentStatus', 'Paid'] }, 1, 0] },
          },
        },
      },
    ]),
    Payment.aggregate([
      { $match: { status: { $ne: 'Voided' }, ...paymentDateMatch } },
      { $group: { _id: '$paymentDate', amountSantim: { $sum: '$amountSantim' } } },
      { $sort: { _id: 1 } },
    ]),
    Expense.aggregate([
      { $match: { status: 'Active', ...expenseDateMatch } },
      { $group: { _id: '$expenseDate', amountSantim: { $sum: '$amountSantim' } } },
      { $sort: { _id: 1 } },
    ]),
    Expense.aggregate([
      { $match: { status: 'Active', ...expenseDateMatch } },
      { $group: { _id: '$categoryName', amountSantim: { $sum: '$amountSantim' } } },
      { $sort: { amountSantim: -1 } },
    ]),
    MusicProject.aggregate([
      { $match: { status: { $ne: 'Cancelled' } } },
      { $group: { _id: '$paymentStatus', count: { $sum: 1 } } },
    ]),
  ]);

  const totalPayments = fromSantim(paymentAgg[0]?.totalSantim || 0);
  const totalRefunds = fromSantim(refundAgg[0]?.totalSantim || 0);
  const totalExpenses = fromSantim(expenseAgg[0]?.totalSantim || 0);
  const periodTotals = calculateNetIncome({ totalPayments, totalRefunds, totalExpenses });

  const todayIncome = calculateNetIncome({
    totalPayments: fromSantim(todayPayAgg[0]?.totalSantim || 0),
    totalRefunds: fromSantim(todayRefAgg[0]?.totalSantim || 0),
    totalExpenses: 0,
  }).totalIncome;
  const todayExpenses = fromSantim(todayExpAgg[0]?.totalSantim || 0);

  const projStats = projectBalanceAgg[0] || {
    outstanding: 0,
    unpaidCount: 0,
    partialCount: 0,
    paidCount: 0,
  };

  // Build unified chronological series for charts
  const dateSet = new Set([
    ...dailyPayments.map((d) => d._id),
    ...dailyExpenses.map((d) => d._id),
  ]);
  const payMap = new Map(dailyPayments.map((d) => [d._id, fromSantim(d.amountSantim)]));
  const expMap = new Map(dailyExpenses.map((d) => [d._id, fromSantim(d.amountSantim)]));
  const trendSeries = Array.from(dateSet)
    .sort()
    .map((date) => {
      const income = payMap.get(date) || 0;
      const expenses = expMap.get(date) || 0;
      return {
        date,
        income,
        expenses,
        netIncome: Math.round((income - expenses) * 100) / 100,
      };
    });

  return res.status(200).json({
    success: true,
    data: {
      currency: 'ETB',
      today,
      period: { fromDate: fromDate || null, toDate: toDate || null },
      kpis: {
        totalIncome: periodTotals.totalIncome,
        totalRefunds,
        totalExpenses: periodTotals.totalExpenses,
        netIncome: periodTotals.netIncome,
        outstandingBalances: Math.round((projStats.outstanding || 0) * 100) / 100,
        incomeToday: todayIncome,
        expensesToday: todayExpenses,
        unpaidProjects: projStats.unpaidCount || 0,
        partiallyPaidProjects: projStats.partialCount || 0,
        paidProjects: projStats.paidCount || 0,
      },
      charts: {
        trendSeries,
        expenseByCategory: expenseByCategory.map((c) => ({
          name: c._id,
          value: fromSantim(c.amountSantim),
        })),
        paymentStatusBreakdown: paymentStatusCounts.map((s) => ({
          name: s._id || 'Unpaid',
          value: s.count,
        })),
      },
    },
  });
});

export const getFinancialReports = asyncHandler(async (req, res) => {
  const fromDate = isValidDateStr(req.query.fromDate) ? req.query.fromDate : '';
  const toDate = isValidDateStr(req.query.toDate) ? req.query.toDate : '';

  const payFilter = { status: { $ne: 'Voided' }, ...buildDateMatch('paymentDate', fromDate, toDate) };
  if (req.query.artistId) payFilter.artistId = String(req.query.artistId).trim().toUpperCase();
  if (req.query.projectId) payFilter.projectId = String(req.query.projectId).trim().toUpperCase();
  if (req.query.paymentMethod) payFilter.paymentMethod = String(req.query.paymentMethod).trim();

  const expFilter = { status: 'Active', ...buildDateMatch('expenseDate', fromDate, toDate) };
  if (req.query.paymentMethod) expFilter.paymentMethod = String(req.query.paymentMethod).trim();
  if (req.query.categoryId) expFilter.categoryId = req.query.categoryId;

  const balanceFilter = {
    status: { $ne: 'Cancelled' },
    remainingBalance: { $gt: 0 },
  };
  if (req.query.artistId) balanceFilter.artistId = String(req.query.artistId).trim().toUpperCase();
  if (req.query.paymentStatus) balanceFilter.paymentStatus = String(req.query.paymentStatus).trim();

  const [incomeRows, expenseRows, refundRows, outstandingRows] = await Promise.all([
    Payment.find(payFilter).sort({ paymentDate: -1 }).limit(500),
    Expense.find(expFilter).sort({ expenseDate: -1 }).limit(500),
    Refund.find(buildDateMatch('refundDate', fromDate, toDate)).sort({ refundDate: -1 }).limit(500),
    MusicProject.find(balanceFilter)
      .populate('artistObjectId', 'artistId fullName phoneNumber')
      .sort({ remainingBalance: -1 })
      .limit(500),
  ]);

  const totalPayments = fromSantim(incomeRows.reduce((s, r) => s + r.amountSantim, 0));
  const totalRefunds = fromSantim(refundRows.reduce((s, r) => s + r.amountSantim, 0));
  const totalExpenses = fromSantim(expenseRows.reduce((s, r) => s + r.amountSantim, 0));
  const net = calculateNetIncome({ totalPayments, totalRefunds, totalExpenses });

  return res.status(200).json({
    success: true,
    data: {
      currency: 'ETB',
      period: { fromDate: fromDate || null, toDate: toDate || null },
      summary: {
        totalPayments,
        totalRefunds,
        totalIncome: net.totalIncome,
        totalExpenses: net.totalExpenses,
        netIncome: net.netIncome,
        totalOutstanding:
          Math.round(outstandingRows.reduce((s, p) => s + p.remainingBalance, 0) * 100) / 100,
      },
      income: incomeRows.map((p) => p.toJSON()),
      expenses: expenseRows.map((e) => e.toJSON()),
      outstanding: outstandingRows.map((p) => ({
        projectId: p.projectId,
        projectName: p.projectName,
        projectType: p.projectType,
        artistId: p.artistId,
        artistName: p.artistObjectId?.fullName || p.artistId,
        totalProjectPrice: p.totalProjectPrice,
        totalPaymentsReceived: p.totalPaymentsReceived,
        totalRefunds: p.totalRefunds || 0,
        remainingBalance: p.remainingBalance,
        paymentStatus: p.paymentStatus || 'Unpaid',
      })),
    },
  });
});
