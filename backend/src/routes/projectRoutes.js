import { Router } from 'express';
import {
  createProject,
  listProjects,
  listSingles,
  listAlbums,
  getProjectById,
  updateProject,
  updateProjectStatus,
  addAlbumTrack,
  updateAlbumTrack,
  deleteAlbumTrack,
  reorderAlbumTracks,
} from '../controllers/projectController.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validateMiddleware.js';
import {
  createProjectSchema,
  updateProjectSchema,
  updateProjectStatusSchema,
  addTrackSchema,
  updateTrackSchema,
  reorderTracksSchema,
} from '../middleware/domainSchemas.js';

const router = Router();

router.use(requireAuth);

router.get('/singles', listSingles);
router.get('/albums', listAlbums);
router.get('/', listProjects);
router.post('/', validate(createProjectSchema), createProject);
router.get('/:id', getProjectById);
router.put('/:id', validate(updateProjectSchema), updateProject);
router.patch('/:id/status', validate(updateProjectStatusSchema), updateProjectStatus);

router.post('/:id/tracks', validate(addTrackSchema), addAlbumTrack);
router.patch('/:id/tracks/reorder', validate(reorderTracksSchema), reorderAlbumTracks);
router.put('/:id/tracks/:trackId', validate(updateTrackSchema), updateAlbumTrack);
router.delete('/:id/tracks/:trackId', deleteAlbumTrack);

export default router;
