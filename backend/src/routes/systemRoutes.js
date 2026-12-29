import { Router } from 'express';
import {
  getSystemHealth,
  getSecurityOverview,
  listActivityLogs,
  listBackups,
  triggerManualBackup,
  downloadBackup,
  deleteBackup,
  restoreBackup,
  resetDatabase,
} from '../controllers/systemController.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validateMiddleware.js';
import { restoreBackupSchema, resetDatabaseSchema } from '../middleware/workflowSchemas.js';

const router = Router();
router.use(requireAuth);

router.get('/health', getSystemHealth);
router.get('/security-overview', getSecurityOverview);
router.get('/activity-logs', listActivityLogs);

router.get('/backups', listBackups);
router.post('/backups', triggerManualBackup);
router.get('/backups/:backupId/download', downloadBackup);
router.delete('/backups/:backupId', deleteBackup);
router.post('/backups/:backupId/restore', validate(restoreBackupSchema), restoreBackup);

router.post('/reset-database', validate(resetDatabaseSchema), resetDatabase);

export default router;
