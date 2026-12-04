import bcrypt from 'bcrypt';
import { prisma } from '@dealdrop/db';
import { AppError, ErrorCodes, BCRYPT_ROUNDS } from '@dealdrop/shared';
import type { CreateUserInput, UpdateUserInput } from './users.schemas.js';
import { userSelect } from './users.constants.js';

export class UsersService {
  /**
   * List all users (Admin only)
   */
  async listUsers() {
    return prisma.user.findMany({
      select: userSelect,
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Get a single user by ID (Admin only)
   * Returns 404 for non-existent user
   */
  async getUserById(id: string) {
    const user = await prisma.user.findUnique({
      where: { id },
      select: userSelect,
    });

    if (!user) {
      throw new AppError(ErrorCodes.NOT_FOUND, 'User not found', 404);
    }

    return user;
  }

  /**
   * Admin creates a staff account (ADMIN or DEAL_MANAGER)
   * Customers self-register via /auth/register
   */
  async createUser(data: CreateUserInput) {
    const { email, password, name, role } = data;

    // Check if email already exists
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new AppError(ErrorCodes.CONFLICT, 'Email already registered', 409);
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

    return prisma.user.create({
      data: {
        email,
        passwordHash,
        name,
        role,
        isActive: true,
      },
      select: userSelect,
    });
  }

  /**
   * Update user name, role or isActive status (Admin only)
   * Deactivating a user deletes all their sessions immediately
   */
  async updateUser(id: string, data: UpdateUserInput) {
    // Ensure user exists first
    const existing = await prisma.user.findUnique({ where: { id } });
    if (!existing) {
      throw new AppError(ErrorCodes.NOT_FOUND, 'User not found', 404);
    }

    // If deactivating, delete all active sessions in the same transaction
    if (data.isActive === false) {
      return prisma.$transaction(async (tx) => {
        // Delete all sessions so user loses access immediately
        await tx.session.deleteMany({ where: { userId: id } });

        return tx.user.update({
          where: { id },
          data,
          select: userSelect,
        });
      });
    }

    return prisma.user.update({
      where: { id },
      data,
      select: userSelect,
    });
  }
}

export const usersService = new UsersService();
