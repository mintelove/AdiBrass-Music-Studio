import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateProjectLedgerState,
  calculateSynchronizedRemaining,
  resolvePaymentStatusFromAmounts,
} from '../src/controllers/artistCompleteController.js';
import { FinancialAuditLog } from '../src/models/FinancialAuditLog.js';
import { MusicProject } from '../src/models/MusicProject.js';

test('FinancialAuditLog accepts project and artist entityTypes without ValidationError', () => {
  const projectLog = new FinancialAuditLog({
    entityType: 'project',
    entityId: 'ADS-PRJ-0001',
    action: 'project_price_corrected',
    amount: 12000,
    performedBy: 'admin',
  });
  assert.equal(projectLog.validateSync(), undefined);

  const artistLog = new FinancialAuditLog({
    entityType: 'artist',
    entityId: 'ADS-ART-0001',
    action: 'financial_summary_corrected',
    performedBy: 'admin',
  });
  assert.equal(artistLog.validateSync(), undefined);
});

test('MusicProject paymentStatus enum accepts Overpaid status during downward price correction', () => {
  const doc = new MusicProject({
    projectId: 'ADS-PRJ-9999',
    artistObjectId: '507f1f77bcf86cd799439011',
    artistId: 'ADS-ART-0001',
    projectName: 'Test Single',
    normalizedProjectName: 'test single',
    projectType: 'Single',
    genreId: '507f1f77bcf86cd799439012',
    genreName: 'Afrobeat',
    estimatedDuration: { hours: 2, minutes: 0, totalMinutes: 120 },
    totalProjectPrice: 5000,
    initialPayment: 7000,
    totalPaymentsReceived: 7000,
    remainingBalance: 0,
    paymentStatus: 'Overpaid',
    description: 'Unit test validation',
  });
  assert.equal(doc.validateSync(), undefined);
});

test('calculateProjectLedgerState recomputes running balances chronologically after correction', () => {
  const activePayments = [
    {
      paymentId: 'ADS-PAY-0001',
      amount: 5000,
      amountSantim: 500000,
      refundedAmount: 0,
      refundedAmountSantim: 0,
      paymentDate: '2026-12-20',
      isInitialDeposit: true,
      createdAt: '2026-12-20T09:00:00Z',
    },
    {
      paymentId: 'ADS-PAY-0002',
      amount: 3000,
      amountSantim: 300000,
      refundedAmount: 0,
      refundedAmountSantim: 0,
      paymentDate: '2026-12-25',
      isInitialDeposit: false,
      createdAt: '2026-12-25T10:00:00Z',
    },
  ];

  // Suppose admin corrected Total Project Price from 15,000 -> 10,000 ETB
  const ledger = calculateProjectLedgerState(10000, activePayments);

  assert.equal(ledger.computed.totalProjectPrice, 10000);
  assert.equal(ledger.computed.totalPaymentsReceived, 8000);
  assert.equal(ledger.computed.remainingBalance, 2000);
  assert.equal(ledger.computed.paymentStatus, 'Partially Paid');
  assert.equal(ledger.initialPayment, 5000);

  // Payment 1 snapshot
  assert.equal(ledger.snapshots[0].previousPaidAmount, 0);
  assert.equal(ledger.snapshots[0].previousBalance, 10000);
  assert.equal(ledger.snapshots[0].totalPaidAfter, 5000);
  assert.equal(ledger.snapshots[0].remainingBalanceAfter, 5000);

  // Payment 2 snapshot
  assert.equal(ledger.snapshots[1].previousPaidAmount, 5000);
  assert.equal(ledger.snapshots[1].previousBalance, 5000);
  assert.equal(ledger.snapshots[1].totalPaidAfter, 8000);
  assert.equal(ledger.snapshots[1].remainingBalanceAfter, 2000);
});

test('calculateProjectLedgerState flags Overpaid when total price is lowered below paid total', () => {
  const activePayments = [
    {
      paymentId: 'ADS-PAY-0001',
      amount: 7000,
      amountSantim: 700000,
      refundedAmount: 0,
      refundedAmountSantim: 0,
      paymentDate: '2026-12-20',
      isInitialDeposit: true,
    },
  ];

  const ledger = calculateProjectLedgerState(5000, activePayments);
  assert.equal(ledger.computed.totalPaymentsReceived, 7000);
  assert.equal(ledger.computed.remainingBalance, 0);
  assert.equal(ledger.computed.overpaidAmount, 2000);
  assert.equal(ledger.computed.paymentStatus, 'Overpaid');
});

