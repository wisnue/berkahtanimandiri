import { Router } from 'express';
import kegiatanController from '../controllers/kegiatan.controller';
import { requireAuth, requireRole } from '../middlewares/auth.middleware';

const router = Router();

// All routes require authentication
router.use(requireAuth);

// GET routes (accessible by all authenticated users)
router.get('/', kegiatanController.getAll);
router.get('/statistics', kegiatanController.getStatistics);
router.get('/calendar', kegiatanController.getCalendar);
router.get('/:id', kegiatanController.getById);

// POST routes (Ketua, Sekretaris)
router.post('/', requireRole(['admin', 'ketua', 'sekretaris']), kegiatanController.create);

// PUT routes (Ketua, Sekretaris)
router.put('/:id', requireRole(['admin', 'ketua', 'sekretaris']), kegiatanController.update);

// DELETE routes (Ketua only)
router.delete('/:id', requireRole(['admin', 'ketua']), kegiatanController.delete);

export default router;
