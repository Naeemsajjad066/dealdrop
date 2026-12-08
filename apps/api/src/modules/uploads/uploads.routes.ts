import { Router } from 'express';
import { upload } from './uploads.controller.js';
import { requireAuth, requireRole } from '../../middleware/session.js';

const router = Router();

/**
 * POST /uploads/image
 * Upload an image file
 * Auth: DEAL_MANAGER or ADMIN
 */
router.post('/image', requireAuth, requireRole('DEAL_MANAGER', 'ADMIN'), upload);

export default router;
