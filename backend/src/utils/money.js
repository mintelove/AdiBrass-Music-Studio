/**
 * Decimal-safe monetary arithmetic for Ethiopian Birr (ETB).
 * Uses integer santim (1 ETB = 100 santim) to avoid floating-point drift.
 */
export function toSantim(amount) {
  const num = Number(amount);
  if (!Number.isFinite(num)) {
    throw new Error('Invalid monetary amount');
  }
  return Math.round(num * 100);
}

export function fromSantim(santim) {
  return Math.round(Number(santim)) / 100;
}

export function hasAtMostTwoDecimals(amount) {
  const num = Number(amount);
  if (!Number.isFinite(num)) return false;
  return Math.abs(Math.round(num * 100) - num * 100) < 1e-6;
}

export function computeProjectFinancials({
  totalProjectPrice,
  totalPaymentsReceived,
  totalRefunds = 0,
}) {
  const priceSantim = Math.max(0, toSantim(totalProjectPrice || 0));
  const paymentsSantim = Math.max(0, toSantim(totalPaymentsReceived || 0));
  const refundsSantim = Math.max(0, toSantim(totalRefunds || 0));

  const netPaymentsSantim = Math.max(0, paymentsSantim - refundsSantim);
  const rawRemainingSantim = priceSantim - netPaymentsSantim;
  const remainingSantim = Math.max(0, rawRemainingSantim);
  const overpaidSantim = rawRemainingSantim < 0 ? Math.abs(rawRemainingSantim) : 0;

  let paymentStatus = 'Unpaid';
  if (refundsSantim > 0 && netPaymentsSantim === 0) {
    paymentStatus = 'Refunded';
  } else if (netPaymentsSantim === 0) {
    paymentStatus = 'Unpaid';
  } else if (overpaidSantim > 0) {
    paymentStatus = 'Overpaid';
  } else if (remainingSantim === 0) {
    paymentStatus = 'Paid';
  } else {
    paymentStatus = 'Partially Paid';
  }

  return {
    totalProjectPrice: fromSantim(priceSantim),
    totalPaymentsReceived: fromSantim(paymentsSantim),
    totalRefunds: fromSantim(refundsSantim),
    netPaymentsReceived: fromSantim(netPaymentsSantim),
    remainingBalance: fromSantim(remainingSantim),
    overpaidAmount: fromSantim(overpaidSantim),
    paymentStatus,
  };
}

export function calculateNetIncome({ totalPayments = 0, totalRefunds = 0, totalExpenses = 0 }) {
  const incomeSantim = Math.max(0, toSantim(totalPayments) - toSantim(totalRefunds));
  const expenseSantim = Math.max(0, toSantim(totalExpenses));
  return {
    totalIncome: fromSantim(incomeSantim),
    totalExpenses: fromSantim(expenseSantim),
    netIncome: fromSantim(incomeSantim - expenseSantim),
  };
}
