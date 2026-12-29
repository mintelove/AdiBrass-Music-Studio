import mongoose from 'mongoose';
import { Artist } from '../models/Artist.js';
import { MusicProject } from '../models/MusicProject.js';
import { Payment } from '../models/Payment.js';
import { Refund } from '../models/Refund.js';
import { FinancialAuditLog } from '../models/FinancialAuditLog.js';
import { Appointment } from '../models/Appointment.js';
import { getNextSequenceId } from '../utils/idGenerator.js';
import {
  computeProjectFinancials,
  fromSantim,
  toSantim,
} from '../utils/money.js';
import { runWithOptionalTransaction } from '../utils/transactionHelper.js';
import {
  addDaysToDateStr,
  getAddisAbabaDateStr,
  isValidDateStr,
  STUDIO_TIMEZONE,
} from '../utils/dateTime.js';
import { escapeRegex } from '../utils/phone.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

function isValidObjectId(id) {
  return mongoose.Types.ObjectId.isValid(id) && String(new mongoose.Types.ObjectId(id)) === id;
}

async function resolveArtist(identifier, session = null) {
  const clean = String(identifier || '').trim();
  const q = isValidObjectId(clean)
    ? Artist.findOne({ _id: clean, deletedAt: null })
    : Artist.findOne({ artistId: clean.toUpperCase(), deletedAt: null });
  return session ? q.session(session) : q;
}

async function resolveProject(identifier, session = null) {
  const clean = String(identifier || '').trim();
  const q = isValidObjectId(clean)
    ? MusicProject.findById(clean)
    : MusicProject.findOne({ projectId: clean.toUpperCase() });
  return session ? q.session(session) : q;
}

async function resolvePayment(identifier, session = null) {
  const clean = String(identifier || '').trim();
  const q = isValidObjectId(clean)
    ? Payment.findById(clean)
    : Payment.findOne({
        $or: [
          { paymentId: clean.toUpperCase() },
          { receiptNumber: clean.toUpperCase() },
        ],
      });
  return session ? q.session(session) : q;
}

