import mongoose from 'mongoose';
import { logger } from './logger.js';

/**
 * Runs a callback inside a MongoDB transaction when supported (Atlas / replica set).
 * Reports transactionMode explicitly so callers/logs never misrepresent atomicity.
 */
export async function runWithOptionalTransaction(fn) {
  let session = null;
  try {
    session = await mongoose.startSession();
    let result;
    await session.withTransaction(async () => {
      result = await fn(session);
    });
    return { result, transactionMode: 'replica_set_transaction' };
  } catch (err) {
    const msg = String(err?.message || '');
    const isUnsupportedTx =
      err?.code === 20 ||
      msg.includes('Transaction numbers are only allowed on a replica set') ||
      msg.includes('does not support retryable writes');

    if (!isUnsupportedTx) {
      throw err;
    }

    logger.warn(
      'MongoDB deployment does not support multi-document transactions; executing safe ordered write without transaction session.'
    );
    const result = await fn(null);
    return { result, transactionMode: 'non_transactional_fallback' };
  } finally {
    if (session) {
      await session.endSession().catch(() => {});
    }
  }
}
