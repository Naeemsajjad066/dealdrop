import { Request, Response, NextFunction } from 'express';
import { authService } from './auth.service.js';
import { getEnv } from '../../env.js';

/**
 * Register a new customer account
 * POST /auth/register
 */
export async function register(req: Request, res: Response, next: NextFunction) {
  try {
    const user = await authService.register(req.body);
    res.status(201).json({ user });
  } catch (error) {
    next(error);
  }
}

/**
 * Login with email and password
 * POST /auth/login
 */
export async function login(req: Request, res: Response, next: NextFunction) {
  try {
    const { token, user } = await authService.login(req.body);
    
    const env = getEnv();
    const maxAge = env.SESSION_TTL_HOURS * 60 * 60 * 1000;

    // Set HttpOnly, Secure, SameSite cookie
    res.cookie('session', token, {
      httpOnly: true,
      secure: env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge,
    });

    res.json({ user });
  } catch (error) {
    next(error);
  }
}

/**
 * Logout (delete session)
 * POST /auth/logout
 */
export async function logout(req: Request, res: Response, next: NextFunction) {
  try {
    const tokenHash = req.tokenHash;
    if (tokenHash) {
      await authService.logout(tokenHash);
    }

    res.clearCookie('session');
    res.json({ message: 'Logged out successfully' });
  } catch (error) {
    next(error);
  }
}

/**
 * Get current user
 * GET /auth/me
 */
export async function me(req: Request, res: Response, next: NextFunction) {
  try {
    const user = req.user;
    if (!user) {
      return res.status(401).json({ 
        error: { 
          code: 'UNAUTHORIZED', 
          message: 'Not authenticated' 
        } 
      });
    }

    res.json({ user });
  } catch (error) {
    next(error);
  }
}

// Extend Express Request type to include user and tokenHash
declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        email: string;
        name: string;
        role: string;
        isActive: boolean;
        createdAt: Date;
      };
      tokenHash?: string;
    }
  }
}