export const createPayment = asyncHandler(async (req, res) => {
  const data = req.validatedBody;
  const adminUsername = req.admin?.username || 'admin';

  // Fast idempotency check before starting transaction
  const existingPayment = await Payment.findOne({ idempotencyKey: data.idempotencyKey });
  if (existingPayment) {
    return res.status(200).json({
      success: true,
      idempotentReplay: true,
      message: `Payment ${existingPayment.paymentId} was already recorded.`,
      data: { payment: existingPayment.toJSON() },
    });
  }

  const { result, transactionMode } = await runWithOptionalTransaction(async (session) => {
    const artist = await resolveArtist(data.artistId, session);
    if (!artist) {
      throw new AppError('Selected artist was not found.', 404, 'ARTIST_NOT_FOUND');
    }

    const project = await resolveProject(data.projectId, session);
    if (!project) {
      throw new AppError('Selected music project was not found.', 404, 'PROJECT_NOT_FOUND');
    }

    if (project.artistObjectId.toString() !== artist._id.toString()) {
      throw new AppError(
        'Selected project does not belong to the selected artist.',
        400,
        'ARTIST_PROJECT_MISMATCH'
      );
    }

    // Re-check idempotency inside transaction
    const dupInside = await Payment.findOne({ idempotencyKey: data.idempotencyKey }).session(
      session || undefined
    );
    if (dupInside) {
      return { payment: dupInside, replayed: true };
    }

    const amountSantim = toSantim(data.amount);
    const priceSantim = toSantim(project.totalProjectPrice);
    const paidBeforeSantim = toSantim(project.totalPaymentsReceived || 0);
    const refundedBeforeSantim = toSantim(project.totalRefunds || 0);
    const netPaidBeforeSantim = Math.max(0, paidBeforeSantim - refundedBeforeSantim);
    const balanceBeforeSantim = Math.max(0, priceSantim - netPaidBeforeSantim);

    if (amountSantim <= 0) {
      throw new AppError('Payment amount must be greater than zero.', 400, 'INVALID_AMOUNT');
    }
    if (amountSantim > balanceBeforeSantim) {
      throw new AppError(
        `Payment exceeds the remaining balance of ${fromSantim(balanceBeforeSantim)} ETB.`,
        400,
        'OVERPAYMENT_NOT_ALLOWED'
      );
    }

    const paymentId = await getNextSequenceId('payment', 'ADS-PAY', 4);
    const receiptNumber = await getNextSequenceId('receipt', 'ADS-RCP', 4);

    const newTotalPaidSantim = paidBeforeSantim + amountSantim;
    const computedAfter = computeProjectFinancials({
      totalProjectPrice: fromSantim(priceSantim),
      totalPaymentsReceived: fromSantim(newTotalPaidSantim),
      totalRefunds: fromSantim(refundedBeforeSantim),
    });

    const [createdPayment] = await Payment.create(
      [
        {
          paymentId,
          receiptNumber,
          idempotencyKey: data.idempotencyKey,
          artistObjectId: artist._id,
          artistId: artist.artistId,
          artistNameSnapshot: artist.fullName,
          artistPhoneSnapshot: artist.phoneNumber,
          projectObjectId: project._id,
          projectId: project.projectId,
          projectNameSnapshot: project.projectName,
          projectType: project.projectType,
          amount: fromSantim(amountSantim),
          amountSantim,
          agreedProjectPrice: fromSantim(priceSantim),
          previousPaidAmount: fromSantim(netPaidBeforeSantim),
          previousBalance: fromSantim(balanceBeforeSantim),
          totalPaidAfter: computedAfter.netPaymentsReceived,
          remainingBalanceAfter: computedAfter.remainingBalance,
          paymentDate: data.paymentDate,
          paymentMethod: data.paymentMethod,
          referenceNumber: data.referenceNumber || '',
          notes: data.notes || '',
          isInitialDeposit: false,
          status: 'Completed',
          createdBy: adminUsername,
        },
      ],
      session ? { session } : undefined
    );

    // Update project stored financial summaries atomically (never touches appointment/workflow status!)
    project.totalPaymentsReceived = computedAfter.totalPaymentsReceived;
    project.remainingBalance = computedAfter.remainingBalance;
    project.paymentStatus = computedAfter.paymentStatus;
    await project.save(session ? { session } : undefined);

    await FinancialAuditLog.create(
      [
        {
          entityType: 'payment',
          entityId: paymentId,
          action: 'payment_created',
          amount: fromSantim(amountSantim),
          reason: data.notes || `Payment recorded via ${data.paymentMethod}`,
          previousState: {
            projectBalance: fromSantim(balanceBeforeSantim),
            netPaid: fromSantim(netPaidBeforeSantim),
          },
          newState: {
            projectBalance: computedAfter.remainingBalance,
            netPaid: computedAfter.netPaymentsReceived,
            paymentStatus: computedAfter.paymentStatus,
          },
          performedBy: adminUsername,
        },
      ],
      session ? { session } : undefined
    );

    return { payment: createdPayment, replayed: false };
  });

  return res.status(result.replayed ? 200 : 201).json({
    success: true,
    idempotentReplay: result.replayed,
    transactionMode,
    message: result.replayed
      ? `Payment ${result.payment.paymentId} was already recorded.`
      : `Payment ${result.payment.paymentId} recorded. Receipt #${result.payment.receiptNumber} generated.`,
    data: { payment: result.payment.toJSON() },
  });
});

export const listPayments = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
  const skip = (page - 1) * limit;

  const filter = {};
  if (req.query.artistId) {
    const clean = String(req.query.artistId).trim();
    filter[isValidObjectId(clean) ? 'artistObjectId' : 'artistId'] = isValidObjectId(clean)
      ? clean
      : clean.toUpperCase();
  }
  if (req.query.projectId) {
    const clean = String(req.query.projectId).trim();
    filter[isValidObjectId(clean) ? 'projectObjectId' : 'projectId'] = isValidObjectId(clean)
      ? clean
      : clean.toUpperCase();
  }
  if (req.query.paymentMethod) filter.paymentMethod = String(req.query.paymentMethod).trim();
  if (req.query.status) filter.status = String(req.query.status).trim();

  if (req.query.fromDate || req.query.toDate) {
    filter.paymentDate = {};
    if (req.query.fromDate && isValidDateStr(req.query.fromDate)) {
      filter.paymentDate.$gte = req.query.fromDate;
    }
    if (req.query.toDate && isValidDateStr(req.query.toDate)) {
      filter.paymentDate.$lte = req.query.toDate;
    }
    if (Object.keys(filter.paymentDate).length === 0) delete filter.paymentDate;
  }

  const q = String(req.query.search || req.query.q || '').trim();
  if (q) {
    const rx = new RegExp(escapeRegex(q), 'i');
    filter.$or = [
      { paymentId: rx },
      { receiptNumber: rx },
      { artistNameSnapshot: rx },
      { artistId: rx },
      { projectNameSnapshot: rx },
      { projectId: rx },
      { referenceNumber: rx },
    ];
  }

  const [items, total] = await Promise.all([
    Payment.find(filter).sort({ paymentDate: -1, createdAt: -1 }).skip(skip).limit(limit),
    Payment.countDocuments(filter),
  ]);

  return res.status(200).json({
    success: true,
    data: {
      items: items.map((p) => p.toJSON()),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    },
  });
});

