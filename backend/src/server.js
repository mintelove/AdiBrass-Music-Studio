import { env, assertJwtConfigured } from './config/env.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import { createApp } from './app.js';
import { initializeFirebaseAdmin } from './services/firebaseService.js';
import { initializeWebPush } from './services/webPushService.js';
import { startReminderScheduler, stopReminderScheduler } from './services/reminderScheduler.js';
import { logger } from './utils/logger.js';

process.env.TZ = env.timezone;

async function startServer() {
  try {
    assertJwtConfigured();
  } catch (err) {
    logger.error(err.message);
    process.exit(1);
  }

  const app = createApp();

  const server = app.listen(env.port, () => {
    logger.info(`Adibrass Music Studio API listening on http://localhost:${env.port} (${env.nodeEnv})`);
  });

  // Initialize Web Push (VAPID) and FCM gracefully
  initializeWebPush();
  await initializeFirebaseAdmin();

  // Connect to MongoDB Atlas (retries automatically if unavailable)
  const dbConnected = await connectDatabase({ scheduleOnFailure: true });
  if (!dbConnected) {
    logger.warn(
      'Server started, but MongoDB Atlas is NOT connected yet. Auth endpoints will return 503 until MONGODB_URI is configured and reachable.'
    );
  }
  startReminderScheduler();

  const shutdown = async (signal) => {
    logger.info(`Received ${signal}. Shutting down gracefully...`);
    stopReminderScheduler();
    server.close(async () => {
      try {
        await disconnectDatabase();
        process.exit(0);
      } catch (err) {
        logger.error('Error during shutdown', { reason: err.message });
        process.exit(1);
      }
    });
    setTimeout(() => process.exit(1), 10000).unref();
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

startServer();
