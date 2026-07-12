import api from './api';
import type { UserListItem, CreateUserRequest } from '../types/auth';
import type { UserRole } from '../types/auth';

export const authService = {
  /** Login with email + password. */
  async login(data: { email: string; password: string }): Promise<{ success: boolean; user: { id: number; name: string; email: string; role: UserRole; entity_code: string | null; country: string | null; must_change_password: boolean } }> {
    const res = await api.post('/auth/login', data);
    return res.data;
  },

  /** Get current authenticated user. */
  async getMe(): Promise<{ authenticated: boolean; user: { id: number; name: string; email: string; role: UserRole; entity_code: string | null; country: string | null; must_change_password: boolean } }> {
    const res = await api.get('/auth/me');
    return res.data;
  },

  /** Logout. */
  async logout(): Promise<void> {
    await api.post('/auth/logout');
  },

  /** Change own password. */
  async changePassword(data: { current_password: string; new_password: string }): Promise<void> {
    await api.post('/auth/change-password', data);
  },

  // ─── Admin ──────────────────────────────────────────────────────────────

  /** List all users (admin only). */
  async listUsers(): Promise<UserListItem[]> {
    const res = await api.get<UserListItem[]>('/auth/users');
    return res.data;
  },

  /** Create a new user (admin only). */
  async createUser(data: CreateUserRequest): Promise<{ success: boolean; user: UserListItem }> {
    const res = await api.post('/auth/users', data);
    return res.data;
  },

  /** Update user role (admin only). */
  async updateUserRole(uid: number, role: UserRole): Promise<void> {
    await api.put(`/auth/users/${uid}/role`, { role });
  },

  /** Reset a user's password (admin only). */
  async resetUserPassword(uid: number, new_password: string): Promise<void> {
    await api.post(`/auth/users/${uid}/reset-password`, { new_password });
  },

  /** Delete (deactivate) a user (admin only). */
  async deleteUser(uid: number): Promise<void> {
    await api.delete(`/auth/users/${uid}`);
  },

  /** Permanently delete a user from the database (admin only, inactive users only). */
  async permanentDeleteUser(uid: number): Promise<void> {
    await api.delete(`/auth/users/${uid}/permanent`);
  },

  /** Unlock a user (clear failed login attempts & lockout). */
  async unlockUser(uid: number): Promise<void> {
    await api.post(`/auth/users/${uid}/unlock`);
  },
};