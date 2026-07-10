import jwt, { type SignOptions } from 'jsonwebtoken';
import { env } from '../config/env.js';
import type { Request, Response, NextFunction } from 'express';
import type { UserRole } from '../types/user.js';

export interface JwtPayload {
  userId: number;
  email: string;
  role: UserRole;
  type: 'access' | 'refresh';
  exp?: number;
  iat?: number;
}

/**
 * Verify a JWT and return the payload, or throw.
 */
export function verifyToken(token: string, secret: string): JwtPayload {
  return jwt.verify(token, secret) as JwtPayload;
}

/**
 * Generate an access token (short-lived).
 */
export function generateAccessToken(userId: number, email: string, role: UserRole): string {
  return jwt.sign(
    { userId, email, role, type: 'access' },
    env.JWT_SECRET,
    { expiresIn: env.JWT_EXPIRES_IN } as SignOptions,
  );
}

/**
 * Generate a refresh token (long-lived).
 * The raw token is sent to the client. We store a SHA-256 hash in the DB.
 */
export function generateRefreshToken(userId: number, email: string, role: UserRole): string {
  return jwt.sign(
    { userId, email, role, type: 'refresh' },
    env.JWT_REFRESH_SECRET,
    { expiresIn: env.JWT_REFRESH_EXPIRES_IN } as SignOptions,
  );
}

/**
 * Decode token without verification (for extracting payload before DB check).
 */
export function decodeToken(token: string): JwtPayload | null {
  try {
    return jwt.decode(token) as JwtPayload;
  } catch {
    return null;
  }
}

// ─── Extend Express Request ──────────────────────────────────────────────────

declare global {
  namespace Express {
    interface Request {
      user?: JwtPayload;
    }
  }
}

/**
 * Middleware: require a valid access token in httpOnly cookie.
 */
export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const token = req.cookies?.accessToken;

  if (!token) {
    res.status(401).json({ error: 'Non authentifié' });
    return;
  }

  try {
    const payload = verifyToken(token, env.JWT_SECRET);

    if (payload.type !== 'access') {
      res.status(401).json({ error: 'Token invalide' });
      return;
    }

    req.user = payload;
    next();
  } catch {
    res.status(401).json({ error: 'Token expiré ou invalide' });
  }
}

/**
 * Middleware: require the authenticated user to have admin role.
 */
export function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({ error: 'Non authentifié' });
    return;
  }

  if (req.user.role !== 'admin') {
    res.status(403).json({ error: "Accès refusé — réservé à l'administrateur" });
    return;
  }

  next();
}

/**
 * Middleware: require the authenticated user to have submitter role.
 */
export function requireSubmitter(req: Request, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({ error: 'Non authentifié' });
    return;
  }

  if (req.user.role !== 'submitter') {
    res.status(403).json({ error: 'Accès refusé — réservé aux soumetteurs' });
    return;
  }

  next();
}

/**
 * Middleware: require the authenticated user to have viewer role.
 */
export function requireViewer(req: Request, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({ error: 'Non authentifié' });
    return;
  }

  if (req.user.role !== 'viewer' && req.user.role !== 'admin') {
    res.status(403).json({ error: 'Accès refusé — réservé aux lecteurs' });
    return;
  }

  next();
}