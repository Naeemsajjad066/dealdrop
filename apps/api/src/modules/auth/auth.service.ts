import bcrypt from 'bcrypt';
import { randomBytes, createHash } from 'crypto';
import { prisma } from '@dealdrop/db';
import { AppError, ErrorCodes } from '@dealdrop/shared';
import { getEnv } from '../../env.js';
import type { RegisterInput, LoginInput } from './auth.schemas.js';

const BCRYPT_ROUNDS = 12;
const SESSION_TOKEN_BYTES = 32;

export class AuthService {
  /**
   * Register a new customer account
   * Admins create staff accounts via user management
   */
  async register(data: RegisterInput) {
    const { email, password, name } = data;

    // Check if user already exists
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new AppError(ErrorCodes.CONFLICT, 'Email already registered', 409);
    }

    // Hash password
    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

    // Create user (always CUSTOMER role for self-registration)
    const user = await prisma.user.create({
      data: {
        email,
        passwordHash,
        name,
        role: 'CUSTOMER',
        isActive: true,
      },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        isActive: true,
        createdAt: true,
      },
    });

    return user;
  }

  /**
   * Login with email and password
   * Returns session token and user data
   */
  async login(data: LoginInput) {
    const { email, password } = data;

    // Find user
    const user = await prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        isActive: true,
        passwordHash: true,
        createdAt: true,
      },
    });

    if (!user) {
      throw new AppError(ErrorCodes.INVALID_CREDENTIALS, 'Invalid email or password', 401);
    }

    // Check if user is active
    if (!user.isActive) {
      throw new AppError(ErrorCodes.FORBIDDEN, 'Account has been deactivated', 403);
    }

    // Verify password
    const isValid = await bcrypt.compare(password, user.passwordHash);
    if (!isValid) {
      throw new AppError(ErrorCodes.INVALID_CREDENTIALS, 'Invalid email or password', 401);
    }

    // Create session
    const token = this.generateToken();
    const tokenHash = this.hashToken(token);
    const env = getEnv();
    const expiresAt = new Date(Date.now() + env.SESSION_TTL_HOURS * 60 * 60 * 1000);

    await prisma.session.create({
      data: {
        userId: user.id,
        tokenHash,
        expiresAt,
      },
    });

    // Remove passwordHash from response
    const { passwordHash: _, ...userData } = user;

    return {
      token,
      user: userData,
    };
  }

  /**
   * Logout by deleting session
   */
  async logout(tokenHash: string) {
    await prisma.session.delete({
      where: { tokenHash },
    });
  }

  /**
   * Get user by session token
   */
  async getUserByToken(token: string) {
    const tokenHash = this.hashToken(token);

    const session = await prisma.session.findUnique({
      where: { tokenHash },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            name: true,
            role: true,
            isActive: true,
            createdAt: true,
          },
        },
      },
    });

    if (!session) {
      return null;
    }

    // Check if session expired
    if (session.expiresAt < new Date()) {
      await prisma.session.delete({ where: { tokenHash } });
      return null;
    }

    // Check if user is active
    if (!session.user.isActive) {
      await prisma.session.delete({ where: { tokenHash } });
      return null;
    }

    return session.user;
  }

  /**
   * Generate random session token
   */
  private generateToken(): string {
    return randomBytes(SESSION_TOKEN_BYTES).toString('hex');
  }

  /**
   * Hash token for storage (SHA-256)
   */
  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }
}

export const authService = new AuthService();
