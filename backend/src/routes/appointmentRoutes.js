import { Router } from 'express';
import {
  createAppointment,
  listAppointments,
  getTodayAppointments,
  getUpcomingAppointments,
  getCompletedAppointments,
  getUnscheduledProjects,
  getAppointmentById,
  updateAppointment,
  rescheduleAppointment,
  updateAppointmentStatus,
  updateContactStatus,
  cancelAppointment,
  getDailyQueue,
  addFollowUpNote,
  acknowledgeAppointmentArrival,
} from '../controllers/appointmentController.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validateMiddleware.js';
import {
  createAppointmentSchema,
  updateAppointmentSchema,
  rescheduleAppointmentSchema,
  updateAppointmentStatusSchema,
  updateContactStatusSchema,
  followUpNoteSchema,
} from '../middleware/workflowSchemas.js';

const router = Router();

router.use(requireAuth);

router.get('/daily-queue', getDailyQueue);
router.get('/today', getTodayAppointments);
router.get('/upcoming', getUpcomingAppointments);
router.get('/completed', getCompletedAppointments);
router.get('/unscheduled-projects', getUnscheduledProjects);
router.get('/', listAppointments);
router.post('/', validate(createAppointmentSchema), createAppointment);
router.get('/:id', getAppointmentById);
router.put('/:id', validate(updateAppointmentSchema), updateAppointment);
router.patch('/:id/reschedule', validate(rescheduleAppointmentSchema), rescheduleAppointment);
router.patch('/:id/status', validate(updateAppointmentStatusSchema), updateAppointmentStatus);
router.patch('/:id/contact-status', validate(updateContactStatusSchema), updateContactStatus);
router.patch('/:id/acknowledge', acknowledgeAppointmentArrival);
router.post('/:id/follow-up', validate(followUpNoteSchema), addFollowUpNote);
router.delete('/:id', cancelAppointment);

export default router;
