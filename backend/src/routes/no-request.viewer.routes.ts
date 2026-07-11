import { Router } from 'express';
import * as viewerCtrl from '../controllers/no-request.viewer.controller.js';
import { requireAuth, requireViewer, requirePasswordChanged } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { z } from 'zod';

const router = Router();

// All viewer NO routes require authentication + (password changed) + viewer (or admin) role
router.use(requireAuth, requirePasswordChanged, requireViewer);

/** GET /api/no-requests/viewer — list all NOs (paginated, filterable, sortable) */
router.get('/', viewerCtrl.listAllNOs);

/** GET /api/no-requests/viewer/stats — dashboard statistics */
router.get('/stats', viewerCtrl.getStats);

/** GET /api/no-requests/viewer/statistics — process/efficiency metrics */
router.get('/statistics', viewerCtrl.getStatistics);

/** GET /api/no-requests/viewer/filters — entity codes & countries for dropdowns */
router.get('/filters', viewerCtrl.getFilterOptions);

/** GET /api/no-requests/viewer/export — export as CSV or JSON */
router.get('/export', viewerCtrl.exportNOs);

/** GET /api/no-requests/viewer/:id — get single NO */
router.get('/:id', viewerCtrl.viewerGetNO);

/** PUT /api/no-requests/viewer/:id/status — change NO status */
const updateStatusSchema = z.object({
  status: z.enum(['under_review', 'approved', 'rejected', 'resubmission_required']),
  date_of_approbation: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal('')),
  comment: z.string().max(5000).optional().or(z.literal('')),
});

router.put(
  '/:id/status',
  validateBody(updateStatusSchema),
  viewerCtrl.updateNOStatus,
);

export default router;