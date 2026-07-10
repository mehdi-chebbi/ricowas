import { Router } from 'express';
import * as authCtrl from '../controllers/auth.controller.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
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
router.get('/users', requireAuth, requireAdmin, authCtrl.listUsers);

/** POST /api/auth/users */
router.post(
  '/users',
  requireAuth,
  requireAdmin,
  validateBody(authCtrl.createUserSchema),
  authCtrl.createUser,
);

/** PUT /api/auth/users/:uid/role */
router.put(
  '/users/:uid/role',
  requireAuth,
  requireAdmin,
  validateBody(authCtrl.updateUserRoleSchema),
  authCtrl.updateUserRole,
);

/** POST /api/auth/users/:uid/reset-password */
router.post(
  '/users/:uid/reset-password',
  requireAuth,
  requireAdmin,
  validateBody(authCtrl.resetPasswordSchema),
  authCtrl.resetUserPassword,
);

/** DELETE /api/auth/users/:uid — deactivate */
router.delete('/users/:uid', requireAuth, requireAdmin, authCtrl.deleteUser);

/** DELETE /api/auth/users/:uid/permanent — permanently remove from DB */
router.delete('/users/:uid/permanent', requireAuth, requireAdmin, authCtrl.permanentDeleteUser);

export default router;