export const getPaymentById = asyncHandler(async (req, res) => {
  const payment = await resolvePayment(req.params.id);
  if (!payment) {
    throw new AppError('Payment record not found.', 404, 'PAYMENT_NOT_FOUND');
  }
  const refunds = await Refund.find({ paymentObjectId: payment._id }).sort({ createdAt: -1 });
  return res.status(200).json({
    success: true,
    data: {
      payment: payment.toJSON(),
      refunds: refunds.map((r) => r.toJSON()),
    },
  });
});

export const createRefund = asyncHandler(async (req, res) => {
  const data = req.validatedBody;
  const adminUsername = req.admin?.username || 'admin';

  const existingRefund = await Refund.findOne({ idempotencyKey: data.idempotencyKey });
  if (existingRefund) {
    return res.status(200).json({
      success: true,
      idempotentReplay: true,
      message: `Refund ${existingRefund.refundId} was already recorded.`,
      data: { refund: existingRefund.toJSON() },
    });
  }

  const { result, transactionMode } = await runWithOptionalTransaction(async (session) => {
    const payment = await resolvePayment(req.params.id, session);
    if (!payment) {
      throw new AppError('Original payment not found.', 404, 'PAYMENT_NOT_FOUND');
    }
    if (payment.status === 'Voided') {
      throw new AppError('Cannot refund a voided payment.', 400, 'PAYMENT_VOIDED');
    }

    const amountSantim = toSantim(data.amount);
    const refundableSantim = Math.max(
      0,
      payment.amountSantim - (payment.refundedAmountSantim || 0)
    );
    if (amountSantim > refundableSantim) {
      throw new AppError(
        `Refund exceeds refundable amount of ${fromSantim(refundableSantim)} ETB.`,
        400,
        'REFUND_EXCEEDS_PAYMENT'
      );
    }

    const project = await MusicProject.findById(payment.projectObjectId).session(
      session || undefined
    );
    if (!project) {
      throw new AppError('Associated project not found.', 404, 'PROJECT_NOT_FOUND');
    }

    const refundId = await getNextSequenceId('refund', 'ADS-REF', 4);
    const [refund] = await Refund.create(
      [
        {
          refundId,
          idempotencyKey: data.idempotencyKey,
          paymentObjectId: payment._id,
          paymentId: payment.paymentId,
          artistObjectId: payment.artistObjectId,
          artistId: payment.artistId,
          projectObjectId: payment.projectObjectId,
          projectId: payment.projectId,
          amount: fromSantim(amountSantim),
          amountSantim,
          refundDate: data.refundDate,
          reason: data.reason,
          createdBy: adminUsername,
        },
      ],
      session ? { session } : undefined
    );

    const newPaymentRefundedSantim = (payment.refundedAmountSantim || 0) + amountSantim;
    payment.refundedAmountSantim = newPaymentRefundedSantim;
    payment.refundedAmount = fromSantim(newPaymentRefundedSantim);
    payment.status =
      newPaymentRefundedSantim >= payment.amountSantim ? 'Refunded' : 'Partially Refunded';
    await payment.save(session ? { session } : undefined);

    const newProjectRefundsSantim = toSantim(project.totalRefunds || 0) + amountSantim;
    const computed = computeProjectFinancials({
      totalProjectPrice: project.totalProjectPrice,
      totalPaymentsReceived: project.totalPaymentsReceived,
      totalRefunds: fromSantim(newProjectRefundsSantim),
    });
    project.totalRefunds = computed.totalRefunds;
    project.remainingBalance = computed.remainingBalance;
    project.paymentStatus = computed.paymentStatus;
    await project.save(session ? { session } : undefined);

    await FinancialAuditLog.create(
      [
        {
          entityType: 'refund',
          entityId: refundId,
          action: 'refund_created',
          amount: fromSantim(amountSantim),
          reason: data.reason,
          previousState: { paymentStatus: payment.status },
          newState: {
            projectBalance: computed.remainingBalance,
            totalRefunds: computed.totalRefunds,
          },
          performedBy: adminUsername,
        },
      ],
      session ? { session } : undefined
    );

    return { refund, payment };
  });

  return res.status(201).json({
    success: true,
    transactionMode,
    message: `Refund ${result.refund.refundId} processed against ${result.payment.paymentId}.`,
    data: {
      refund: result.refund.toJSON(),
      payment: result.payment.toJSON(),
    },
  });
});

