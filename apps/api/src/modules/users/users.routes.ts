import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import { requireAuth } from '../../middleware/session.js';
import { checkOrigin } from '../../middleware/origin.js';
import { requireAdmin, requireNotSelf } from '../../policies/user.policy.js';
import { createUserSchema, updateUserSchema, userIdSchema } from './users.schemas.js';
import { listUsers, getUser, createUser, updateUser } from './users.controller.js';

const router = Router();

// All users routes require authentication and Admin role
router.use(requireAuth, requireAdmin);

// GET /users - list all users
router.get('/', listUsers);

// GET /users/:id - get single user
router.get('/:id', validate(userIdSchema), getUser);

// POST /users - admin creates staff account
router.post('/', checkOrigin, validate(createUserSchema), createUser);

// PATCH /users/:id - update user role, name or active status
router.patch('/:id', checkOrigin, requireNotSelf, validate(updateUserSchema), updateUser);

export default router;
