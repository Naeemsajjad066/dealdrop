import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import { requireAuth } from '../../middleware/session.js';
import { checkOrigin } from '../../middleware/origin.js';
import { requireAdmin, requireNotSelf } from '../../policies/user.policy.js';
import { createUserSchema, listUsersSchema, updateUserSchema, userIdSchema } from './users.schemas.js';
import { listUsers, getUser, createUser, updateUser } from './users.controller.js';

const router = Router();

// All users routes require authentication and Admin role
router.use(requireAuth, requireAdmin);

/**
 * @swagger
 * /users:
 *   get:
 *     summary: List all users
 *     description: Returns every user in the system ordered by createdAt desc. Admin only.
 *     tags: [Users]
 *     responses:
 *       200:
 *         description: Array of all users
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 users:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/User'
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       403:
 *         $ref: '#/components/responses/Forbidden'
 */
router.get('/', validate(listUsersSchema), listUsers);

/**
 * @swagger
 * /users/{id}:
 *   get:
 *     summary: Get a single user by ID
 *     tags: [Users]
 *     parameters:
 *       - $ref: '#/components/parameters/UserId'
 *     responses:
 *       200:
 *         description: User object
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
 *         $ref: '#/components/responses/Unauthorized'
 *       403:
 *         $ref: '#/components/responses/Forbidden'
 *       404:
 *         $ref: '#/components/responses/NotFound'
 */
router.get('/:id', validate(userIdSchema), getUser);

/**
 * @swagger
 * /users:
 *   post:
 *     summary: Create a staff account (Admin only)
 *     description: >
 *       Admin creates an ADMIN or DEAL_MANAGER account.
 *       Customers self-register via POST /auth/register.
 *     tags: [Users]
 *     parameters:
 *       - $ref: '#/components/parameters/OriginHeader'
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/CreateUserBody'
 *     responses:
 *       201:
 *         description: Staff account created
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
 *         $ref: '#/components/responses/Unauthorized'
 *       403:
 *         $ref: '#/components/responses/Forbidden'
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
router.post('/', checkOrigin, validate(createUserSchema), createUser);

/**
 * @swagger
 * /users/{id}:
 *   patch:
 *     summary: Update a user's name, role, or active status (Admin only)
 *     description: >
 *       Admin cannot modify their own account (returns 403).
 *       Setting isActive to false deletes all sessions for that user immediately —
 *       the user is cut off on their next request.
 *     tags: [Users]
 *     parameters:
 *       - $ref: '#/components/parameters/UserId'
 *       - $ref: '#/components/parameters/OriginHeader'
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/UpdateUserBody'
 *     responses:
 *       200:
 *         description: Updated user object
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
 *         $ref: '#/components/responses/Unauthorized'
 *       403:
 *         description: Not ADMIN, wrong Origin, or attempting to edit own account
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *             example:
 *               error:
 *                 code: FORBIDDEN
 *                 message: Cannot modify your own account
 *       404:
 *         $ref: '#/components/responses/NotFound'
 */
router.patch('/:id', checkOrigin, requireNotSelf, validate(updateUserSchema), updateUser);

export default router;
