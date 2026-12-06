import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import { requireAuth } from '../../middleware/session.js';
import { loginRateLimit } from '../../middleware/rateLimit.js';
import { checkOrigin } from '../../middleware/origin.js';
import { registerSchema, loginSchema } from './auth.schemas.js';
import { register, login, logout, me } from './auth.controller.js';

const router = Router();

/**
 * @swagger
 * /auth/register:
 *   post:
 *     summary: Register a new customer account
 *     description: >
 *       Self-registration always creates a CUSTOMER role.
 *       Staff accounts are created by an Admin via POST /users.
 *     tags: [Auth]
 *     security: []
 *     parameters:
 *       - $ref: '#/components/parameters/OriginHeader'
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/RegisterBody'
 *     responses:
 *       201:
 *         description: Account created successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 user:
 *                   $ref: '#/components/schemas/User'
 *       400:
 *         $ref: '#/components/responses/ValidationError'
 *       403:
 *         description: Missing or wrong Origin header
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *             example:
 *               error:
 *                 code: FORBIDDEN
 *                 message: Origin header is required
 *       409:
 *         description: Email already registered
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *             example:
 *               error:
 *                 code: CONFLICT
 *                 message: Email already registered
 */
router.post('/register', checkOrigin, validate(registerSchema), register);

/**
 * @swagger
 * /auth/login:
 *   post:
 *     summary: Login and receive a session cookie
 *     description: >
 *       On success sets an HttpOnly `session` cookie (SameSite=Lax).
 *       Include `credentials: "include"` on all subsequent fetch calls.
 *       Rate-limited to 5 attempts per 15 minutes per IP.
 *     tags: [Auth]
 *     security: []
 *     parameters:
 *       - $ref: '#/components/parameters/OriginHeader'
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/LoginBody'
 *     responses:
 *       200:
 *         description: Logged in — session cookie is set
 *         headers:
 *           Set-Cookie:
 *             description: >
 *               session=<token>; HttpOnly; SameSite=Lax;
 *               Max-Age=<SESSION_TTL_HOURS * 3600000>
 *             schema:
 *               type: string
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 user:
 *                   $ref: '#/components/schemas/User'
 *       400:
 *         $ref: '#/components/responses/ValidationError'
 *       401:
 *         description: Wrong email or password
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *             example:
 *               error:
 *                 code: INVALID_CREDENTIALS
 *                 message: Invalid email or password
 *       403:
 *         description: Account deactivated or wrong Origin header
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *             example:
 *               error:
 *                 code: FORBIDDEN
 *                 message: Account has been deactivated
 *       429:
 *         description: Rate limit exceeded (5 attempts / 15 min)
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *             example:
 *               error:
 *                 code: RATE_LIMITED
 *                 message: Too many requests, please try again later
 */
router.post('/login', checkOrigin, loginRateLimit, validate(loginSchema), login);

/**
 * @swagger
 * /auth/logout:
 *   post:
 *     summary: Logout and invalidate the session
 *     description: >
 *       Deletes the Session row from the database and clears the cookie.
 *       The session cannot be replayed after this call.
 *     tags: [Auth]
 *     parameters:
 *       - $ref: '#/components/parameters/OriginHeader'
 *     responses:
 *       200:
 *         description: Logged out
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: Logged out successfully
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       403:
 *         $ref: '#/components/responses/Forbidden'
 */
router.post('/logout', checkOrigin, requireAuth, logout);

/**
 * @swagger
 * /auth/me:
 *   get:
 *     summary: Get the currently authenticated user
 *     tags: [Auth]
 *     responses:
 *       200:
 *         description: Current user object
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 user:
 *                   $ref: '#/components/schemas/User'
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 */
router.get('/me', requireAuth, me);

export default router;
