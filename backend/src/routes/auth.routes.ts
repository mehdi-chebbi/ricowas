import { Router } from 'express';
import * as authCtrl from '../controllers/auth.controller.js';
import { requireAuth, requireAdmin, requirePasswordChanged } from '../middleware/auth.js';
import { loginLimiter } from '../middleware/rateLimiter.js';
import { validateBody } from '../middleware/validate.js';

const router = Router();

// ─── Public ───────────────────────────────────────────────────────────────────

/** POST /api/auth/login */
router.post('/login', loginLimiter, validateBody(authCtrl.loginSchema), authCtrl.login);

/** POST /api/auth/refresh — refresh token rotation (refreshToken cookie only) */
router.post('/refresh', authCtrl.refreshAccessToken);

// ─── Authenticated ────────────────────────────────────────────────────────────

/** GET /api/auth/me */
router.get('/me', requireAuth, authCtrl.getMe);

/** POST /api/auth/logout */
router.post('/logout', requireAuth, authCtrl.logout);

/** POST /api/auth/change-password */
router.post(
  '/change-password',
  requireAuth,
  validateBody(authCtrl.changePasswordSchema),
  authCtrl.changePassword,
);

// ─── Admin: User Management ──────────────────────────────────────────────────

/** GET /api/auth/users */
router.get('/users', requireAuth, requirePasswordChanged, requireAdmin, authCtrl.listUsers);

/** POST /api/auth/users */
router.post(
  '/users',
  requireAuth,
  requirePasswordChanged,
  requireAdmin,
  validateBody(authCtrl.createUserSchema),
  authCtrl.createUser,
);

/** PUT /api/auth/users/:uid/role */
router.put(
  '/users/:uid/role',
  requireAuth,
  requirePasswordChanged,
  requireAdmin,
  validateBody(authCtrl.updateUserRoleSchema),
  authCtrl.updateUserRole,
);

/** POST /api/auth/users/:uid/reset-password */
router.post(
  '/users/:uid/reset-password',
  requireAuth,
  requirePasswordChanged,
  requireAdmin,
  validateBody(authCtrl.resetPasswordSchema),
  authCtrl.resetUserPassword,
);

/** DELETE /api/auth/users/:uid — deactivate */
router.delete('/users/:uid', requireAuth, requirePasswordChanged, requireAdmin, authCtrl.deleteUser);

/** DELETE /api/auth/users/:uid/permanent — permanently remove from DB */
router.delete('/users/:uid/permanent', requireAuth, requirePasswordChanged, requireAdmin, authCtrl.permanentDeleteUser);

/** POST /api/auth/users/:uid/unlock — clear failed login attempts & lockout */
router.post('/users/:uid/unlock', requireAuth, requirePasswordChanged, requireAdmin, authCtrl.unlockUser);

export default router;