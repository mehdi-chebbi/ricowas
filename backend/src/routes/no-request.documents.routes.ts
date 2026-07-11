import { Router } from 'express';
import * as noCtrl from '../controllers/no-request.controller.js';
import { requireAuth, requireSubmitter, requirePasswordChanged } from '../middleware/auth.js';

/**
 * Document routes — mounted at /api/no-requests.
 *
 * These are split out of no-request.routes.ts because the download endpoint
 * must be accessible to ALL authenticated roles (submitter owns / viewer reads
 * all / admin reads all), whereas the rest of the submitter router applies
 * requireSubmitter globally. The delete endpoint stays submitter-only.
 *
 * MUST be mounted BEFORE the submitter router (which has `GET /:id`) so that
 * `/documents` isn't captured as `:id`.
 */
const router = Router();

// Download — any authenticated role. Ownership/scoping enforced in controller.
router.get(
  '/:id/documents/:filename',
  requireAuth,
  noCtrl.downloadDocument,
);

// Delete single document — submitter only, own NO, editable state.
router.delete(
  '/:id/documents/:filename',
  requireAuth,
  requirePasswordChanged,
  requireSubmitter,
  noCtrl.deleteDocument,
);

export default router;
