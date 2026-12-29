import mongoose from 'mongoose';
import { Artist } from '../models/Artist.js';
import { MusicGenre } from '../models/MusicGenre.js';
import { MusicProject } from '../models/MusicProject.js';
import { Appointment } from '../models/Appointment.js';
import { Payment } from '../models/Payment.js';
import { FinancialAuditLog } from '../models/FinancialAuditLog.js';
import { logActivity } from '../services/auditService.js';
import { computeProjectFinancials, fromSantim, hasAtMostTwoDecimals, toSantim } from '../utils/money.js';
import { normalizeEthiopianPhone, normalizeText } from '../utils/phone.js';
import { buildAddisAbabaDateTime, isValidDateStr, isValidTimeStr, minutesBetweenTimes } from '../utils/dateTime.js';
import { getNextSequenceId } from '../utils/idGenerator.js';
import { runWithOptionalTransaction } from '../utils/transactionHelper.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

async function findArtistByIdentifier(id, session = null) {
  const value = String(id || '').trim();
  if (!value) return null;
  const opts = session ? { session } : undefined;
  if (mongoose.isValidObjectId(value)) {
    const byObj = await Artist.findOne({ _id: value, deletedAt: null }, null, opts);
    if (byObj) return byObj;
  }
  return Artist.findOne({ artistId: value.toUpperCase(), deletedAt: null }, null, opts);
}

