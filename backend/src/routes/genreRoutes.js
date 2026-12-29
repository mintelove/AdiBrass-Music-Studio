import { Router } from 'express';
import {
  createGenre,
  listGenres,
  getGenreById,
  updateGenre,
  updateGenreStatus,
} from '../controllers/genreController.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validateMiddleware.js';
import {
  createGenreSchema,
  updateGenreSchema,
  updateGenreStatusSchema,
} from '../middleware/domainSchemas.js';

const router = Router();

router.use(requireAuth);

router.get('/', listGenres);
router.post('/', validate(createGenreSchema), createGenre);
router.get('/:id', getGenreById);
router.put('/:id', validate(updateGenreSchema), updateGenre);
router.patch('/:id/status', validate(updateGenreStatusSchema), updateGenreStatus);

export default router;
