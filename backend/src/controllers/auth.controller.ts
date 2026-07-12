import { z } from 'zod';
import type { Request, Response, NextFunction } from 'express';
import { UserModel } from '../models/user.model.js';
import { comparePassword, hashPassword } from '../utils/password.js';
import { generateAccessToken, generateRefreshToken, verifyToken } from '../middleware/auth.js';
import { hashToken, parseDurationToMs } from '../utils/tokens.js';
import { env, isProd } from '../config/env.js';
import type { UserRole } from '../types/user.js';

// ─── Validation Schemas ──────────────────────────────────────────────────────

export const loginSchema = z.object({
  email: z
    .string()
    .min(1, "L'email est requis")
    .max(255)
    .email('Email invalide')
    .transform((s) => s.trim().toLowerCase()),
  password: z.string().min(1, 'Le mot de passe est requis'),
});

export const changePasswordSchema = z.object({
  current_password: z.string().min(1, 'Le mot de passe actuel est requis'),
  new_password: z
    .string()
    .min(8, 'Le mot de passe doit contenir au moins 8 caractères')
    .regex(/[A-Z]/, 'Le mot de passe doit contenir au moins une majuscule')
    .regex(/[a-z]/, 'Le mot de passe doit contenir au moins une minuscule')
    .regex(/[0-9]/, 'Le mot de passe doit contenir au moins un chiffre')
    .regex(/[^A-Za-z0-9]/, 'Le mot de passe doit contenir au moins un caractère spécial'),
});

// ─── Account Lockout Config ─────────────────────────────────────────────────

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_DURATION_MS = 30 * 60 * 1000; // 30 minutes

// ─── Helpers ─────────────────────────────────────────────────────────────────

/**
 * In-flight refresh cache: prevents concurrent refresh requests (e.g. multiple
 * browser tabs, or parallel 401 retries) from each rotating the token
 * independently — which would revoke the token the first request just issued
 * and log the user out.
 *
 * Keyed by the OLD refresh token hash. Within the grace window, any concurrent
 * request presenting the same old token receives the SAME new token pair.
 * The old token is revoked after the first rotation, so legitimate traffic
 * won't hit this cache after the window expires.
 */
const refreshGraceWindowMs = 10_000;
const inflightRefreshes = new Map<string, { accessToken: string; refreshToken: string }>();

function setAuthCookies(res: Response, accessToken: string, refreshToken: string): void {
  const secure = isProd;
  const sameSite = isProd ? 'strict' : 'lax';

  res.cookie('accessToken', accessToken, {
    httpOnly: true,
    secure,
    sameSite,
    maxAge: parseDurationToMs(env.JWT_EXPIRES_IN),
    path: '/',
  });

  // Scope to /api/auth (not just /api/auth/refresh) so /logout can read it too.
  // Without this, logout never sees the refresh cookie and cannot revoke it server-side.
  res.cookie('refreshToken', refreshToken, {
    httpOnly: true,
    secure,
    sameSite,
    maxAge: parseDurationToMs(env.JWT_REFRESH_EXPIRES_IN),
    path: '/api/auth',
  });
}

function clearAuthCookies(res: Response): void {
  res.clearCookie('accessToken', { path: '/' });
  res.clearCookie('refreshToken', { path: '/api/auth' });
}

function userResponse(user: { id: number; name: string; email: string; role: UserRole; entity_code: string | null; country: string | null; must_change_password: boolean; failed_login_attempts?: number; locked_until?: string | null }) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    entity_code: user.entity_code,
    country: user.country,
    must_change_password: user.must_change_password,
    failed_login_attempts: user.failed_login_attempts ?? 0,
    locked_until: user.locked_until ?? null,
  };
}

// ─── Controllers ─────────────────────────────────────────────────────────────

