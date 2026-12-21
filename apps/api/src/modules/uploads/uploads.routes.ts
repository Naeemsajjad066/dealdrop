import { Router } from 'express';
import { upload } from './uploads.controller.js';
import { requireAuth, requireRole } from '../../middleware/session.js';

const router = Router();

/**
 * POST /uploads/image
 * Upload an image file
 * Auth: DEAL_MANAGER or ADMIN
 */
/**
 * @swagger
 * /uploads/image:
 *   post:
 *     summary: Upload a deal image
 *     description: >
 *       Accepts a multipart form field named `image` (JPEG, PNG, GIF, or WebP,
 *       max 5 MB). Stores to Cloudinary when its env vars are configured
 *       (production), otherwise to local disk (development).
 *     tags: [Uploads]
 *     security:
 *       - cookieAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               image:
 *                 type: string
 *                 format: binary
 *                 description: Image file (image/jpeg, image/png, image/gif, or image/webp)
 *     responses:
 *       200:
 *         description: Uploaded — returns the image URL and file metadata
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 imageUrl:
 *                   type: string
 *                   format: uri
 *                   example: https://res.cloudinary.com/dealdrop/deals/abc.webp
 *                 size:
 *                   type: integer
 *                   example: 204800
 *                 mimetype:
 *                   type: string
 *                   example: image/webp
 *       400:
 *         description: No file uploaded or disallowed file type
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       403:
 *         $ref: '#/components/responses/Forbidden'
 */
router.post('/image', requireAuth, requireRole('DEAL_MANAGER', 'ADMIN'), upload);

export default router;
