import { Router } from 'express';
import * as noCtrl from '../controllers/no-request.controller.js';
import { requireAuth, requireSubmitter, requirePasswordChanged } from '../middleware/auth.js';
import { uploadMiddleware } from '../middleware/upload.js';
import { validateFormData } from '../middleware/validate.js';

const router = Router();

// All NO request routes require authentication + (password changed) + submitter role
router.use(requireAuth, requirePasswordChanged, requireSubmitter);

/** GET /api/no-requests — list submitter's own NOs (paginated, filterable) */
router.get('/', noCtrl.listNORequests);

/** GET /api/no-requests/status-counts — counts by status for submitter */
router.get('/status-counts', noCtrl.getStatusCounts);

/** GET /api/no-requests/:id — get single NO */
router.get('/:id', noCtrl.getNORequest);

/** POST /api/no-requests — create NO (multipart/form-data with file upload) */
router.post(
  '/',
  uploadMiddleware.array('documents', 10),
  validateFormData(noCtrl.createNOSchema),
  noCtrl.createNORequest,
);

/** PUT /api/no-requests/:id — update NO (multipart/form-data with file upload) */
router.put(
  '/:id',
  uploadMiddleware.array('documents', 10),
  validateFormData(noCtrl.updateNOSchema),
  noCtrl.updateNORequest,
);

/** DELETE /api/no-requests/:id — delete NO */
router.delete('/:id', noCtrl.deleteNORequest);

export default router;