export async function login(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { email, password } = req.body;

    const user = await UserModel.findByEmail(email);

    // Always return the same error to avoid leaking whether the account exists
    const invalidCreds = () => {
      res.status(401).json({ error: 'Identifiants incorrects' });
    };

    if (!user || !user.is_active) {
      invalidCreds();
      return;
    }

    // Check account lockout
    if (user.locked_until && new Date(user.locked_until) > new Date()) {
      const remainingMs = new Date(user.locked_until).getTime() - Date.now();
      const remainingMin = Math.ceil(remainingMs / 60_000);
      res.status(429).json({
        error: `Compte temporairement verrouillé. Réessayez dans ${remainingMin} minute${remainingMin > 1 ? 's' : ''}.`,
        code: 'ACCOUNT_LOCKED',
        retry_after_seconds: Math.ceil(remainingMs / 1000),
      });
      return;
    }

    // Lockout expired — reset counter so the user gets fresh attempts
    let attempts = user.failed_login_attempts;
    if (attempts >= MAX_FAILED_ATTEMPTS) {
      await UserModel.resetFailedLogin(user.id);
      attempts = 0;
    }
    const valid = await comparePassword(password, user.password_hash);
    if (!valid) {
      const newCount = attempts + 1;
      const shouldLock = newCount >= MAX_FAILED_ATTEMPTS;
      const lockUntil = shouldLock ? new Date(Date.now() + LOCKOUT_DURATION_MS) : null;

      await UserModel.incrementFailedLogin(user.id, lockUntil);

      if (shouldLock) {
        res.status(429).json({
          error: `Trop de tentatives échouées. Compte verrouillé pendant 30 minutes.`,
          code: 'ACCOUNT_LOCKED',
          retry_after_seconds: Math.ceil(LOCKOUT_DURATION_MS / 1000),
        });
      } else {
        res.status(401).json({ error: 'Identifiants incorrects' });
      }
      return;
    }

    // Successful login — reset failed attempts
    await UserModel.resetFailedLogin(user.id);
    await UserModel.updateLastLogin(user.id);

    const accessToken = generateAccessToken(user.id, user.email, user.role);
    const refreshToken = generateRefreshToken(user.id, user.email, user.role);

    const refreshDecoded = verifyToken(refreshToken, env.JWT_REFRESH_SECRET);
    const expiresAt = new Date(refreshDecoded.exp! * 1000);
    await UserModel.storeRefreshToken(user.id, hashToken(refreshToken), expiresAt);

    setAuthCookies(res, accessToken, refreshToken);

    res.json({
      success: true,
      user: userResponse(user),
    });
  } catch (err) {
    next(err);
  }
}

export async function logout(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const refreshToken = req.cookies?.refreshToken;

    if (refreshToken && req.user) {
      await UserModel.revokeRefreshToken(req.user.userId, hashToken(refreshToken));
    }

    clearAuthCookies(res);
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
}

export async function getMe(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Non authentifié' });
      return;
    }

    const user = await UserModel.findById(req.user.userId);
    if (!user || !user.is_active) {
      clearAuthCookies(res);
      res.status(401).json({ error: 'Utilisateur introuvable ou désactivé' });
      return;
    }

    res.json({
      authenticated: true,
      user: userResponse(user),
    });
  } catch (err) {
    next(err);
  }
}

export async function changePassword(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Non authentifié' });
      return;
    }

    const { current_password, new_password } = req.body;

    // Look up by id (stable) instead of email — email is not guaranteed immutable
    // and userId is the canonical identifier carried in the JWT.
    const user = await UserModel.findByIdWithHash(req.user.userId);
    if (!user) {
      res.status(401).json({ error: 'Utilisateur introuvable' });
      return;
    }

    const valid = await comparePassword(current_password, user.password_hash);
    if (!valid) {
      res.status(401).json({ error: 'Mot de passe actuel incorrect' });
      return;
    }

    const newHash = await hashPassword(new_password);
    await UserModel.updatePassword(user.id, newHash, false);
    await UserModel.revokeAllRefreshTokens(user.id);

    const accessToken = generateAccessToken(user.id, user.email, user.role);
    const refreshToken = generateRefreshToken(user.id, user.email, user.role);

    const refreshDecoded = verifyToken(refreshToken, env.JWT_REFRESH_SECRET);
    const expiresAt = new Date(refreshDecoded.exp! * 1000);
    await UserModel.storeRefreshToken(user.id, hashToken(refreshToken), expiresAt);

    setAuthCookies(res, accessToken, refreshToken);

    res.json({ success: true });
  } catch (err) {
    next(err);
  }
}