export const getProjectFinancials = asyncHandler(async (req, res) => {
  const project = await resolveProject(req.params.id);
  if (!project) {
    throw new AppError('Project not found.', 404, 'PROJECT_NOT_FOUND');
  }

  const [payments, refunds] = await Promise.all([
    Payment.find({ projectObjectId: project._id }).sort({ paymentDate: -1, createdAt: -1 }),
    Refund.find({ projectObjectId: project._id }).sort({ refundDate: -1, createdAt: -1 }),
  ]);

  const summary = computeProjectFinancials({
    totalProjectPrice: project.totalProjectPrice,
    totalPaymentsReceived: project.totalPaymentsReceived,
    totalRefunds: project.totalRefunds || 0,
  });

  return res.status(200).json({
    success: true,
    data: {
      projectId: project.projectId,
      projectName: project.projectName,
      projectType: project.projectType,
      artistId: project.artistId,
      summary,
      payments: payments.map((p) => p.toJSON()),
      refunds: refunds.map((r) => r.toJSON()),
    },
  });
});

async function recalculateProjectTotals(project, session = null) {
  const [validPayments, refunds] = await Promise.all([
    Payment.find({ projectObjectId: project._id, status: { $ne: 'Voided' } })
      .select('amountSantim')
      .session(session || undefined)
      .lean(),
    Refund.find({ projectObjectId: project._id })
      .select('amountSantim')
      .session(session || undefined)
      .lean(),
  ]);

  const paidSantim = validPayments.reduce((acc, p) => acc + (Number(p.amountSantim) || 0), 0);
  const refundedSantim = refunds.reduce((acc, r) => acc + (Number(r.amountSantim) || 0), 0);

  const computed = computeProjectFinancials({
    totalProjectPrice: project.totalProjectPrice,
    totalPaymentsReceived: fromSantim(paidSantim),
    totalRefunds: fromSantim(refundedSantim),
  });

  project.totalPaymentsReceived = computed.totalPaymentsReceived;
  project.totalRefunds = computed.totalRefunds;
  project.remainingBalance = computed.remainingBalance;
  project.paymentStatus = computed.paymentStatus;
  await project.save(session ? { session } : undefined);

  return computed;
}

export const updatePayment = asyncHandler(async (req, res) => {
  const data = req.validatedBody;
  const adminUsername = req.admin?.username || 'admin';

  const { result, transactionMode } = await runWithOptionalTransaction(async (session) => {
    const payment = await resolvePayment(req.params.id, session);
    if (!payment) {
      throw new AppError('Payment record not found.', 404, 'PAYMENT_NOT_FOUND');
    }
    if (payment.status === 'Voided') {
      throw new AppError('Voided payments cannot be edited.', 400, 'PAYMENT_VOIDED');
    }

    const project = await resolveProject(payment.projectObjectId.toString(), session);
    if (!project) {
      throw new AppError('Parent project not found.', 404, 'PROJECT_NOT_FOUND');
    }

    const newAmountSantim = toSantim(data.amount);
    const refundedOnThisSantim = Number(payment.refundedAmountSantim) || 0;
    if (newAmountSantim < refundedOnThisSantim) {
      throw new AppError(
        `Edited amount cannot be less than already refunded amount (${fromSantim(refundedOnThisSantim)} ETB).`,
        400,
        'AMOUNT_BELOW_REFUNDED'
      );
    }

    const previousState = {
      amount: payment.amount,
      paymentDate: payment.paymentDate,
      paymentMethod: payment.paymentMethod,
      referenceNumber: payment.referenceNumber,
      notes: payment.notes,
    };

    // Preserve immutable edit history entry inside the payment document
    payment.editHistory.push({
      previousAmount: payment.amount,
      newAmount: fromSantim(newAmountSantim),
      previousDate: payment.paymentDate,
      newDate: data.paymentDate,
      previousMethod: payment.paymentMethod,
      newMethod: data.paymentMethod,
      reason: data.reason || '',
      editedBy: adminUsername,
      editedAt: new Date(),
    });

    payment.amount = fromSantim(newAmountSantim);
    payment.amountSantim = newAmountSantim;
    payment.paymentDate = data.paymentDate;
    payment.paymentMethod = data.paymentMethod;
    payment.referenceNumber = data.referenceNumber || '';
    payment.notes = data.notes || '';
    payment.updatedBy = adminUsername;
    if (refundedOnThisSantim > 0) {
      payment.status = refundedOnThisSantim >= newAmountSantim ? 'Refunded' : 'Partially Refunded';
    }

    await payment.save(session ? { session } : undefined);

    const computed = await recalculateProjectTotals(project, session);
    payment.agreedProjectPrice = computed.totalProjectPrice;
    payment.totalPaidAfter = computed.netPaymentsReceived;
    payment.remainingBalanceAfter = computed.remainingBalance;
    await payment.save(session ? { session } : undefined);

    await FinancialAuditLog.create(
      [
        {
          entityType: 'payment',
          entityId: payment.paymentId,
          action: 'payment_edited',
          amount: fromSantim(newAmountSantim),
          reason: data.reason || 'Admin payment adjustment',
          previousState,
          newState: {
            amount: payment.amount,
            paymentDate: payment.paymentDate,
            paymentMethod: payment.paymentMethod,
            projectRemainingBalance: computed.remainingBalance,
            projectPaymentStatus: computed.paymentStatus,
          },
          performedBy: adminUsername,
        },
      ],
      session ? { session } : undefined
    );

    return { payment, projectSummary: computed };
  });

  return res.status(200).json({
    success: true,
    transactionMode,
    message: `Payment ${result.payment.paymentId} updated and balances recalculated.`,
    data: {
      payment: result.payment.toJSON(),
      projectSummary: result.projectSummary,
    },
  });
});

