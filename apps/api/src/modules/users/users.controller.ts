import { Request, Response, NextFunction } from 'express';
import { usersService } from './users.service.js';

type UserIdParams = { id: string };

/**
 * GET /users
 * List all users (Admin only)
 */
export async function listUsers(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await usersService.listUsers({
      tab: req.query.tab as 'staff' | 'customers' | 'all' | undefined,
      q: typeof req.query.q === 'string' ? req.query.q : undefined,
      role: req.query.role as 'ADMIN' | 'DEAL_MANAGER' | 'CUSTOMER' | undefined,
      status: req.query.status as 'active' | 'inactive' | undefined,
      sortBy: req.query.sortBy as 'name' | 'createdAt' | undefined,
      sortDir: req.query.sortDir as 'asc' | 'desc' | undefined,
      page: req.query.page ? Number(req.query.page) : undefined,
      limit: req.query.limit ? Number(req.query.limit) : undefined,
    });
    res.json(result);
  } catch (error) {
    next(error);
  }
}

/**
 * GET /users/:id
 * Get a single user by ID (Admin only)
 */
export async function getUser(req: Request<UserIdParams>, res: Response, next: NextFunction) {
  try {
    const user = await usersService.getUserById(req.params.id);
    res.json({ user });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /users
 * Admin creates a staff account (ADMIN or DEAL_MANAGER)
 */
export async function createUser(req: Request, res: Response, next: NextFunction) {
  try {
    const user = await usersService.createUser(req.body);
    res.status(201).json({ user });
  } catch (error) {
    next(error);
  }
}

/**
 * PATCH /users/:id
 * Update user name, role or active status (Admin only)
 */
export async function updateUser(req: Request<UserIdParams>, res: Response, next: NextFunction) {
  try {
    const user = await usersService.updateUser(req.params.id, req.body);
    res.json({ user });
  } catch (error) {
    next(error);
  }
}