test('calculateProjectLedgerState handles exact decimal ETB amounts with zero floating-point drift', () => {
  const activePayments = [
    {
      paymentId: 'ADS-PAY-0001',
      amount: 333.33,
      amountSantim: 33333,
      refundedAmount: 0,
      refundedAmountSantim: 0,
      paymentDate: '2026-12-20',
      isInitialDeposit: true,
    },
    {
      paymentId: 'ADS-PAY-0002',
      amount: 666.67,
      amountSantim: 66667,
      refundedAmount: 0,
      refundedAmountSantim: 0,
      paymentDate: '2026-12-21',
      isInitialDeposit: false,
    },
  ];

  const ledger = calculateProjectLedgerState(1000, activePayments);
  assert.equal(ledger.computed.totalPaymentsReceived, 1000);
  assert.equal(ledger.computed.remainingBalance, 0);
  assert.equal(ledger.computed.paymentStatus, 'Paid');
});

test('MusicProject persists independent Initial, Total, and Remaining Payment override fields cleanly', () => {
  const doc = new MusicProject({
    projectId: 'ADS-PRJ-8888',
    artistObjectId: '507f1f77bcf86cd799439011',
    artistId: 'ADS-ART-0001',
    projectName: 'Override Test Single',
    normalizedProjectName: 'override test single',
    projectType: 'Single',
    genreId: '507f1f77bcf86cd799439012',
    genreName: 'Afrobeat',
    estimatedDuration: { hours: 1, minutes: 30, totalMinutes: 90 },
    totalProjectPrice: 12500,
    initialPayment: 4200,
    totalPaymentsReceived: 4200,
    remainingBalance: 7700,
    paymentStatus: resolvePaymentStatusFromAmounts({
      totalProjectPrice: 12500,
      totalPaymentsReceived: 4200,
      remainingBalance: 7700,
    }),
    manualFinancialOverride: true,
    financialCorrectedAt: new Date(),
    financialCorrectedBy: 'admin',
    description: 'Independent financial correction test',
  });

  assert.equal(doc.validateSync(), undefined);
  assert.equal(doc.initialPayment, 4200);
  assert.equal(doc.totalProjectPrice, 12500);
  assert.equal(doc.remainingBalance, 7700);
  assert.equal(doc.manualFinancialOverride, true);
  assert.equal(doc.paymentStatus, 'Partially Paid');
});

test('resolvePaymentStatusFromAmounts honors explicit remainingBalance=0 as Paid and paid>total as Overpaid', () => {
  assert.equal(
    resolvePaymentStatusFromAmounts({
      totalProjectPrice: 10000,
      totalPaymentsReceived: 8000,
      remainingBalance: 0,
    }),
    'Paid'
  );
  assert.equal(
    resolvePaymentStatusFromAmounts({
      totalProjectPrice: 5000,
      totalPaymentsReceived: 7000,
      remainingBalance: 0,
    }),
    'Overpaid'
  );
  assert.equal(
    resolvePaymentStatusFromAmounts({
      totalProjectPrice: 10000,
      totalPaymentsReceived: 0,
      remainingBalance: 10000,
    }),
    'Unpaid'
  );
});

test('calculateSynchronizedRemaining computes Remaining = Total - Initial - Additional without drift or negatives', () => {
  // Example 1: Total 10,000, Initial changed 2,000 -> 4,000 => Remaining 6,000
  assert.equal(
    calculateSynchronizedRemaining({ totalProjectPrice: 10000, initialPayment: 4000 }),
    6000
  );
  // Example 2: Initial 2,000, Total changed 10,000 -> 12,000 => Remaining 10,000
  assert.equal(
    calculateSynchronizedRemaining({ totalProjectPrice: 12000, initialPayment: 2000 }),
    10000
  );
  // Example 3: Initial equals Total => Remaining 0 (Fully Paid)
  assert.equal(
    calculateSynchronizedRemaining({ totalProjectPrice: 10000, initialPayment: 10000 }),
    0
  );
  // Accounts for real additional payments without double-counting
  assert.equal(
    calculateSynchronizedRemaining({
      totalProjectPrice: 10000,
      initialPayment: 2000,
      additionalPaid: 3000,
    }),
    5000
  );
  // Clamps negative balances cleanly to 0
  assert.equal(
    calculateSynchronizedRemaining({ totalProjectPrice: 10000, initialPayment: 12000 }),
    0
  );
  // Exact decimal precision
  assert.equal(
    calculateSynchronizedRemaining({ totalProjectPrice: 1000.5, initialPayment: 333.25 }),
    667.25
  );
});
