import { describe, it, expect, vi, beforeEach } from 'vitest';
import { prisma } from '@dealdrop/db';
import { UsersService } from '../users.service.js';
import { userSelect } from '../users.constants.js';
import { requireAdmin, requireNotSelf } from '../../../policies/user.policy.js';
import type { Request, Response, NextFunction } from 'express';

vi.mock('@dealdrop/db', () => ({
  prisma: {
    user: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      count: vi.fn(),
      groupBy: vi.fn(),
    },
    session: {
      deleteMany: vi.fn(),
    },
    $transaction: vi.fn(),
  },
}));

describe('Users safety & authorization rules', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('userSelect never includes passwordHash', () => {
    expect('passwordHash' in userSelect).toBe(false);
  });

  it('requireAdmin blocks non-admin roles with 403', () => {
    const next = vi.fn();
    requireAdmin(
      { user: { id: 'u1', role: 'DEAL_MANAGER' } } as unknown as Request,
      {} as Response,
      next as unknown as NextFunction,
    );
    const err = next.mock.calls[0][0] as { statusCode?: number; code?: string };
    expect(err.statusCode).toBe(403);
    expect(err.code).toBe('FORBIDDEN');
  });

  it('requireNotSelf blocks an admin from modifying their own account', () => {
    const next = vi.fn();
    requireNotSelf(
      {
        user: { id: 'admin-1', role: 'ADMIN' },
        params: { id: 'admin-1' },
      } as unknown as Request,
      {} as Response,
      next as unknown as NextFunction,
    );
    const err = next.mock.calls[0][0] as { statusCode?: number; code?: string };
    expect(err.statusCode).toBe(403);
    expect(err.code).toBe('FORBIDDEN');
  });

  it('blocks demoting or deactivating the last active admin (with row locking)', async () => {
    const service = new UsersService();
    const tx = {
      user: {
        findUnique: vi.fn().mockResolvedValue({
          id: 'admin-1',
          role: 'ADMIN',
          isActive: true,
        }),
        update: vi.fn(),
      },
      session: { deleteMany: vi.fn() },
      $queryRaw: vi.fn().mockResolvedValue([{ id: 'admin-1' }]),
    };
    vi.mocked(prisma.$transaction).mockImplementation(async (cb) => cb(tx as never));

    await expect(
      service.updateUser('admin-1', { role: 'DEAL_MANAGER' }),
    ).rejects.toMatchObject({ statusCode: 400 });

    await expect(
      service.updateUser('admin-1', { isActive: false }),
    ).rejects.toMatchObject({ statusCode: 400 });

    expect(tx.$queryRaw).toHaveBeenCalledTimes(2);
    expect(tx.user.update).not.toHaveBeenCalled();
  });

  it('allows deactivating an admin when another active admin exists and deletes sessions', async () => {
    const service = new UsersService();
    const updatedUser = {
      id: 'admin-2',
      email: 'admin2@dealdrop.com',
      name: 'Admin Two',
      role: 'ADMIN',
      isActive: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    const tx = {
      user: {
        findUnique: vi.fn().mockResolvedValue({
          id: 'admin-2',
          role: 'ADMIN',
          isActive: true,
        }),
        update: vi.fn().mockResolvedValue(updatedUser),
      },
      session: { deleteMany: vi.fn().mockResolvedValue({ count: 2 }) },
      $queryRaw: vi.fn().mockResolvedValue([{ id: 'admin-1' }, { id: 'admin-2' }]),
    };
    vi.mocked(prisma.$transaction).mockImplementation(async (cb) => cb(tx as never));

    const result = await service.updateUser('admin-2', { isActive: false });
    expect(tx.session.deleteMany).toHaveBeenCalledWith({ where: { userId: 'admin-2' } });
    expect(result).toEqual(updatedUser);
  });

  it('normalizes email and rejects case-insensitive duplicate emails on createUser', async () => {
    const service = new UsersService();
    vi.mocked(prisma.user.findFirst).mockResolvedValue({ id: 'existing-1' } as never);

    await expect(
      service.createUser({
        email: '  Alice@Example.COM ',
        password: 'password123',
        name: 'Alice',
        role: 'DEAL_MANAGER',
      }),
    ).rejects.toMatchObject({ statusCode: 409, code: 'CONFLICT' });

    expect(prisma.user.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { email: { equals: 'alice@example.com', mode: 'insensitive' } },
      }),
    );
  });
});
