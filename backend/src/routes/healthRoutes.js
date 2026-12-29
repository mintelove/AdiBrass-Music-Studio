import { Router } from 'express';
import { getDatabaseStatus, pingDatabase } from '../config/database.js';
import { env } from '../config/env.js';

const router = Router();

router.get('/', async (_req, res) => {
  const ping = await pingDatabase({ timeoutMs: 4000 });
  const db = getDatabaseStatus();
  const isDbHealthy = Boolean(db.connected && ping.ok);

  return res.status(200).json({
    success: true,
    data: {
      service: 'Adibrass Music Studio API',
      status: isDbHealthy ? 'ok' : 'degraded',
      server: 'ok',
      timezone: env.timezone,
      timestamp: new Date().toISOString(),
      database: {
        ...db,
        connected: isDbHealthy,
        latencyMs: ping.latencyMs,
      },
    },
  });
});

// Strict database readiness endpoint (returns 503 when MongoDB is genuinely unreachable)
router.get('/db', async (_req, res) => {
  const ping = await pingDatabase({ force: true, timeoutMs: 4000 });
  const db = getDatabaseStatus();
  const healthy = Boolean(db.connected && ping.ok);

  return res.status(healthy ? 200 : 503).json({
    success: healthy,
    data: {
      ...db,
      connected: healthy,
      latencyMs: ping.latencyMs,
    },
  });
});

export default router;
