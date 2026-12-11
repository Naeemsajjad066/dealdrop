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

    // SameSite=None + Secure is required when the API and frontend are on
    // different domains (e.g. onrender.com vs vercel.app). The browser will
    // not send SameSite=Lax cookies on cross-origin requests.
    const crossOrigin = env.NODE_ENV === 'production';

    res.cookie('session', token, {
      httpOnly: true,
      secure: crossOrigin,           // must be true when sameSite=none
      sameSite: crossOrigin ? 'none' : 'lax',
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

    const env = getEnv();
    const crossOrigin = env.NODE_ENV === 'production';
    res.clearCookie('session', {
      httpOnly: true,
      secure: crossOrigin,
      sameSite: crossOrigin ? 'none' : 'lax',
    });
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
    res.json({ user: req.user });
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