async function resolveGenreByIdOrName(genreId, genreName) {
  if (genreId && mongoose.isValidObjectId(genreId)) {
    const g = await MusicGenre.findById(genreId);
    if (g) return { id: g._id, name: g.name };
  }
  if (genreName && String(genreName).trim()) {
    const trimmed = String(genreName).trim();
    const existing = await MusicGenre.findOne({
      name: { $regex: new RegExp(`^${trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') },
    });
    if (existing) return { id: existing._id, name: existing.name };
    return { id: null, name: trimmed };
  }
  return null;
}

function validatePositiveMoney(value, label) {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) {
    throw new AppError(`${label} must be greater than zero.`, 400, 'INVALID_AMOUNT');
  }
  if (!hasAtMostTwoDecimals(num)) {
    throw new AppError(`${label} may have at most 2 decimal places.`, 400, 'INVALID_AMOUNT');
  }
  return toSantim(num);
}

function validateNonNegativeMoney(value, label) {
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) {
    throw new AppError(`${label} cannot be negative.`, 400, 'INVALID_AMOUNT');
  }
  if (!hasAtMostTwoDecimals(num)) {
    throw new AppError(`${label} may have at most 2 decimal places.`, 400, 'INVALID_AMOUNT');
  }
  return toSantim(num);
}

/**
 * Pure helper exported for unit tests.
 * Recomputes running payment snapshots chronologically & project financial totals
 * strictly from real active Payment records (zero double-counting).
 */
export function calculateProjectLedgerState(totalProjectPrice, activePayments) {
  const sorted = [...activePayments].sort((a, b) => {
    const cmp = String(a.paymentDate || '').localeCompare(String(b.paymentDate || ''));
    if (cmp !== 0) return cmp;
    const at = a.createdAt ? new Date(a.createdAt).getTime() : 0;
    const bt = b.createdAt ? new Date(b.createdAt).getTime() : 0;
    return at - bt;
  });

  const priceSantim = Math.max(0, toSantim(totalProjectPrice || 0));
  let runningGrossSantim = 0;
  let runningRefundSantim = 0;
  const snapshots = [];

  for (const p of sorted) {
    const amtSantim = Math.max(0, Number(p.amountSantim ?? toSantim(p.amount || 0)));
    const refSantim = Math.max(0, Number(p.refundedAmountSantim ?? toSantim(p.refundedAmount || 0)));
    const netBeforeSantim = Math.max(0, runningGrossSantim - runningRefundSantim);
    const balBeforeSantim = Math.max(0, priceSantim - netBeforeSantim);

    runningGrossSantim += amtSantim;
    runningRefundSantim += refSantim;
    const netAfterSantim = Math.max(0, runningGrossSantim - runningRefundSantim);
    const balAfterSantim = Math.max(0, priceSantim - netAfterSantim);

    snapshots.push({
      paymentId: p.paymentId,
      agreedProjectPrice: fromSantim(priceSantim),
      previousPaidAmount: fromSantim(netBeforeSantim),
      previousBalance: fromSantim(balBeforeSantim),
      totalPaidAfter: fromSantim(netAfterSantim),
      remainingBalanceAfter: fromSantim(balAfterSantim),
    });
  }

  const computed = computeProjectFinancials({
    totalProjectPrice: fromSantim(priceSantim),
    totalPaymentsReceived: fromSantim(runningGrossSantim),
    totalRefunds: fromSantim(runningRefundSantim),
  });

  const initialDepositDoc = sorted.find((p) => p.isInitialDeposit) || sorted[0] || null;

  return {
    sorted,
    snapshots,
    computed,
    initialPayment: initialDepositDoc
      ? fromSantim(Number(initialDepositDoc.amountSantim ?? toSantim(initialDepositDoc.amount || 0)))
      : 0,
  };
}

/**
 * Recomputes & persists a project's financial totals AND running ledger snapshots
 * inside an optional MongoDB transaction session.
 */
async function syncProjectFinancialTotals(project, session = null) {
  const opts = session ? { session } : undefined;
  const activePayments = await Payment.find(
    { projectObjectId: project._id, status: { $ne: 'Voided' } },
    null,
    opts
  );

  const ledger = calculateProjectLedgerState(project.totalProjectPrice, activePayments);

  for (let i = 0; i < ledger.sorted.length; i += 1) {
    const payDoc = ledger.sorted[i];
    const snap = ledger.snapshots[i];
    const dirty =
      payDoc.agreedProjectPrice !== snap.agreedProjectPrice ||
      payDoc.previousPaidAmount !== snap.previousPaidAmount ||
      payDoc.previousBalance !== snap.previousBalance ||
      payDoc.totalPaidAfter !== snap.totalPaidAfter ||
      payDoc.remainingBalanceAfter !== snap.remainingBalanceAfter;
    if (dirty) {
      payDoc.agreedProjectPrice = snap.agreedProjectPrice;
      payDoc.previousPaidAmount = snap.previousPaidAmount;
      payDoc.previousBalance = snap.previousBalance;
      payDoc.totalPaidAfter = snap.totalPaidAfter;
      payDoc.remainingBalanceAfter = snap.remainingBalanceAfter;
      await payDoc.save(opts);
    }
  }

  project.totalPaymentsReceived = ledger.computed.totalPaymentsReceived;
  project.totalRefunds = ledger.computed.totalRefunds;
  project.remainingBalance = ledger.computed.remainingBalance;
  project.paymentStatus = ledger.computed.paymentStatus;
  if (ledger.sorted.length > 0) {
    project.initialPayment = ledger.initialPayment;
  }
  await project.save(opts);

  return ledger.computed;
}

/**
 * Pure helper exported for unit tests.
 * Computes project payment status cleanly from explicit Admin-corrected financial values.
 */
export function resolvePaymentStatusFromAmounts({
  totalProjectPrice,
  totalPaymentsReceived,
  totalRefunds = 0,
  remainingBalance,
}) {
  const priceSantim = Math.max(0, toSantim(totalProjectPrice || 0));
  const paidSantim = Math.max(0, toSantim(totalPaymentsReceived || 0));
  const refundSantim = Math.max(0, toSantim(totalRefunds || 0));
  const remSantim = Math.max(0, toSantim(remainingBalance || 0));
  const netPaidSantim = Math.max(0, paidSantim - refundSantim);

  if (refundSantim > 0 && netPaidSantim === 0) return 'Refunded';
  if (netPaidSantim > priceSantim && priceSantim > 0) return 'Overpaid';
  if (remSantim === 0 && (netPaidSantim > 0 || priceSantim > 0)) return 'Paid';
  if (netPaidSantim === 0 && remSantim >= priceSantim) return 'Unpaid';
  return 'Partially Paid';
}

/**
 * Pure helper exported for unit tests.
 * Synchronizes Remaining Payment = max(0, Total Payment - Initial Payment - Additional Real Payments)
 * using integer santim arithmetic (zero floating-point drift, zero double-counting).
 */
export function calculateSynchronizedRemaining({
  totalProjectPrice,
  initialPayment,
  additionalPaid = 0,
}) {
  const totalSantim = Math.max(0, toSantim(totalProjectPrice || 0));
  const initSantim = Math.max(0, toSantim(initialPayment || 0));
  const extraSantim = Math.max(0, toSantim(additionalPaid || 0));
  return fromSantim(Math.max(0, totalSantim - initSantim - extraSantim));
}

/**
 * Shared financial correction routine — independently persists:
 *   - initialPayment  (project.initialPayment)
 *   - totalPayment / totalProjectPrice (project.totalProjectPrice)
 *   - remainingPayment / remainingBalance (project.remainingBalance)
 *   - optional totalAmountPaid (project.totalPaymentsReceived)
 *   - optional editPayments (only when Admin explicitly edits an individual transaction row)
 *
 * CRITICAL GUARANTEES:
 *   - NEVER creates a new Payment transaction.
 *   - NEVER duplicates an initial payment.
 *   - NEVER adds extra income to the dashboard Payment ledger.
 *   - NEVER silently overwrites the Admin's explicit Remaining Payment or Initial Payment.
 *   - NEVER modifies unrelated artists or projects.
 */
export async function applyFinancialCorrections({
  artist,
  project,
  financeInput,
  actor,
  session = null,
}) {
  const opts = session ? { session } : undefined;
  const reason = String(financeInput.reason || 'Financial correction via Artist Profile')
    .trim()
    .slice(0, 500);
  const changedFields = [];
  const auditEntries = [];

  const prevSnapshot = {
    initialPayment: Number(project.initialPayment || 0),
    totalProjectPrice: Number(project.totalProjectPrice || 0),
    totalPaymentsReceived: Number(project.totalPaymentsReceived || 0),
    remainingBalance: Number(project.remainingBalance || 0),
    paymentStatus: project.paymentStatus,
  };

  // Load active payments strictly belonging to THIS artist & project (read-only unless explicitly edited)
  const activePayments = await Payment.find(
    {
      artistObjectId: artist._id,
      projectObjectId: project._id,
      status: { $ne: 'Voided' },
    },
    null,
    opts
  ).sort({ paymentDate: 1, createdAt: 1 });

  const payById = new Map(activePayments.map((p) => [p.paymentId, p]));
  const dirtyPaymentIds = new Set();

  // Optional: explicit per-transaction inline corrections (ONLY when Admin edits a payment row)
  if (Array.isArray(financeInput.editPayments)) {
    for (const patch of financeInput.editPayments) {
      if (!patch || !patch.paymentId) continue;
      const pid = String(patch.paymentId).trim().toUpperCase();
      const pay = payById.get(pid);
      if (!pay) continue;

      const prevAmount = Number(pay.amount || 0);
      const prevDate = pay.paymentDate;
      const prevMethod = pay.paymentMethod;
      const prevRef = pay.referenceNumber || '';
      const prevNotes = pay.notes || '';
      let touched = false;

      if (patch.amount !== undefined && patch.amount !== null && patch.amount !== '') {
        const nextAmtSantim = validatePositiveMoney(patch.amount, `Payment ${pid} amount`);
        const refundSantim = Number(pay.refundedAmountSantim ?? toSantim(pay.refundedAmount || 0));
        if (nextAmtSantim < refundSantim) {
          throw new AppError(
            `Payment ${pid} cannot be lower than its already refunded amount (${fromSantim(refundSantim)} ETB).`,
            400,
            'AMOUNT_BELOW_REFUNDED'
          );
        }
        if (nextAmtSantim !== Number(pay.amountSantim ?? toSantim(prevAmount))) {
          pay.amount = fromSantim(nextAmtSantim);
          pay.amountSantim = nextAmtSantim;
          touched = true;
        }
      }

      if (patch.paymentDate && isValidDateStr(String(patch.paymentDate).slice(0, 10))) {
        const nextDate = String(patch.paymentDate).slice(0, 10);
        if (nextDate !== prevDate) {
          pay.paymentDate = nextDate;
          touched = true;
        }
      }

      if (
        patch.paymentMethod &&
        ['Cash', 'Bank Transfer', 'Telebirr', 'Other'].includes(patch.paymentMethod) &&
        patch.paymentMethod !== prevMethod
      ) {
        pay.paymentMethod = patch.paymentMethod;
        touched = true;
      }

      if (patch.referenceNumber !== undefined) {
        const nextRef = String(patch.referenceNumber || '').trim().slice(0, 120);
        if (nextRef !== prevRef) {
          pay.referenceNumber = nextRef;
          touched = true;
        }
      }

      if (patch.notes !== undefined) {
        const nextNotes = String(patch.notes || '').trim().slice(0, 1000);
        if (nextNotes !== prevNotes) {
          pay.notes = nextNotes;
          touched = true;
        }
      }

      if (touched) {
        pay.updatedBy = actor;
        pay.editHistory = [
          ...(Array.isArray(pay.editHistory) ? pay.editHistory : []),
          {
            previousAmount: prevAmount,
            newAmount: pay.amount,
            previousDate: prevDate,
            newDate: pay.paymentDate,
            previousMethod: prevMethod,
            newMethod: pay.paymentMethod,
            reason: String(patch.reason || reason).trim().slice(0, 500),
            editedBy: actor,
            editedAt: new Date(),
          },
        ];
        dirtyPaymentIds.add(pid);
        changedFields.push(`payment.${pid}`);
        auditEntries.push({
          entityType: 'payment',
          entityId: pid,
          action: 'payment_corrected',
          amount: pay.amount,
          reason: String(patch.reason || reason).trim().slice(0, 500),
          previousState: {
            artistId: artist.artistId,
            amount: prevAmount,
            paymentDate: prevDate,
            paymentMethod: prevMethod,
          },
          newState: {
            artistId: artist.artistId,
            amount: pay.amount,
            paymentDate: pay.paymentDate,
            paymentMethod: pay.paymentMethod,
          },
          performedBy: actor,
        });
      }
    }
  }

  // Persist explicitly edited payment rows (if any)
  for (const pid of dirtyPaymentIds) {
    const payDoc = payById.get(pid);
    if (payDoc) {
      await payDoc.save(opts);
    }
  }

  // 1. DIRECT Total Payment correction (accepts totalProjectPrice OR totalPayment)
  const rawTotal =
    financeInput.totalProjectPrice !== undefined
      ? financeInput.totalProjectPrice
      : financeInput.totalPayment;
  if (rawTotal !== undefined && rawTotal !== null && rawTotal !== '') {
    const nextPriceSantim = validatePositiveMoney(rawTotal, 'Total payment');
    const prevPrice = Number(project.totalProjectPrice || 0);
    if (nextPriceSantim !== toSantim(prevPrice)) {
      project.totalProjectPrice = fromSantim(nextPriceSantim);
      changedFields.push('totalProjectPrice');
      auditEntries.push({
        entityType: 'project',
        entityId: project.projectId,
        action: 'total_payment_corrected',
        amount: project.totalProjectPrice,
        reason,
        previousState: { artistId: artist.artistId, totalProjectPrice: prevPrice },
        newState: { artistId: artist.artistId, totalProjectPrice: project.totalProjectPrice },
        performedBy: actor,
      });
    }
  }

  // 2. DIRECT Initial Payment correction (persisted directly — never creates duplicate payment!)
  if (
    financeInput.initialPayment !== undefined &&
    financeInput.initialPayment !== null &&
    financeInput.initialPayment !== ''
  ) {
    const nextInitSantim = validateNonNegativeMoney(
      financeInput.initialPayment,
      'Initial payment'
    );
    const prevInit = Number(project.initialPayment || 0);
    if (nextInitSantim !== toSantim(prevInit)) {
      project.initialPayment = fromSantim(nextInitSantim);
      changedFields.push('initialPayment');
      auditEntries.push({
        entityType: 'project',
        entityId: project.projectId,
        action: 'initial_payment_corrected',
        amount: project.initialPayment,
        reason,
        previousState: { artistId: artist.artistId, initialPayment: prevInit },
        newState: { artistId: artist.artistId, initialPayment: project.initialPayment },
        performedBy: actor,
      });
    }
  }

  // 3. OPTIONAL direct Total Amount Paid correction (persisted directly without creating a new transaction)
  if (
    financeInput.totalAmountPaid !== undefined &&
    financeInput.totalAmountPaid !== null &&
    financeInput.totalAmountPaid !== ''
  ) {
    const nextPaidSantim = validateNonNegativeMoney(
      financeInput.totalAmountPaid,
      'Total amount paid'
    );
    const prevPaid = Number(project.totalPaymentsReceived || 0);
    if (nextPaidSantim !== toSantim(prevPaid)) {
      project.totalPaymentsReceived = fromSantim(nextPaidSantim);
      changedFields.push('totalPaymentsReceived');
      auditEntries.push({
        entityType: 'project',
        entityId: project.projectId,
        action: 'total_paid_corrected',
        amount: project.totalPaymentsReceived,
        reason,
        previousState: { artistId: artist.artistId, totalPaymentsReceived: prevPaid },
        newState: { artistId: artist.artistId, totalPaymentsReceived: project.totalPaymentsReceived },
        performedBy: actor,
      });
    }
  } else if (dirtyPaymentIds.size > 0) {
    // Only recompute totalPaymentsReceived from transactions if Admin explicitly edited a payment row
    const recomputedSumSantim = activePayments.reduce(
      (sum, p) => sum + Math.max(0, Number(p.amountSantim ?? toSantim(p.amount || 0))),
      0
    );
    project.totalPaymentsReceived = fromSantim(recomputedSumSantim);
    changedFields.push('totalPaymentsReceived');
  }

  // Track baseline additional real payments beyond the initial deposit (avoids double-counting!)
  const prevAdditionalPaidSantim = Math.max(
    0,
    toSantim(prevSnapshot.totalPaymentsReceived || 0) - toSantim(prevSnapshot.initialPayment || 0)
  );

  // 4. DIRECT Remaining Payment correction OR automatic backend synchronization
  const rawRemaining =
    financeInput.remainingBalance !== undefined
      ? financeInput.remainingBalance
      : financeInput.remainingPayment;
  if (rawRemaining !== undefined && rawRemaining !== null && rawRemaining !== '') {
    const nextRemSantim = validateNonNegativeMoney(rawRemaining, 'Remaining payment');
    const prevRem = Number(project.remainingBalance || 0);
    if (nextRemSantim !== toSantim(prevRem)) {
      project.remainingBalance = fromSantim(nextRemSantim);
      changedFields.push('remainingBalance');
      auditEntries.push({
        entityType: 'project',
        entityId: project.projectId,
        action: 'remaining_payment_corrected',
        amount: project.remainingBalance,
        reason,
        previousState: { artistId: artist.artistId, remainingBalance: prevRem },
        newState: { artistId: artist.artistId, remainingBalance: project.remainingBalance },
        performedBy: actor,
      });
    }
  } else if (changedFields.includes('totalProjectPrice') || changedFields.includes('initialPayment')) {
    // Automatically synchronize Remaining = max(0, Total - Initial - AdditionalRealPaid)
    const syncedRem = calculateSynchronizedRemaining({
      totalProjectPrice: project.totalProjectPrice,
      initialPayment: project.initialPayment,
      additionalPaid: fromSantim(prevAdditionalPaidSantim),
    });
    const prevRem = Number(project.remainingBalance || 0);
    if (toSantim(syncedRem) !== toSantim(prevRem)) {
      project.remainingBalance = syncedRem;
      changedFields.push('remainingBalance');
      auditEntries.push({
        entityType: 'project',
        entityId: project.projectId,
        action: 'remaining_payment_synchronized',
        amount: syncedRem,
        reason,
        previousState: { artistId: artist.artistId, remainingBalance: prevRem },
        newState: { artistId: artist.artistId, remainingBalance: syncedRem },
        performedBy: actor,
      });
    }
  }

  // Reconcile paymentStatus badge cleanly WITHOUT overwriting any of the three saved numeric amounts!
  project.paymentStatus = resolvePaymentStatusFromAmounts({
    totalProjectPrice: project.totalProjectPrice,
    totalPaymentsReceived: project.totalPaymentsReceived,
    totalRefunds: project.totalRefunds || 0,
    remainingBalance: project.remainingBalance,
  });

  if (changedFields.length > 0) {
    project.manualFinancialOverride = true;
    project.financialCorrectedAt = new Date();
    project.financialCorrectedBy = actor;
  }

  await project.save(opts);

  if (auditEntries.length > 0) {
    // Mongoose 8 requires `{ ordered: true }` whenever create() receives >1 docs with a session
    await FinancialAuditLog.create(
      auditEntries,
      session ? { session, ordered: true } : { ordered: true }
    );
  }

  return {
    changedFields,
    previousState: prevSnapshot,
    correctedState: {
      initialPayment: Number(project.initialPayment || 0),
      totalProjectPrice: Number(project.totalProjectPrice || 0),
      totalPaymentsReceived: Number(project.totalPaymentsReceived || 0),
      totalRefunds: Number(project.totalRefunds || 0),
      remainingBalance: Number(project.remainingBalance || 0),
      overpaidAmount: Math.max(
        0,
        fromSantim(
          toSantim(project.totalPaymentsReceived || 0) -
            toSantim(project.totalRefunds || 0) -
            toSantim(project.totalProjectPrice || 0)
        )
      ),
      paymentStatus: project.paymentStatus,
      manualFinancialOverride: Boolean(project.manualFinancialOverride),
      financialCorrectedAt: project.financialCorrectedAt,
      financialCorrectedBy: project.financialCorrectedBy || '',
    },
  };
}

/**
 * Dedicated endpoint: PUT /api/artists/:id/financials
 * Directly corrects mistyped financial values for a SINGLE artist/project inside a
 * MongoDB transaction (when supported) with full audit logging and zero duplicate records.
 */
export const correctArtistFinancials = asyncHandler(async (req, res) => {
  const actor = req.admin?.username || 'admin';
  const payload = req.body || {};

  const { result, transactionMode } = await runWithOptionalTransaction(async (session) => {
    const opts = session ? { session } : undefined;
    const artist = await findArtistByIdentifier(req.params.id, session);
    if (!artist) {
      throw new AppError('Artist not found.', 404, 'ARTIST_NOT_FOUND');
    }

    let project = null;
    if (payload.projectId) {
      project = await MusicProject.findOne(
        {
          projectId: String(payload.projectId).trim().toUpperCase(),
          artistObjectId: artist._id,
          deletedAt: null,
        },
        null,
        opts
      );
    } else {
      project = await MusicProject.findOne(
        { artistObjectId: artist._id, deletedAt: null },
        null,
        opts
      ).sort({ createdAt: -1 });
    }

    if (!project) {
      throw new AppError(
        'No music project found for this artist to correct.',
        404,
        'PROJECT_NOT_FOUND'
      );
    }

    const outcome = await applyFinancialCorrections({
      artist,
      project,
      financeInput: payload,
      actor,
      session,
    });

    return { artist, project, outcome };
  });

  await logActivity({
    req,
    action: 'artist_financials_corrected',
    module: 'finance',
    targetId: result.artist.artistId,
    changes: {
      projectId: result.project.projectId,
      changedFields: result.outcome.changedFields,
      previousState: result.outcome.previousState,
      correctedState: result.outcome.correctedState,
      transactionMode,
    },
    details: `Corrected ${result.outcome.changedFields.length} financial field(s) for ${result.artist.fullName} (${result.artist.artistId}).`,
  });

  return res.status(200).json({
    success: true,
    message:
      result.outcome.changedFields.length > 0
        ? `Financial values updated for ${result.artist.fullName}.`
        : 'No financial changes detected.',
    data: {
      artistId: result.artist.artistId,
      projectId: result.project.projectId,
      transactionMode,
      ...result.outcome,
    },
  });
});

/**
 * Dedicated endpoint: POST /api/artists/:id/mark-fully-paid
 * Marks the selected artist's project as Fully Paid (`paymentStatus: 'Paid'`,
 * `remainingBalance: 0`) WITHOUT creating any fake Payment transaction or
 * falsely inflating recorded income in financial reports/dashboards.
 */
export const markArtistFullyPaid = asyncHandler(async (req, res) => {
  const actor = req.admin?.username || 'admin';
  const payload = req.body || {};
  const reason = String(payload.reason || 'Marked as Fully Paid via Artist Profile')
    .trim()
    .slice(0, 500);

  const { result, transactionMode } = await runWithOptionalTransaction(async (session) => {
    const opts = session ? { session } : undefined;
    const artist = await findArtistByIdentifier(req.params.id, session);
    if (!artist) {
      throw new AppError('Artist not found.', 404, 'ARTIST_NOT_FOUND');
    }

    let project = null;
    if (payload.projectId) {
      project = await MusicProject.findOne(
        {
          projectId: String(payload.projectId).trim().toUpperCase(),
          artistObjectId: artist._id,
          deletedAt: null,
        },
        null,
        opts
      );
    } else {
      project = await MusicProject.findOne(
        { artistObjectId: artist._id, deletedAt: null },
        null,
        opts
      ).sort({ createdAt: -1 });
    }

    if (!project) {
      throw new AppError('No music project found for this artist.', 404, 'PROJECT_NOT_FOUND');
    }

    const previousState = {
      artistId: artist.artistId,
      remainingBalance: Number(project.remainingBalance || 0),
      paymentStatus: project.paymentStatus,
      totalProjectPrice: Number(project.totalProjectPrice || 0),
      totalPaymentsReceived: Number(project.totalPaymentsReceived || 0),
    };

    project.remainingBalance = 0;
    project.paymentStatus = 'Paid';
    project.manualFinancialOverride = true;
    project.financialCorrectedAt = new Date();
    project.financialCorrectedBy = actor;
    await project.save(opts);

    await FinancialAuditLog.create(
      [
        {
          entityType: 'project',
          entityId: project.projectId,
          action: 'marked_fully_paid',
          amount: 0,
          reason,
          previousState,
          newState: {
            artistId: artist.artistId,
            remainingBalance: 0,
            paymentStatus: 'Paid',
            totalProjectPrice: Number(project.totalProjectPrice || 0),
            totalPaymentsReceived: Number(project.totalPaymentsReceived || 0),
            fakePaymentCreated: false,
          },
          performedBy: actor,
        },
      ],
      opts
    );

    return { artist, project, previousState };
  });

  await logActivity({
    req,
    action: 'artist_marked_fully_paid',
    module: 'finance',
    targetId: result.artist.artistId,
    changes: {
      projectId: result.project.projectId,
      previousState: result.previousState,
      newState: { remainingBalance: 0, paymentStatus: 'Paid' },
      fakePaymentCreated: false,
      transactionMode,
    },
    details: `Marked ${result.artist.fullName} (${result.project.projectId}) as Fully Paid without creating a payment transaction.`,
  });

  return res.status(200).json({
    success: true,
    message: `${result.artist.fullName} marked as Fully Paid (Remaining Payment: 0 ETB). No fake payment transaction was created.`,
    data: {
      artistId: result.artist.artistId,
      projectId: result.project.projectId,
      remainingBalance: 0,
      paymentStatus: 'Paid',
      fakePaymentCreated: false,
      transactionMode,
    },
  });
});

/**
 * Comprehensive single-endpoint artist profile editor:
 *  - artist personal & registration info (preserving originalRegistrationDate permanently)
 *  - project details & status/priority
 *  - recording schedule edit / first schedule creation (preserving reschedule/status history)
 *  - financial corrections (delegates to applyFinancialCorrections — ZERO duplicate payments)
 *  - optional explicit new payment (with ALL required Payment schema fields)
 */
export const updateArtistComplete = asyncHandler(async (req, res) => {
  const actor = req.admin?.username || 'admin';
  const payload = req.body || {};

  const { result, transactionMode } = await runWithOptionalTransaction(async (session) => {
    const opts = session ? { session } : undefined;
    const artist = await findArtistByIdentifier(req.params.id, session);
    if (!artist) {
      throw new AppError('Artist not found.', 404, 'ARTIST_NOT_FOUND');
    }

    const changedFields = [];
    const warnings = [];

    // 1. Artist Personal Info & Registration Date (preserves original!)
    const artistInput = payload.artist;
    if (artistInput && typeof artistInput === 'object') {
      if (artistInput.fullName !== undefined) {
        const name = String(artistInput.fullName).trim();
        if (name.length < 2) {
          throw new AppError('Artist full name must be at least 2 characters.', 400, 'VALIDATION_ERROR');
        }
        if (name !== artist.fullName) {
          artist.fullName = name;
          artist.normalizedFullName = normalizeText(name);
          changedFields.push('artist.fullName');
        }
      }

      if (artistInput.phoneNumber !== undefined) {
        const rawPhone = String(artistInput.phoneNumber).trim();
        const phone = normalizeEthiopianPhone(rawPhone);
        if (!phone.isValid) {
          throw new AppError(
            'Invalid Ethiopian phone number. Use 0912345678, 912345678, 251912345678, or +251912345678.',
            400,
            'INVALID_PHONE'
          );
        }
        if (phone.normalized !== artist.normalizedPhoneNumber) {
          const dup = await Artist.findOne(
            {
              _id: { $ne: artist._id },
              deletedAt: null,
              normalizedPhoneNumber: phone.normalized,
            },
            null,
            opts
          );
          if (dup) {
            throw new AppError(
              `Phone number is already registered to ${dup.fullName} (${dup.artistId}).`,
              409,
              'DUPLICATE_PHONE'
            );
          }
          artist.phoneNumber = phone.display;
          artist.normalizedPhoneNumber = phone.normalized;
          changedFields.push('artist.phoneNumber');
        }
      }

      if (artistInput.secondaryPhoneNumber !== undefined) {
        const rawSec = String(artistInput.secondaryPhoneNumber || '').trim();
        if (!rawSec) {
          artist.secondaryPhoneNumber = '';
          artist.normalizedSecondaryPhoneNumber = '';
        } else {
          const sec = normalizeEthiopianPhone(rawSec);
          if (!sec.isValid) {
            throw new AppError('Secondary phone number is invalid.', 400, 'INVALID_SECONDARY_PHONE');
          }
          artist.secondaryPhoneNumber = sec.display;
          artist.normalizedSecondaryPhoneNumber = sec.normalized;
        }
        changedFields.push('artist.secondaryPhoneNumber');
      }

      for (const field of ['email', 'city', 'preferredLanguage', 'notes']) {
        if (artistInput[field] !== undefined) {
          const nextVal = String(artistInput[field] || '').trim();
          if (nextVal !== (artist[field] || '')) {
            artist[field] = field === 'email' ? nextVal.toLowerCase() : nextVal;
            changedFields.push(`artist.${field}`);
          }
        }
      }

      if (artistInput.gender !== undefined && ['Male', 'Female', 'Other', ''].includes(artistInput.gender)) {
        if (artistInput.gender !== artist.gender) {
          artist.gender = artistInput.gender;
          changedFields.push('artist.gender');
        }
      }

      if (artistInput.status !== undefined && ['Active', 'Inactive', 'Archived'].includes(artistInput.status)) {
        if (artistInput.status !== artist.status) {
          artist.status = artistInput.status;
          changedFields.push('artist.status');
        }
      }

      if (artistInput.preferredGenreId !== undefined || artistInput.preferredGenre !== undefined) {
        const resolved = await resolveGenreByIdOrName(
          artistInput.preferredGenreId,
          artistInput.preferredGenre
        );
        if (resolved) {
          if (resolved.id) artist.preferredGenreId = resolved.id;
          artist.preferredGenre = resolved.name;
          changedFields.push('artist.preferredGenre');
        }
      }

      if (artistInput.registrationDate !== undefined && String(artistInput.registrationDate).trim() !== '') {
        const dateStr = String(artistInput.registrationDate).trim().slice(0, 10);
        if (!isValidDateStr(dateStr)) {
          throw new AppError('Invalid registration date. Use YYYY-MM-DD format.', 400, 'INVALID_DATE');
        }
        const nextRegDate = buildAddisAbabaDateTime(dateStr, '09:00');
        const currentRegDate = artist.registrationDate || artist.createdAt;
        const currentDateStr = currentRegDate ? new Date(currentRegDate).toISOString().slice(0, 10) : '';

        if (dateStr !== currentDateStr) {
          if (!artist.originalRegistrationDate) {
            artist.originalRegistrationDate = artist.createdAt || new Date();
          }
          artist.registrationDateHistory = [
            ...(Array.isArray(artist.registrationDateHistory) ? artist.registrationDateHistory : []),
            {
              previousDate: currentRegDate || null,
              newDate: nextRegDate,
              changedBy: actor,
              changedAt: new Date(),
              note: String(artistInput.registrationDateNote || 'Edited from Artist Profile').trim().slice(0, 300),
            },
          ];
          artist.registrationDate = nextRegDate;
          changedFields.push('artist.registrationDate');
        }
      }

      await artist.save(opts);

      if (changedFields.includes('artist.fullName') || changedFields.includes('artist.phoneNumber')) {
        await Promise.all([
          Appointment.updateMany(
            { artistObjectId: artist._id },
            { $set: { artistNameSnapshot: artist.fullName, artistPhoneSnapshot: artist.phoneNumber } },
            opts
          ),
          Payment.updateMany(
            { artistObjectId: artist._id },
            { $set: { artistNameSnapshot: artist.fullName, artistPhoneSnapshot: artist.phoneNumber } },
            opts
          ),
        ]);
      }
    }

    // 2. Project Information
    let targetProject = null;
    const projectInput = payload.project;
    if (projectInput && typeof projectInput === 'object' && projectInput.projectId) {
      targetProject = await MusicProject.findOne(
        {
          projectId: String(projectInput.projectId).trim().toUpperCase(),
          artistObjectId: artist._id,
          deletedAt: null,
        },
        null,
        opts
      );
      if (!targetProject) {
        throw new AppError('Linked music project not found for this artist.', 404, 'PROJECT_NOT_FOUND');
      }

      if (projectInput.projectName !== undefined) {
        const pname = String(projectInput.projectName).trim();
        if (pname.length < 2) {
          throw new AppError('Project name must be at least 2 characters.', 400, 'VALIDATION_ERROR');
        }
        if (pname !== targetProject.projectName) {
          targetProject.projectName = pname;
          targetProject.normalizedProjectName = normalizeText(pname);
          changedFields.push('project.projectName');
        }
      }

      if (projectInput.genreId !== undefined || projectInput.genreName !== undefined) {
        const g = await resolveGenreByIdOrName(projectInput.genreId, projectInput.genreName);
        if (g) {
          if (g.id) targetProject.genreId = g.id;
          targetProject.genreName = g.name;
          changedFields.push('project.genreName');
        }
      }

      if (projectInput.priority !== undefined && ['Normal', 'Urgent'].includes(projectInput.priority)) {
        if (projectInput.priority !== targetProject.priority) {
          targetProject.priority = projectInput.priority;
          changedFields.push('project.priority');
        }
      }

      if (projectInput.notes !== undefined) {
        const nextNotes = String(projectInput.notes || '').trim();
        if (nextNotes !== (targetProject.notes || '')) {
          targetProject.notes = nextNotes;
          changedFields.push('project.notes');
        }
      }

      if (projectInput.status !== undefined && projectInput.status !== targetProject.status) {
        const allowedStatuses = [
          'Registered', 'Planning', 'Awaiting Artist Contact', 'Appointment Scheduled',
          'Ready for Recording', 'In Recording', 'Recording Completed', 'Mixing',
          'Mastering', 'Completed', 'Cancelled',
        ];
        if (allowedStatuses.includes(projectInput.status)) {
          const previousStatus = targetProject.status;
          targetProject.status = projectInput.status;
          targetProject.statusHistory = [
            ...(Array.isArray(targetProject.statusHistory) ? targetProject.statusHistory : []),
            {
              previousStatus,
              status: projectInput.status,
              changedAt: new Date(),
              note: 'Updated via Complete Artist Editor',
              changedBy: actor,
            },
          ];
          changedFields.push('project.status');
        }
      }

      for (const dateField of ['sampleRecordingDate', 'expectedNextVisitDate', 'finalRecordingAppointmentDate']) {
        if (projectInput[dateField] !== undefined) {
          const v = String(projectInput[dateField] || '').trim().slice(0, 10);
          if (v === '') {
            targetProject[dateField] = null;
            changedFields.push(`project.${dateField}`);
          } else if (isValidDateStr(v)) {
            targetProject[dateField] = buildAddisAbabaDateTime(v, '09:00');
            changedFields.push(`project.${dateField}`);
          }
        }
      }

      await targetProject.save(opts);

      if (changedFields.includes('project.projectName')) {
        await Promise.all([
          Appointment.updateMany(
            { projectObjectId: targetProject._id },
            { $set: { projectNameSnapshot: targetProject.projectName } },
            opts
          ),
          Payment.updateMany(
            { projectObjectId: targetProject._id },
            { $set: { projectNameSnapshot: targetProject.projectName } },
            opts
          ),
        ]);
      }
    } else {
      targetProject = await MusicProject.findOne(
        { artistObjectId: artist._id, deletedAt: null },
        null,
        opts
      ).sort({ createdAt: -1 });
    }

    // 3. Recording Schedule Editing (never creates duplicates)
    const scheduleInput = payload.schedule;
    if (scheduleInput && typeof scheduleInput === 'object' && scheduleInput.appointmentDate) {
      const dateStr = String(scheduleInput.appointmentDate).trim().slice(0, 10);
      const startTime = String(scheduleInput.startTime || '09:00').trim();
      const endTime = String(scheduleInput.endTime || '10:30').trim();
      if (!isValidDateStr(dateStr)) {
        throw new AppError('Invalid schedule date. Use YYYY-MM-DD format.', 400, 'INVALID_DATE');
      }
      if (!isValidTimeStr(startTime) || !isValidTimeStr(endTime) || minutesBetweenTimes(startTime, endTime) <= 0) {
        throw new AppError('End time must be after start time (HH:mm format).', 400, 'INVALID_TIME');
      }

      const startDateTime = buildAddisAbabaDateTime(dateStr, startTime);
      const endDateTime = buildAddisAbabaDateTime(dateStr, endTime);

      let apt = null;
      if (scheduleInput.appointmentId) {
        apt = await Appointment.findOne(
          {
            appointmentId: String(scheduleInput.appointmentId).trim().toUpperCase(),
            artistObjectId: artist._id,
          },
          null,
          opts
        );
      }

      if (apt) {
        const prevDate = apt.appointmentDate;
        const prevStart = apt.startTime;
        const prevEnd = apt.endTime;
        const prevStatus = apt.appointmentStatus;
        const dateOrTimeChanged = prevDate !== dateStr || prevStart !== startTime || prevEnd !== endTime;

        apt.appointmentDate = dateStr;
        apt.startTime = startTime;
        apt.endTime = endTime;
        apt.startDateTime = startDateTime;
        apt.endDateTime = endDateTime;
        if (scheduleInput.priority && ['Normal', 'Urgent'].includes(scheduleInput.priority)) {
          apt.priority = scheduleInput.priority;
        }
        if (scheduleInput.studioRoom !== undefined) {
          apt.studioRoom = String(scheduleInput.studioRoom || 'Main Studio Room').trim();
        }
        if (scheduleInput.producerNotes !== undefined) {
          apt.producerNotes = String(scheduleInput.producerNotes || '').trim();
        }
        if (dateOrTimeChanged) {
          apt.rescheduleHistory = [
            ...(Array.isArray(apt.rescheduleHistory) ? apt.rescheduleHistory : []),
            {
              previousDate: prevDate,
              previousStartTime: prevStart,
              previousEndTime: prevEnd,
              newDate: dateStr,
              newStartTime: startTime,
              newEndTime: endTime,
              reason: String(scheduleInput.rescheduleReason || 'Edited from Artist Profile').trim().slice(0, 400),
              rescheduledBy: actor,
              rescheduledAt: new Date(),
            },
          ];
          if (!scheduleInput.appointmentStatus || scheduleInput.appointmentStatus === prevStatus) {
            apt.appointmentStatus = 'Rescheduled';
          }
          changedFields.push('schedule.rescheduled');
        }
        if (scheduleInput.appointmentStatus && scheduleInput.appointmentStatus !== prevStatus) {
          apt.appointmentStatus = scheduleInput.appointmentStatus;
          apt.statusHistory = [
            ...(Array.isArray(apt.statusHistory) ? apt.statusHistory : []),
            {
              previousStatus: prevStatus,
              status: scheduleInput.appointmentStatus,
              note: String(scheduleInput.rescheduleReason || 'Updated from Artist Profile').trim().slice(0, 400),
              changedBy: actor,
              changedAt: new Date(),
            },
          ];
          changedFields.push('schedule.appointmentStatus');
        }
        await apt.save(opts);
      } else if (targetProject) {
        const appointmentId = await getNextSequenceId('appointment', 'ADS-APT', 4);
        await Appointment.create(
          [
            {
              appointmentId,
              artistObjectId: artist._id,
              artistId: artist.artistId,
              artistNameSnapshot: artist.fullName,
              artistPhoneSnapshot: artist.phoneNumber,
              projectObjectId: targetProject._id,
              projectId: targetProject.projectId,
              projectNameSnapshot: targetProject.projectName,
              genreId: targetProject.genreId || null,
              genreName: targetProject.genreName || artist.preferredGenre,
              appointmentDate: dateStr,
              startTime,
              endTime,
              startDateTime,
              endDateTime,
              appointmentType: targetProject.projectType === 'Album' ? 'Album Recording' : 'Single Recording',
              priority: scheduleInput.priority === 'Urgent' ? 'Urgent' : 'Normal',
              appointmentStatus: scheduleInput.appointmentStatus || 'Scheduled',
              studioRoom: String(scheduleInput.studioRoom || 'Main Studio Room').trim(),
              producerNotes: String(scheduleInput.producerNotes || '').trim(),
              statusHistory: [
                {
                  previousStatus: null,
                  status: scheduleInput.appointmentStatus || 'Scheduled',
                  note: 'Created from Artist Profile Editor',
                  changedBy: actor,
                  changedAt: new Date(),
                },
              ],
            },
          ],
          opts
        );
        changedFields.push('schedule.created');
      } else {
        warnings.push('No project found to link a new recording appointment.');
      }
    }

    // 4. Financial corrections (in-place corrections, zero duplicate payments!)
    const financeInput = payload.finance || {};
    const mergedFinanceInput = {
      ...financeInput,
      totalProjectPrice:
        financeInput.totalProjectPrice !== undefined
          ? financeInput.totalProjectPrice
          : financeInput.totalPayment !== undefined
          ? financeInput.totalPayment
          : projectInput?.totalProjectPrice,
      initialPayment:
        financeInput.initialPayment !== undefined
          ? financeInput.initialPayment
          : projectInput?.initialPayment,
      remainingBalance:
        financeInput.remainingBalance !== undefined
          ? financeInput.remainingBalance
          : financeInput.remainingPayment !== undefined
          ? financeInput.remainingPayment
          : projectInput?.remainingBalance,
    };

    const hasFinanceCorrection =
      mergedFinanceInput.totalProjectPrice !== undefined ||
      mergedFinanceInput.totalPayment !== undefined ||
      mergedFinanceInput.initialPayment !== undefined ||
      mergedFinanceInput.remainingBalance !== undefined ||
      mergedFinanceInput.remainingPayment !== undefined ||
      mergedFinanceInput.totalAmountPaid !== undefined ||
      (Array.isArray(mergedFinanceInput.editPayments) && mergedFinanceInput.editPayments.length > 0);

    let financialOutcome = null;
    if (hasFinanceCorrection && targetProject) {
      financialOutcome = await applyFinancialCorrections({
        artist,
        project: targetProject,
        financeInput: mergedFinanceInput,
        actor,
        session,
      });
      changedFields.push(...financialOutcome.changedFields);
    }

    // 4b. Explicit new additional payment (with ALL required Payment schema fields!)
    const np = financeInput.newPayment;
    if (np && Number(np.amount) > 0) {
      if (!targetProject) {
        throw new AppError('No project found to record the additional payment.', 400, 'PROJECT_NOT_FOUND');
      }
      const amountSantim = validatePositiveMoney(np.amount, 'Additional payment');
      const paymentDate =
        np.paymentDate && isValidDateStr(String(np.paymentDate).slice(0, 10))
          ? String(np.paymentDate).slice(0, 10)
          : new Date().toISOString().slice(0, 10);
      const paymentMethod = ['Cash', 'Bank Transfer', 'Telebirr', 'Other'].includes(np.paymentMethod)
        ? np.paymentMethod
        : 'Cash';

      const prevPaidSantim = toSantim(targetProject.totalPaymentsReceived || 0);
      const prevRefundSantim = toSantim(targetProject.totalRefunds || 0);
      const netBeforeSantim = Math.max(0, prevPaidSantim - prevRefundSantim);
      const priceSantim = toSantim(targetProject.totalProjectPrice || 0);
      const balBeforeSantim = Math.max(0, priceSantim - netBeforeSantim);
      const netAfterSantim = netBeforeSantim + amountSantim;
      const balAfterSantim = Math.max(0, priceSantim - netAfterSantim);

      const paymentId = await getNextSequenceId('payment', 'ADS-PAY', 4);
      const receiptNumber = await getNextSequenceId('receipt', 'ADS-RCP', 4);

      const [createdPay] = await Payment.create(
        [
          {
            paymentId,
            receiptNumber,
            artistObjectId: artist._id,
            artistId: artist.artistId,
            artistNameSnapshot: artist.fullName,
            artistPhoneSnapshot: artist.phoneNumber,
            projectObjectId: targetProject._id,
            projectId: targetProject.projectId,
            projectNameSnapshot: targetProject.projectName,
            projectType: targetProject.projectType,
            amount: fromSantim(amountSantim),
            amountSantim,
            agreedProjectPrice: fromSantim(priceSantim),
            previousPaidAmount: fromSantim(netBeforeSantim),
            previousBalance: fromSantim(balBeforeSantim),
            totalPaidAfter: fromSantim(netAfterSantim),
            remainingBalanceAfter: fromSantim(balAfterSantim),
            paymentDate,
            paymentMethod,
            notes: String(np.notes || '').trim(),
            referenceNumber: String(np.referenceNumber || '').trim(),
            isInitialDeposit: false,
            status: 'Completed',
            createdBy: actor,
          },
        ],
        opts
      );

      await syncProjectFinancialTotals(targetProject, session);
      changedFields.push(`payment.created:${createdPay.paymentId}`);

      await FinancialAuditLog.create(
        [
          {
            entityType: 'payment',
            entityId: createdPay.paymentId,
            action: 'payment_created',
            performedBy: actor,
            amount: createdPay.amount,
            previousState: { artistId: artist.artistId, netPaid: fromSantim(netBeforeSantim) },
            newState: {
              artistId: artist.artistId,
              amount: createdPay.amount,
              paymentDate,
              paymentMethod,
              receiptNumber,
            },
            reason: String(np.notes || 'Recorded via Complete Artist Editor').trim().slice(0, 300),
          },
        ],
        opts
      );
    }

    return {
      artist,
      project: targetProject,
      financials: financialOutcome?.correctedState || (targetProject
        ? {
            initialPayment: Number(targetProject.initialPayment || 0),
            totalProjectPrice: Number(targetProject.totalProjectPrice || 0),
            totalPaymentsReceived: Number(targetProject.totalPaymentsReceived || 0),
            remainingBalance: Number(targetProject.remainingBalance || 0),
            paymentStatus: targetProject.paymentStatus,
          }
        : null),
      changedFields,
      warnings,
    };
  });

  await logActivity({
    req,
    action: 'artist_profile_edited_complete',
    module: 'artists',
    targetId: result.artist.artistId,
    changes: { changedFields: result.changedFields, transactionMode },
    details: `Updated ${result.changedFields.length} field(s) for ${result.artist.fullName} (${result.artist.artistId}).`,
  });

  return res.status(200).json({
    success: true,
    message:
      result.changedFields.length > 0
        ? `Saved ${result.changedFields.length} update(s) for ${result.artist.fullName}.`
        : 'No changes detected.',
    data: {
      artistId: result.artist.artistId,
      projectId: result.project?.projectId || null,
      financials: result.financials,
      changedFields: result.changedFields,
      warnings: result.warnings,
      transactionMode,
    },
  });
});
