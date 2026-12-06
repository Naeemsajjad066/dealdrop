/**
 * Client-side Zod schemas for user management forms.
 * modules.md 11.3 step 1 · requirements.md 10
 */
import { z } from 'zod';

/** Create a staff account — role limited to ADMIN or DEAL_MANAGER. */
export const createStaffSchema = z.object({
  name:     z.string().min(1, 'Name is required.').max(100, 'Max 100 characters.'),
  email:    z.string().email('Must be a valid email.'),
  password: z.string().min(8, 'Password must be at least 8 characters.').max(72, 'Max 72 characters.'),
  role:     z.enum(['ADMIN', 'DEAL_MANAGER'], { required_error: 'Select a role.' }),
});

export type CreateStaffValues = z.infer<typeof createStaffSchema>;

/** Patch a user — all optional, at least one provided. */
export const updateUserSchema = z.object({
  name:     z.string().min(1).max(100).optional(),
  role:     z.enum(['ADMIN', 'DEAL_MANAGER', 'CUSTOMER']).optional(),
  isActive: z.boolean().optional(),
});

export type UpdateUserValues = z.infer<typeof updateUserSchema>;
