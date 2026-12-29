import { Router } from 'express';
import {
  createArtist,
  quickRegisterArtist,
  listArtists,
  searchArtists,
  getArtistById,
  updateArtist,
  deleteArtist,
  getArtistProjects,
  getArtistPayments,
} from '../controllers/artistController.js';
import {
  correctArtistFinancials,
  markArtistFullyPaid,
  updateArtistComplete,
} from '../controllers/artistCompleteController.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validateMiddleware.js';
import {
  createArtistSchema,
  updateArtistSchema,
  quickRegisterSchema,
} from '../middleware/domainSchemas.js';

const router = Router();

router.use(requireAuth);

router.get('/search', searchArtists);
router.get('/', listArtists);
router.post('/quick-register', validate(quickRegisterSchema), quickRegisterArtist);
router.post('/', validate(createArtistSchema), createArtist);
router.get('/:id/projects', getArtistProjects);
router.get('/:id/payments', getArtistPayments);
router.get('/:id', getArtistById);
router.post('/:id/mark-fully-paid', markArtistFullyPaid);
router.put('/:id/financials', correctArtistFinancials);
router.put('/:id/complete', updateArtistComplete);
router.put('/:id', validate(updateArtistSchema), updateArtist);
router.delete('/:id', deleteArtist);

export default router;
