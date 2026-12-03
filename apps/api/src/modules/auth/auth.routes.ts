import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import { requireAuth } from '../../middleware/session.js';
import { loginRateLimit } from '../../middleware/rateLimit.js';
import { checkOrigin } from '../../middleware/origin.js';
import { registerSchema, loginSchema } from './auth.schemas.js';
import { register, login, logout, me } from './auth.controller.js';

const router = Router();

// Public routes
router.post('/register', checkOrigin, validate(registerSchema), register);
router.post('/login', checkOrigin, loginRateLimit, validate(loginSchema), login);

// Protected routes (require authentication)
router.post('/logout', checkOrigin, requireAuth, logout);
router.get('/me', requireAuth, me);

export default router;