export async function refreshAccessToken(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const refreshToken = req.cookies?.refreshToken;

    if (!refreshToken) {
      res.status(401).json({ error: 'Token de rafraîchissement manquant' });
      return;
    }

    let payload: { userId: number; email: string; role: UserRole; type: string };
    try {
      payload = verifyToken(refreshToken, env.JWT_REFRESH_SECRET) as typeof payload;
    } catch {
      clearAuthCookies(res);
      res.status(401).json({ error: 'Token de rafraîchissement invalide ou expiré' });
      return;
    }

    if (payload.type !== 'refresh') {
      res.status(401).json({ error: 'Type de token invalide' });
      return;
    }

    const oldTokenHash = hashToken(refreshToken);

    // ─── Concurrent refresh guard ──────────────────────────────────────────
    // If another request already rotated this exact token within the grace
    // window, reuse its result instead of rotating again. This prevents
    // multi-tab / parallel-401 scenarios from logging the user out.
    const cached = inflightRefreshes.get(oldTokenHash);
    if (cached) {
      setAuthCookies(res, cached.accessToken, cached.refreshToken);
      res.json({ success: true });
      return;
    }

    const tokenExists = await UserModel.findRefreshToken(payload.userId, oldTokenHash);
    if (!tokenExists) {
      clearAuthCookies(res);
      res.status(401).json({ error: 'Token de rafraîchissement révoqué' });
      return;
    }

    const user = await UserModel.findById(payload.userId);
    if (!user || !user.is_active) {
      clearAuthCookies(res);
      res.status(401).json({ error: 'Utilisateur introuvable ou désactivé' });
      return;
    }

    await UserModel.revokeRefreshToken(payload.userId, oldTokenHash);

    const newAccessToken = generateAccessToken(user.id, user.email, user.role);
    const newRefreshToken = generateRefreshToken(user.id, user.email, user.role);

    const refreshDecoded = verifyToken(newRefreshToken, env.JWT_REFRESH_SECRET);
    const expiresAt = new Date(refreshDecoded.exp! * 1000);
    await UserModel.storeRefreshToken(user.id, hashToken(newRefreshToken), expiresAt);

    // Cache the new pair so concurrent requests with the same old token reuse it
    inflightRefreshes.set(oldTokenHash, { accessToken: newAccessToken, refreshToken: newRefreshToken });
    setTimeout(() => inflightRefreshes.delete(oldTokenHash), refreshGraceWindowMs);

    setAuthCookies(res, newAccessToken, newRefreshToken);

    res.json({ success: true });
  } catch (err) {
    next(err);
  }
}

// ─── Admin: User Management ──────────────────────────────────────────────────

const validRoles: [string, ...string[]] = ['admin', 'viewer', 'submitter'];

export const createUserSchema = z.object({
  name: z
    .string()
    .min(1, 'Le nom est requis')
    .max(255)
    .transform((s) => s.trim()),
  email: z
    .string()
    .min(1, "L'email est requis")
    .max(255)
    .email('Email invalide')
    .transform((s) => s.trim().toLowerCase()),
  password: z
    .string()
    .min(8, 'Le mot de passe doit contenir au moins 8 caractères')
    .regex(/[A-Z]/, 'Doit contenir au moins une majuscule')
    .regex(/[a-z]/, 'Doit contenir au moins une minuscule')
    .regex(/[0-9]/, 'Doit contenir au moins un chiffre')
    .regex(/[^A-Za-z0-9]/, 'Doit contenir au moins un caractère spécial'),
  role: z.enum(validRoles).default('viewer'),
  entity_code: z.string().max(50).optional().or(z.literal('')),
  country: z.string().max(100).optional().or(z.literal('')),
}).refine(
  (data) => {
    if (data.role === 'submitter') {
      return !!data.entity_code && data.entity_code !== '';
    }
    return true;
  },
  { message: 'Le code entité est requis pour un soumetteur', path: ['entity_code'] },
).refine(
  (data) => {
    if (data.role === 'submitter') {
      return !!data.country && data.country !== '';
    }
    return true;
  },
  { message: 'Le pays est requis pour un soumetteur', path: ['country'] },
);

export const updateUserRoleSchema = z.object({
  role: z.enum(validRoles),
});