export const updateProjectPricing = asyncHandler(async (req, res) => {
  const data = req.validatedBody;
  const adminUsername = req.admin?.username || 'admin';

  const { result, transactionMode } = await runWithOptionalTransaction(async (session) => {
    const project = await resolveProject(req.params.id, session);
    if (!project) {
      throw new AppError('Music project not found.', 404, 'PROJECT_NOT_FOUND');
    }

    const previousState = {
      totalProjectPrice: project.totalProjectPrice,
      totalPaymentsReceived: project.totalPaymentsReceived,
      remainingBalance: project.remainingBalance,
      paymentStatus: project.paymentStatus,
    };

    const newPriceSantim = toSantim(data.totalProjectPrice);
    project.totalProjectPrice = fromSantim(newPriceSantim);
    project.updatedBy = adminUsername;

    const computed = await recalculateProjectTotals(project, session);

    await FinancialAuditLog.create(
      [
        {
          entityType: 'payment',
          entityId: project.projectId,
          action: 'project_pricing_updated',
          amount: computed.totalProjectPrice,
          reason: data.reason || 'Agreed total payment updated by admin',
          previousState,
          newState: computed,
          performedBy: adminUsername,
        },
      ],
      session ? { session } : undefined
    );

    return { project, summary: computed };
  });

  return res.status(200).json({
    success: true,
    transactionMode,
    message: `Agreed payment for ${result.project.projectName} updated.`,
    data: {
      projectId: result.project.projectId,
      summary: result.summary,
    },
  });
});

/**
 * Single source of truth for Payments & Income page + A4 PDF Export.
 * Computes exact integer-santim totals across all registered artists,
 * valid payments (excluding Voided), refunds, and scheduled recording appointments.
 */
