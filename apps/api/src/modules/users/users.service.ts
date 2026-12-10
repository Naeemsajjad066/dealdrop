import bcrypt from 'bcrypt';
import { prisma } from '@dealdrop/db';
import { AppError, ErrorCodes, BCRYPT_ROUNDS } from '@dealdrop/shared';
import type { Prisma, Role } from '@prisma/client';
import type { CreateUserInput, UpdateUserInput } from './users.schemas.js';
import { userSelect } from './users.constants.js';

export interface ListUsersOptions {
  tab?: 'staff' | 'customers' | 'all';
  q?: string;
  role?: Role;
  status?: 'active' | 'inactive';
  sortBy?: 'name' | 'createdAt';
  sortDir?: 'asc' | 'desc';
  page?: number;
  limit?: number;
}

export class UsersService {
  /**
   * List users (Admin only) with tab, search, role/status filters, sorting,
   * pagination, and counts. Never returns passwordHash.
   */
  async listUsers(options: ListUsersOptions = {}) {
    const {
      tab = 'all',
      q,
      role,
      status,
      sortBy = 'createdAt',
      sortDir = 'desc',
      page,
      limit,
    } = options;

    const baseWhere: Prisma.UserWhereInput = {};

    if (status === 'active') {
      baseWhere.isActive = true;
    } else if (status === 'inactive') {
      baseWhere.isActive = false;
    }

    if (q && q.trim()) {
      const qTrimmed = q.trim();
      baseWhere.OR = [
        { name: { contains: qTrimmed, mode: 'insensitive' } },
        { email: { contains: qTrimmed, mode: 'insensitive' } },
      ];
    }

    // Counts respect search and status filters across all tabs
    const groupedByRole = await prisma.user.groupBy({
      by: ['role'],
      where: baseWhere,
      _count: { _all: true },
    });

    const counts = { staff: 0, customers: 0, all: 0 };
    for (const row of groupedByRole) {
      if (row.role === 'CUSTOMER') {
        counts.customers += row._count._all;
      } else {
        counts.staff += row._count._all;
      }
      counts.all += row._count._all;
    }

    // Build effective role filter combining tab + explicit role filter
    const where: Prisma.UserWhereInput = { ...baseWhere };
    if (tab === 'staff') {
      if (role === 'ADMIN' || role === 'DEAL_MANAGER') {
        where.role = role;
      } else if (role === 'CUSTOMER') {
        // Conflicting role on Staff tab yields empty set
        where.role = { in: [] };
      } else {
        where.role = { in: ['ADMIN', 'DEAL_MANAGER'] };
      }
    } else if (tab === 'customers') {
      if (role && role !== 'CUSTOMER') {
        where.role = { in: [] };
      } else {
        where.role = 'CUSTOMER';
      }
    } else if (role) {
      where.role = role;
    }

    const orderBy: Prisma.UserOrderByWithRelationInput[] =
      sortBy === 'name'
        ? [{ name: sortDir }, { createdAt: 'desc' }]
        : [{ createdAt: sortDir }];

    const isPaginated = page !== undefined || limit !== undefined;
    const effectiveLimit = isPaginated ? (limit ?? 20) : undefined;
    const effectivePage = isPaginated ? (page ?? 1) : 1;
    const skip = isPaginated && effectiveLimit ? (effectivePage - 1) * effectiveLimit : undefined;

    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where,
        select: userSelect,
        orderBy,
        ...(skip !== undefined ? { skip } : {}),
        ...(effectiveLimit !== undefined ? { take: effectiveLimit } : {}),
      }),
      prisma.user.count({ where }),
    ]);

    const totalPages = effectiveLimit ? Math.max(1, Math.ceil(total / effectiveLimit)) : 1;

    return {
      users,
      pagination: {
        page: effectivePage,
        limit: effectiveLimit ?? total,
        total,
        totalPages,
      },
      counts,
    };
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
   * Emails are trimmed, lowercased, and checked case-insensitively.
   */
  async createUser(data: CreateUserInput) {
    const email = data.email.trim().toLowerCase();
    const { password, name, role } = data;

    // Case-insensitive duplicate check
    const existing = await prisma.user.findFirst({
      where: { email: { equals: email, mode: 'insensitive' } },
      select: { id: true },
    });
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
   * - Prevents demoting or deactivating the last active ADMIN (concurrency-safe via row locks)
   * - Deleting all sessions when deactivating so user loses access immediately
   */
  async updateUser(id: string, data: UpdateUserInput) {
    return prisma.$transaction(async (tx) => {
      const existing = await tx.user.findUnique({
        where: { id },
        select: { id: true, role: true, isActive: true },
      });
      if (!existing) {
        throw new AppError(ErrorCodes.NOT_FOUND, 'User not found', 404);
      }

      const wouldRemoveActiveAdmin =
        existing.role === 'ADMIN' &&
        existing.isActive &&
        ((data.role !== undefined && data.role !== 'ADMIN') || data.isActive === false);

      if (wouldRemoveActiveAdmin) {
        // Lock all active ADMIN rows to serialize concurrent demotions/deactivations
        const activeAdmins = await tx.$queryRaw<{ id: string }[]>`
          SELECT id::text AS id FROM users WHERE role = 'ADMIN' AND is_active = true FOR UPDATE
        `;
        if (activeAdmins.length <= 1) {
          throw new AppError(
            ErrorCodes.VALIDATION_ERROR,
            'Cannot demote or deactivate the last active admin',
            400,
          );
        }
      }

      if (data.isActive === false) {
        await tx.session.deleteMany({ where: { userId: id } });
      }

      return tx.user.update({
        where: { id },
        data,
        select: userSelect,
      });
    });
  }
}

export const usersService = new UsersService();
