import { Router } from 'express';
import * as aiCtrl from '../controllers/ai.controller.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth);

// POST /api/ai/:noId/ask — Ask a question about a NO request
router.post('/:noId/ask', aiCtrl.askQuestion);

// GET /api/ai/:noId/status — Get embedding status for a NO request
router.get('/:noId/status', aiCtrl.getStatus);

export default router;