export const getArtistsFinancialLedger = asyncHandler(async (req, res) => {
  const today = getAddisAbabaDateStr();
  const weekAgo = addDaysToDateStr(today, -6);
  const monthStart = `${today.slice(0, 7)}-01`;

  const searchQ = String(req.query.search || '').trim().toLowerCase();
  const dateFrom = isValidDateStr(req.query.dateFrom) ? String(req.query.dateFrom) : '';
  const dateTo = isValidDateStr(req.query.dateTo) ? String(req.query.dateTo) : '';
  const dateFilterType = req.query.dateFilterType === 'schedule' ? 'schedule' : 'payment';
  const statusFilter = String(req.query.status || '').trim();

  const [artists, projects, payments, refunds, appointments] = await Promise.all([
    Artist.find({ deletedAt: null }).sort({ fullName: 1 }).lean(),
    MusicProject.find({ status: { $ne: 'Cancelled' } }).lean(),
    Payment.find({ status: { $ne: 'Voided' } }).sort({ paymentDate: -1, createdAt: -1 }).lean(),
    Refund.find({}).lean(),
    Appointment.find({ appointmentStatus: { $nin: ['Cancelled'] } })
      .sort({ startDateTime: 1 })
      .lean(),
  ]);

  const inRange = (dStr) => {
    if (!dateFrom && !dateTo) return true;
    if (!dStr) return false;
    if (dateFrom && dStr < dateFrom) return false;
    if (dateTo && dStr > dateTo) return false;
    return true;
  };

  // Group records by artistObjectId
  const projectsByArtist = new Map();
  for (const p of projects) {
    const k = String(p.artistObjectId);
    const arr = projectsByArtist.get(k) || [];
    arr.push(p);
    projectsByArtist.set(k, arr);
  }

  const paymentsByArtist = new Map();
  for (const pay of payments) {
    const k = String(pay.artistObjectId);
    const arr = paymentsByArtist.get(k) || [];
    arr.push(pay);
    paymentsByArtist.set(k, arr);
  }

  const refundsByArtist = new Map();
  for (const r of refunds) {
    const k = String(r.artistObjectId);
    const arr = refundsByArtist.get(k) || [];
    arr.push(r);
    refundsByArtist.set(k, arr);
  }

  const aptsByArtist = new Map();
  for (const a of appointments) {
    const k = String(a.artistObjectId);
    const arr = aptsByArtist.get(k) || [];
    arr.push(a);
    aptsByArtist.set(k, arr);
  }

  // Global time-window income metrics (Africa/Addis_Ababa, integer santim)
  const sumTx = (rows, field, start, end) =>
    rows.reduce((acc, row) => {
      const d = row[field] || '';
      if ((!start || d >= start) && (!end || d <= end)) {
        return acc + (Number(row.amountSantim) || 0);
      }
      return acc;
    }, 0);

  const todayIncomeSantim =
    sumTx(payments, 'paymentDate', today, today) - sumTx(refunds, 'refundDate', today, today);
  const weekIncomeSantim =
    sumTx(payments, 'paymentDate', weekAgo, today) - sumTx(refunds, 'refundDate', weekAgo, today);
  const monthIncomeSantim =
    sumTx(payments, 'paymentDate', monthStart, today) -
    sumTx(refunds, 'refundDate', monthStart, today);

  // Build lifetime ledger row per artist
  const allRows = artists.map((artist) => {
    const key = String(artist._id);
    const aProjects = projectsByArtist.get(key) || [];
    const aPayments = paymentsByArtist.get(key) || [];
    const aRefunds = refundsByArtist.get(key) || [];
    const aApts = aptsByArtist.get(key) || [];

    const agreedSantim = aProjects.reduce((acc, p) => acc + toSantim(p.totalProjectPrice || 0), 0);
    const grossPaidSantim = aPayments.reduce((acc, p) => acc + (Number(p.amountSantim) || 0), 0);
    const refundSantim = aRefunds.reduce((acc, r) => acc + (Number(r.amountSantim) || 0), 0);
    const netReceivedSantim = Math.max(0, grossPaidSantim - refundSantim);
    const rawBalanceSantim = agreedSantim - netReceivedSantim;
    const remainingSantim = Math.max(0, rawBalanceSantim);
    const overpaidSantim = rawBalanceSantim < 0 ? Math.abs(rawBalanceSantim) : 0;

    let paymentStatus = 'Unpaid';
    if (agreedSantim === 0 && netReceivedSantim === 0) paymentStatus = 'Unpaid';
    else if (netReceivedSantim === 0) paymentStatus = 'Unpaid';
    else if (overpaidSantim > 0) paymentStatus = 'Overpaid';
    else if (remainingSantim === 0) paymentStatus = 'Paid';
    else paymentStatus = 'Partially Paid';

    const rangePayments = aPayments.filter((p) => inRange(p.paymentDate));
    const rangeRefunds = aRefunds.filter((r) => inRange(r.refundDate));
    const filteredReceivedSantim = Math.max(
      0,
      rangePayments.reduce((acc, p) => acc + (Number(p.amountSantim) || 0), 0) -
        rangeRefunds.reduce((acc, r) => acc + (Number(r.amountSantim) || 0), 0)
    );

    // Choose upcoming active appointment first; otherwise latest final appointment
    const upcomingApt = aApts.find(
      (a) =>
        a.appointmentDate >= today &&
        !['Recording Completed', 'No Show'].includes(a.appointmentStatus)
    );
    const chosenApt = upcomingApt || aApts[aApts.length - 1] || null;

    // Earliest sample recording date across artist projects or registration date
    const sampleDates = aProjects
      .map((p) => p.sampleRecordingDate)
      .filter(Boolean)
      .sort();
    const firstSampleDate =
      sampleDates[0] ||
      (artist.registrationDate
        ? new Date(artist.registrationDate).toISOString().slice(0, 10)
        : '');

    const recordingTypes = Array.from(new Set(aProjects.map((p) => p.projectType))).join(' / ') || 'Single';
    const lastPaymentDate = aPayments[0]?.paymentDate || '';

    const matchesSearch =
      !searchQ ||
      artist.fullName.toLowerCase().includes(searchQ) ||
      (artist.phoneNumber || '').toLowerCase().includes(searchQ) ||
      (artist.artistId || '').toLowerCase().includes(searchQ);

    const matchesDateFilter =
      !dateFrom && !dateTo
        ? true
        : dateFilterType === 'schedule'
        ? aApts.some((a) => inRange(a.appointmentDate))
        : rangePayments.length > 0 || rangeRefunds.length > 0;

    const matchesStatus = !statusFilter || paymentStatus === statusFilter;

    return {
      artistId: artist.artistId,
      fullName: artist.fullName,
      phoneNumber: artist.phoneNumber,
      preferredGenre: artist.preferredGenre || '',
      recordingType: recordingTypes,
      firstSampleDate,
      scheduledRecordingDate: chosenApt?.appointmentDate || '',
      scheduledStartTime: chosenApt?.startTime || '',
      scheduledEndTime: chosenApt?.endTime || '',
      appointmentStatus: chosenApt?.appointmentStatus || '',
      appointmentUrgency: chosenApt?.priority || 'Normal',
      appointmentId: chosenApt?.appointmentId || '',
      totalAppointmentsCount: aApts.length,
      totalAgreedPayment: fromSantim(agreedSantim),
      totalReceived: fromSantim(netReceivedSantim),
      filteredReceived: fromSantim(filteredReceivedSantim),
      remainingBalance: fromSantim(remainingSantim),
      overpaidAmount: fromSantim(overpaidSantim),
      paymentStatus,
      lastPaymentDate,
      projects: aProjects.map((p) => ({
        projectId: p.projectId,
        projectName: p.projectName,
        projectType: p.projectType,
        totalProjectPrice: p.totalProjectPrice,
        totalPaymentsReceived: p.totalPaymentsReceived || 0,
        totalRefunds: p.totalRefunds || 0,
        remainingBalance: p.remainingBalance ?? 0,
        paymentStatus: p.paymentStatus || 'Unpaid',
        priority: p.priority || 'Normal',
        sampleRecordingDate: p.sampleRecordingDate || '',
      })),
      payments: aPayments.map((pay) => ({
        id: pay._id.toString(),
        paymentId: pay.paymentId,
        receiptNumber: pay.receiptNumber,
        projectId: pay.projectId,
        projectNameSnapshot: pay.projectNameSnapshot,
        amount: pay.amount,
        paymentDate: pay.paymentDate,
        paymentMethod: pay.paymentMethod,
        referenceNumber: pay.referenceNumber || '',
        notes: pay.notes || '',
        isInitialDeposit: Boolean(pay.isInitialDeposit),
        status: pay.status,
        refundedAmount: pay.refundedAmount || 0,
        editHistory: pay.editHistory || [],
        createdBy: pay.createdBy,
        createdAt: pay.createdAt,
      })),
      filteredPayments: rangePayments.map((pay) => ({
        id: pay._id.toString(),
        paymentId: pay.paymentId,
        receiptNumber: pay.receiptNumber,
        projectId: pay.projectId,
        projectNameSnapshot: pay.projectNameSnapshot,
        amount: pay.amount,
        paymentDate: pay.paymentDate,
        paymentMethod: pay.paymentMethod,
        referenceNumber: pay.referenceNumber || '',
        notes: pay.notes || '',
        isInitialDeposit: Boolean(pay.isInitialDeposit),
        status: pay.status,
        refundedAmount: pay.refundedAmount || 0,
        editHistory: pay.editHistory || [],
        createdBy: pay.createdBy,
        createdAt: pay.createdAt,
      })),
      appointments: aApts.map((a) => ({
        appointmentId: a.appointmentId,
        projectNameSnapshot: a.projectNameSnapshot,
        appointmentDate: a.appointmentDate,
        startTime: a.startTime,
        endTime: a.endTime,
        appointmentStatus: a.appointmentStatus,
        priority: a.priority || 'Normal',
        studioRoom: a.studioRoom,
      })),
      _matches: matchesSearch && matchesDateFilter && matchesStatus,
      _agreedSantim: agreedSantim,
      _netReceivedSantim: netReceivedSantim,
      _remainingSantim: remainingSantim,
      _filteredReceivedSantim: filteredReceivedSantim,
    };
  });

  const filteredRows = allRows.filter((r) => r._matches);

  // Summary reflects active date filter cleanly for incomeReceived while keeping accurate balances
  const scopeRows = dateFrom || dateTo || searchQ || statusFilter ? filteredRows : allRows;
  const totalAgreedSantim = scopeRows.reduce((acc, r) => acc + r._agreedSantim, 0);
  const totalRemainingSantim = scopeRows.reduce((acc, r) => acc + r._remainingSantim, 0);
  const totalReceivedScopeSantim =
    (dateFrom || dateTo) && dateFilterType === 'payment'
      ? scopeRows.reduce((acc, r) => acc + r._filteredReceivedSantim, 0)
      : scopeRows.reduce((acc, r) => acc + r._netReceivedSantim, 0);

  const lifetimeAgreedSantim = allRows.reduce((acc, r) => acc + r._agreedSantim, 0);
  const lifetimeRemainingSantim = allRows.reduce((acc, r) => acc + r._remainingSantim, 0);
  const lifetimeReceivedSantim = allRows.reduce((acc, r) => acc + r._netReceivedSantim, 0);

  const countByStatus = (rows, st) => rows.filter((r) => r.paymentStatus === st).length;

  // Real waveform series for Payments page cards
  const hourFmt = new Intl.DateTimeFormat('en-US', {
    timeZone: STUDIO_TIMEZONE,
    hour: 'numeric',
    hour12: false,
  });
  const dailyBuckets = new Array(8).fill(0);
  const dailyScopePayments =
    (dateFrom || dateTo) && dateFilterType === 'payment'
      ? payments.filter((p) => inRange(p.paymentDate))
      : payments.filter((p) => p.paymentDate === today);

  for (const p of dailyScopePayments) {
    if (p.createdAt) {
      const h = Number(hourFmt.format(new Date(p.createdAt))) % 24;
      dailyBuckets[Math.min(7, Math.max(0, Math.floor(h / 3)))] += Number(p.amountSantim) || 0;
    }
  }
  const dailySeries = dailyBuckets.map((s, i) => ({
    label: `${String(i * 3).padStart(2, '0')}:00`,
    income: fromSantim(s),
  }));

  const trend7Days = [];
  if (dateFrom && dateTo && dateFrom <= dateTo) {
    // Build up to 12 evenly distributed buckets across the exact selected range
    const startMs = Date.parse(`${dateFrom}T00:00:00Z`);
    const endMs = Date.parse(`${dateTo}T00:00:00Z`);
    const totalDays = Math.max(1, Math.round((endMs - startMs) / 86400000) + 1);
    const step = Math.max(1, Math.ceil(totalDays / 12));
    for (let offset = 0; offset < totalDays; offset += step) {
      const bStart = addDaysToDateStr(dateFrom, offset);
      const bEnd = addDaysToDateStr(dateFrom, Math.min(totalDays - 1, offset + step - 1));
      trend7Days.push({
        date: bStart,
        income: fromSantim(
          Math.max(
            0,
            sumTx(payments, 'paymentDate', bStart, bEnd) -
              sumTx(refunds, 'refundDate', bStart, bEnd)
          )
        ),
      });
    }
  } else {
    for (let i = -6; i <= 0; i++) {
      const dStr = addDaysToDateStr(today, i);
      trend7Days.push({
        date: dStr,
        income: fromSantim(
          Math.max(
            0,
            sumTx(payments, 'paymentDate', dStr, dStr) - sumTx(refunds, 'refundDate', dStr, dStr)
          )
        ),
      });
    }
  }

  return res.status(200).json({
    success: true,
    data: {
      filters: { search: searchQ, dateFrom, dateTo, dateFilterType, status: statusFilter },
      summary: {
        totalIncomeReceived: fromSantim(totalReceivedScopeSantim),
        totalAgreedPayments: fromSantim(totalAgreedSantim),
        totalRemainingBalance: fromSantim(totalRemainingSantim),
        lifetimeIncomeReceived: fromSantim(lifetimeReceivedSantim),
        lifetimeAgreedPayments: fromSantim(lifetimeAgreedSantim),
        lifetimeRemainingBalance: fromSantim(lifetimeRemainingSantim),
        todayIncome: fromSantim(Math.max(0, todayIncomeSantim)),
        weekIncome: fromSantim(Math.max(0, weekIncomeSantim)),
        monthIncome: fromSantim(Math.max(0, monthIncomeSantim)),
        fullyPaidArtists: countByStatus(scopeRows, 'Paid'),
        partiallyPaidArtists: countByStatus(scopeRows, 'Partially Paid'),
        unpaidArtists: countByStatus(scopeRows, 'Unpaid'),
        overpaidArtists: countByStatus(scopeRows, 'Overpaid'),
        outstandingArtists: scopeRows.filter((r) => r.remainingBalance > 0).length,
        totalArtists: scopeRows.length,
      },
      series: { dailySeries, trend7Days },
      artists: filteredRows.map(({ _matches, _agreedSantim, _netReceivedSantim, _remainingSantim, _filteredReceivedSantim, ...clean }) => clean),
    },
  });
});
