import { isDatabaseConnected } from '../config/database.js';
import { processDueReminders } from './notificationService.js';
import { logger } from '../utils/logger.js';

let intervalHandle = null;
let running = false;

export function startReminderScheduler() {
  if (intervalHandle) return;

  const intervalMs = Math.max(
    15000,
    Number.parseInt(process.env.REMINDER_POLL_INTERVAL_MS, 10) || 60000
  );

  const tick = async () => {
    if (running || !isDatabaseConnected()) return;
    running = true;
    try {
      const stats = await processDueReminders({ now: new Date(), limit: 25 });
      if (stats.claimed > 0) {
        logger.info('Processed due reminder events', stats);
      }
    } catch (err) {
      logger.error('Reminder scheduler tick failed', { reason: err.message });
    } finally {
      running = false;
    }
  };

  intervalHandle = setInterval(tick, intervalMs);
  if (typeof intervalHandle.unref === 'function') {
    intervalHandle.unref();
  }
  logger.info(`Reminder scheduler started (interval: ${Math.round(intervalMs / 1000)}s)`);
}

export function stopReminderScheduler() {
  if (intervalHandle) {
    clearInterval(intervalHandle);
    intervalHandle = null;
    logger.info('Reminder scheduler stopped');
  }
}
