import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BUSINESS_RESET_COLLECTIONS,
  RESET_PRESERVED_COLLECTIONS,
  RESET_COUNTER_KEYS,
  resetBusinessDatabase,
} from '../src/services/backupService.js';
import { resetDatabaseSchema } from '../src/middleware/workflowSchemas.js';
import { hashPassword, verifyPassword } from '../src/services/authService.js';

/**
 * Safe isolated unit & security tests for Database Reset.
 * Uses an in-memory mock MongoDB handle — NEVER touches the live production Atlas database.
 */
function createMockDb(initialData = {}) {
  const store = new Map();
  for (const [name, docs] of Object.entries(initialData)) {
    store.set(name, [...docs]);
  }
  const dropped = [];
  return {
    store,
    dropped,
    listCollections({ name }) {
      return {
        async hasNext() {
          return store.has(name);
        },
      };
    },
    collection(name) {
      return {
        async deleteMany(filter = {}) {
          const rows = store.get(name) || [];
          if (Object.keys(filter).length === 0) {
            const count = rows.length;
            store.set(name, []);
            return { deletedCount: count };
          }
          if (filter._id && Array.isArray(filter._id.$in)) {
            const blocked = new Set(filter._id.$in);
            const remaining = rows.filter((r) => !blocked.has(r._id));
            const deletedCount = rows.length - remaining.length;
            store.set(name, remaining);
            return { deletedCount };
          }
          return { deletedCount: 0 };
        },
      };
    },
    async dropCollection(name) {
      dropped.push(name);
    },
  };
}

test('resetDatabaseSchema rejects missing, mismatched, or wrong confirmation phrase', () => {
  assert.equal(
    resetDatabaseSchema.safeParse({
      currentPassword: 'Secret123',
      confirmPassword: 'DifferentPassword',
      confirmation: 'RESET ENTIRE DATABASE',
    }).success,
    false
  );

  assert.equal(
    resetDatabaseSchema.safeParse({
      currentPassword: 'Secret123',
      confirmPassword: 'Secret123',
      confirmation: 'wrong phrase',
    }).success,
    false
  );

  assert.equal(
    resetDatabaseSchema.safeParse({
      currentPassword: '',
      confirmPassword: '',
      confirmation: 'RESET ENTIRE DATABASE',
    }).success,
    false
  );

  assert.equal(
    resetDatabaseSchema.safeParse({
      currentPassword: 'Secret123',
      confirmPassword: 'Secret123',
      confirmation: 'RESET ENTIRE DATABASE',
    }).success,
    true
  );
});

test('BUSINESS_RESET_COLLECTIONS never overlaps RESET_PRESERVED_COLLECTIONS', () => {
  for (const preserved of RESET_PRESERVED_COLLECTIONS) {
    assert.equal(
      BUSINESS_RESET_COLLECTIONS.includes(preserved),
      false,
      `Preserved collection "${preserved}" must never be in BUSINESS_RESET_COLLECTIONS`
    );
  }
  assert.equal(RESET_PRESERVED_COLLECTIONS.includes('admins'), true);
  assert.equal(RESET_PRESERVED_COLLECTIONS.includes('studio_settings'), true);
  assert.equal(RESET_COUNTER_KEYS.includes('backup'), false);
});

test('resetBusinessDatabase clears business collections, resets business counters, preserves admins/settings/indexes', async () => {
  const mockDb = createMockDb({
    admins: [{ _id: 'a1', username: 'admin', role: 'admin' }],
    studio_settings: [{ _id: 's1', studioName: 'Adi Music Studio' }],
    backup_records: [{ _id: 'b1', backupId: 'ADS-BKP-0001' }],
    activity_logs: [{ _id: 'l1', action: 'login_success' }],
    push_subscriptions: [{ _id: 'ps1', endpoint: 'https://example.com/sub' }],
    artists: [{ _id: 'art1' }, { _id: 'art2' }],
    appointments: [{ _id: 'apt1' }],
    payments: [{ _id: 'pay1' }, { _id: 'pay2' }, { _id: 'pay3' }],
    expenses: [{ _id: 'exp1' }],
    notifications: [{ _id: 'n1' }],
    counters: [
      { _id: 'artist', seq: 2 },
      { _id: 'payment', seq: 3 },
      { _id: 'backup', seq: 5 },
    ],
  });

  let snapshotCreated = false;
  const result = await resetBusinessDatabase({
    performedBy: 'admin',
    db: mockDb,
    createSnapshot: async () => {
      snapshotCreated = true;
      return { backupId: 'ADS-BKP-TEST' };
    },
  });

  assert.equal(snapshotCreated, true);
  assert.equal(result.preResetBackupId, 'ADS-BKP-TEST');
  assert.equal(result.totalDeleted, 8);
  assert.equal(result.resetCounters, 2);

  // Business collections wiped
  assert.equal(mockDb.store.get('artists').length, 0);
  assert.equal(mockDb.store.get('appointments').length, 0);
  assert.equal(mockDb.store.get('payments').length, 0);
  assert.equal(mockDb.store.get('expenses').length, 0);
  assert.equal(mockDb.store.get('notifications').length, 0);

  // Preserved collections untouched
  assert.equal(mockDb.store.get('admins').length, 1);
  assert.equal(mockDb.store.get('studio_settings').length, 1);
  assert.equal(mockDb.store.get('backup_records').length, 1);
  assert.equal(mockDb.store.get('activity_logs').length, 1);
  assert.equal(mockDb.store.get('push_subscriptions').length, 1);

  // Backup sequence preserved while business counters cleared
  assert.deepEqual(mockDb.store.get('counters'), [{ _id: 'backup', seq: 5 }]);

  // Never calls dropCollection
  assert.equal(mockDb.dropped.length, 0);
});

test('resetBusinessDatabase aborts cleanly when safety snapshot fails', async () => {
  const mockDb = createMockDb({
    artists: [{ _id: 'art1' }],
    admins: [{ _id: 'a1', username: 'admin' }],
  });

  await assert.rejects(
    () =>
      resetBusinessDatabase({
        performedBy: 'admin',
        db: mockDb,
        createSnapshot: async () => {
          throw new Error('Disk read-only');
        },
      }),
    /Disk read-only/
  );

  // Zero data deleted when snapshot failed
  assert.equal(mockDb.store.get('artists').length, 1);
  assert.equal(mockDb.store.get('admins').length, 1);
});

test('bcrypt password verification rejects wrong password and accepts exact match', async () => {
  const hash = await hashPassword('CorrectHorse#99');
  assert.equal(await verifyPassword('WrongPassword', hash), false);
  assert.equal(await verifyPassword('CorrectHorse#99', hash), true);
});
