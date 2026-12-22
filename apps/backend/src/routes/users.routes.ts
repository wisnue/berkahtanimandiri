import { Router } from 'express';
import { UsersController } from '../controllers/users.controller';
import { requireAuth, requireRole } from '../middlewares/auth.middleware';

const router = Router();

router.use(requireAuth);
router.use(requireRole(['admin', 'ketua']));

router.get('/', UsersController.getAll);
router.patch('/:id/approve', UsersController.approve);
router.patch('/:id/deactivate', UsersController.deactivate);

export default router;
