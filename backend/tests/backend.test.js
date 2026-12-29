import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {
  normalizeEthiopianPhone,
  extractPhoneSearchTokens,
} from '../src/utils/phone.js';
import {
  toSantim,
  fromSantim,
  computeProjectFinancials,
  calculateNetIncome,
} from '../src/utils/money.js';
import {
  buildReminderEventKey,
  planRemindersForAppointment,
} from '../src/utils/reminderPlanner.js';
import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';
import { hashPassword, verifyPassword } from '../src/services/authService.js';

test('env resolves cleanly from backend/.env without exposing secrets', () => {
  assert.ok(env.timezone);
  assert.ok(env.mongodbDbName);
  assert.equal(typeof env.port, 'number');
});

test('Ethiopian phone normalization handles all supported formats', () => {
  for (const input of ['0912345678', '912345678', '251912345678', '+251912345678']) {
    const res = normalizeEthiopianPhone(input);
    assert.equal(res.isValid, true);
    assert.equal(res.normalized, '251912345678');
    assert.equal(res.local, '0912345678');
  }
  assert.equal(normalizeEthiopianPhone('0712345678').normalized, '251712345678');
  assert.equal(normalizeEthiopianPhone('12345').isValid, false);

  const tokens = extractPhoneSearchTokens('0912');
  assert.ok(tokens.includes('0912'));
  assert.ok(tokens.includes('251912'));
});

test('integer-santim money math avoids floating-point drift', () => {
  assert.equal(toSantim(0.1) + toSantim(0.2), 30);
  assert.equal(fromSantim(30), 0.3);

  const partial = computeProjectFinancials({
    totalProjectPrice: 20000,
    totalPaymentsReceived: 8000,
    totalRefunds: 0,
  });
  assert.equal(partial.netPaymentsReceived, 8000);
  assert.equal(partial.remainingBalance, 12000);
  assert.equal(partial.paymentStatus, 'Partially Paid');

  const refunded = computeProjectFinancials({
    totalProjectPrice: 10000,
    totalPaymentsReceived: 5000,
    totalRefunds: 5000,
  });
  assert.equal(refunded.paymentStatus, 'Refunded');
  assert.equal(refunded.remainingBalance, 10000);

  const net = calculateNetIncome({
    totalPayments: 50000,
    totalRefunds: 5000,
    totalExpenses: 12500.5,
  });
  assert.equal(net.totalIncome, 45000);
  assert.equal(net.netIncome, 32499.5);
});

test('reminder planner generates idempotent versioned keys and skips cancelled appointments', () => {
  const now = new Date('2026-12-28T08:00:00Z');
  const start = new Date('2026-12-30T10:00:00Z');
  const end = new Date('2026-12-30T12:00:00Z');

  const planned = planRemindersForAppointment({
    appointmentId: 'ADS-APT-0001',
    scheduleVersion: 1,
    startDateTime: start,
    endDateTime: end,
    contactStatus: 'Not Contacted',
    appointmentStatus: 'Scheduled',
    now,
  });
  const keys = planned.map((r) => r.eventKey);
  assert.ok(keys.includes(buildReminderEventKey({ appointmentId: 'ADS-APT-0001', scheduleVersion: 1, reminderType: 'reminder_24h' })));
  assert.ok(keys.includes(buildReminderEventKey({ appointmentId: 'ADS-APT-0001', scheduleVersion: 1, reminderType: 'reminder_2h' })));
  assert.ok(keys.includes(buildReminderEventKey({ appointmentId: 'ADS-APT-0001', scheduleVersion: 1, reminderType: 'reminder_30m' })));

  const rescheduled = planRemindersForAppointment({
    appointmentId: 'ADS-APT-0001',
    scheduleVersion: 2,
    startDateTime: start,
    endDateTime: end,
    contactStatus: 'Confirmed',
    appointmentStatus: 'Rescheduled',
    now,
  });
  assert.ok(rescheduled.every((r) => r.eventKey.includes(':v2:')));

  const cancelled = planRemindersForAppointment({
    appointmentId: 'ADS-APT-0001',
    scheduleVersion: 2,
    startDateTime: start,
    endDateTime: end,
    appointmentStatus: 'Cancelled',
    now,
  });
  assert.equal(cancelled.length, 0);
});

test('Express app enforces single-Admin auth (401 protected, 404 registration/staff routes)', async () => {
  const app = createApp();
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));

  try {
    const { port } = server.address();
    const base = `http://127.0.0.1:${port}`;

    for (const disabled of ['/api/auth/register', '/api/register', '/api/users', '/api/staff', '/api/roles']) {
      const res = await fetch(`${base}${disabled}`, { method: 'POST' });
      assert.equal(res.status, 404, `Expected 404 for ${disabled}`);
    }

    for (const protectedPath of [
      '/api/artists',
      '/api/genres',
      '/api/projects',
      '/api/appointments',
      '/api/notifications',
      '/api/finance/dashboard',
      '/api/settings',
      '/api/system/backups',
      '/api/system/health',
    ]) {
      const res = await fetch(`${base}${protectedPath}`);
      assert.equal(res.status, 401, `Expected 401 for ${protectedPath}`);
    }

    const healthRes = await fetch(`${base}/api/health`);
    assert.equal(healthRes.status, 200);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('bcrypt password hashing stores only a hash and rejects wrong passwords', async () => {
  const secret = env.initialAdmin.password || 'TestPass123';
  const hash = await hashPassword(secret);
  assert.notEqual(hash, secret);
  assert.ok(hash.startsWith('$2a$') || hash.startsWith('$2b$'));
  assert.equal(await verifyPassword(secret, hash), true);
  assert.equal(await verifyPassword(`${secret}-wrong`, hash), false);
});