export const resetPasswordSchema = z.object({
  new_password: z
    .string()
    .min(8, 'Le mot de passe doit contenir au moins 8 caractères')
    .regex(/[A-Z]/, 'Doit contenir au moins une majuscule')
    .regex(/[a-z]/, 'Doit contenir au moins une minuscule')
    .regex(/[0-9]/, 'Doit contenir au moins un chiffre')
    .regex(/[^A-Za-z0-9]/, 'Doit contenir au moins un caractère spécial'),
});

export async function listUsers(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const users = await UserModel.findAll();
    res.json(users);
  } catch (err) {
    next(err);
  }
}

export async function createUser(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { name, email, password, role, entity_code, country } = req.body;

    const exists = await UserModel.emailExists(email);
    if (exists) {
      res.status(409).json({ error: 'Cet email existe déjà' });
      return;
    }

    const passwordHash = await hashPassword(password);
    const normalizedEntityCode = entity_code && entity_code.trim() !== '' ? entity_code.trim() : null;
    const normalizedCountry = country && country.trim() !== '' ? country.trim() : null;

    const user = await UserModel.create(
      name,
      email,
      passwordHash,
      role,
      true,
      normalizedEntityCode,
      normalizedCountry,
    );

    res.status(201).json({
      success: true,
      user: userResponse(user),
    });
  } catch (err) {
    next(err);
  }
}

export async function updateUserRole(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const uid = parseInt(String(req.params.uid), 10);
    const { role } = req.body;

    if (isNaN(uid)) {
      res.status(400).json({ error: 'ID invalide' });
      return;
    }

    if (role !== 'admin') {
      const currentUser = await UserModel.findById(uid);
      if (currentUser?.role === 'admin') {
        const adminCount = await UserModel.countAdmins();
        if (adminCount <= 1) {
          res.status(400).json({ error: 'Impossible de retirer le dernier administrateur' });
          return;
        }
      }
    }

    await UserModel.updateRole(uid, role);
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
}

export async function resetUserPassword(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const uid = parseInt(String(req.params.uid), 10);
    const { new_password } = req.body;

    if (isNaN(uid)) {
      res.status(400).json({ error: 'ID invalide' });
      return;
    }

    const passwordHash = await hashPassword(new_password);
    await UserModel.updatePassword(uid, passwordHash, true);
    await UserModel.revokeAllRefreshTokens(uid);

    res.json({ success: true });
  } catch (err) {
    next(err);
  }
}

export async function deleteUser(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const uid = parseInt(String(req.params.uid), 10);

    if (isNaN(uid)) {
      res.status(400).json({ error: 'ID invalide' });
      return;
    }

    if (uid === req.user?.userId) {
      res.status(400).json({ error: 'Impossible de supprimer votre propre compte' });
      return;
    }

    const user = await UserModel.findById(uid);
    if (!user) {
      res.status(404).json({ error: 'Utilisateur non trouvé' });
      return;
    }

    if (user.role === 'admin') {
      const adminCount = await UserModel.countAdmins();
      if (adminCount <= 1) {
        res.status(400).json({ error: 'Impossible de supprimer le dernier administrateur' });
        return;
      }
    }

    await UserModel.deactivate(uid);
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
}

export async function permanentDeleteUser(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const uid = parseInt(String(req.params.uid), 10);

    if (isNaN(uid)) {
      res.status(400).json({ error: 'ID invalide' });
      return;
    }

    if (uid === req.user?.userId) {
      res.status(400).json({ error: 'Impossible de supprimer votre propre compte' });
      return;
    }

    const user = await UserModel.findById(uid);
    if (!user) {
      res.status(404).json({ error: 'Utilisateur non trouvé' });
      return;
    }

    // Only allow permanent deletion of inactive users
    if (user.is_active) {
      res.status(400).json({ error: 'Désactivez d\'abord l\'utilisateur avant de le supprimer définitivement' });
      return;
    }

    const deleted = await UserModel.permanentDelete(uid);
    if (!deleted) {
      res.status(400).json({ error: 'Impossible de supprimer cet utilisateur car il a des demandes NO liées' });
      return;
    }

    res.json({ success: true });
  } catch (err) {
    next(err);
  }
}

export async function unlockUser(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const uid = parseInt(String(req.params.uid), 10);

    if (isNaN(uid)) {
      res.status(400).json({ error: 'ID invalide' });
      return;
    }

    await UserModel.resetFailedLogin(uid);
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
}