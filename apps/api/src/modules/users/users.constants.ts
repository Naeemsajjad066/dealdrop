/**
 * User module constants
 */

/**
 * Standard user projection - never returns passwordHash
 * Use this anywhere you need to return user data to ensure security
 */
export const userSelect = {
  id: true,
  email: true,
  name: true,
  role: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
} as const;
