import { Router } from 'express';
import { KeuanganController } from '../controllers/keuangan.controller';
import { requireAuth, requireRole } from '../middlewares/auth.middleware';

const router = Router();

// All keuangan routes require authentication
router.use(requireAuth);

// Financial module read access (pengurus/admin only; anggota read-only personal data)
const canReadKeuangan = requireRole(['admin', 'ketua', 'bendahara', 'sekretaris']);

// Get all transactions with filters
router.get('/', canReadKeuangan, KeuanganController.getAll);

// Get statistics
router.get('/statistics', canReadKeuangan, KeuanganController.getStatistics);

// Get monthly report
router.get('/monthly-report', canReadKeuangan, KeuanganController.getMonthlyReport);

// Get categories
router.get('/categories', canReadKeuangan, KeuanganController.getCategories);

// Get transaction by ID
router.get('/:id', canReadKeuangan, KeuanganController.getById);

// Create new transaction (Ketua, Bendahara, Sekretaris)
router.post('/', requireRole(['admin', 'ketua', 'bendahara']), KeuanganController.create);

// Update transaction (Ketua, Bendahara)
router.put('/:id', requireRole(['admin', 'ketua', 'bendahara']), KeuanganController.update);

// Verify transaction (Ketua, Bendahara)
router.patch('/:id/verify', requireRole(['admin', 'ketua', 'bendahara']), KeuanganController.verify);

// Delete transaction (Ketua only)
router.delete('/:id', requireRole(['admin', 'ketua']), KeuanganController.delete);

export default router;
