import { z } from 'zod';

// Schema for GET /users query parameters
export const listUsersSchema = z.object({
  query: z.object({
    tab: z.enum(['staff', 'customers', 'all']).optional(),
    q: z.string().max(200).trim().optional(),
    role: z.enum(['ADMIN', 'DEAL_MANAGER', 'CUSTOMER']).optional(),
    status: z.enum(['active', 'inactive']).optional(),
    sortBy: z.enum(['name', 'createdAt']).optional(),
    sortDir: z.enum(['asc', 'desc']).optional(),
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
  }).optional(),
});

// Schema for Admin creating a staff account
export const createUserSchema = z.object({
  body: z.object({
    email: z.string().email().toLowerCase().trim(),
    password: z.string().min(8).max(72),
    name: z.string().min(1).max(100).trim(),
    role: z.enum(['ADMIN', 'DEAL_MANAGER']), // Admin can only create staff, not customers
  }),
});

// Schema for updating a user (all fields optional)
export const updateUserSchema = z.object({
  params: z.object({
    id: z.guid(),
  }),
  body: z.object({
    name: z.string().min(1).max(100).trim().optional(),
    role: z.enum(['ADMIN', 'DEAL_MANAGER', 'CUSTOMER']).optional(),
    isActive: z.boolean().optional(),
  }).refine(data => Object.keys(data).length > 0, {
    message: 'At least one field must be provided',
  }),
});

// Schema for getting a user by ID
export const userIdSchema = z.object({
  params: z.object({
    id: z.guid(),
  }),
});

// Infer types
export type CreateUserInput = z.infer<typeof createUserSchema>['body'];
export type UpdateUserInput = z.infer<typeof updateUserSchema>['body'];
