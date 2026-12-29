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
} from '../controllers/systemController.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validateMiddleware.js';
import { restoreBackupSchema } from '../middleware/workflowSchemas.js';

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

export default router;
