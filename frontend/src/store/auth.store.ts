import { create } from 'zustand';
import { authService } from '../services/auth.service';
import type { User } from '../types/auth';

interface AuthState {
  user: User | null;
  isLoading: boolean;
  isInitialized: boolean;

  // Actions
  initialize: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  setUser: (user: User) => void;
  clearUser: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  isLoading: true,
  isInitialized: false,

  initialize: async () => {
    try {
      const res = await authService.getMe();
      if (res.authenticated) {
        set({ user: res.user });
      }
    } catch {
      // Not authenticated — that's fine, will redirect to login
    } finally {
      set({ isLoading: false, isInitialized: true });
    }
  },

  login: async (email: string, password: string) => {
    const res = await authService.login({ email, password });
    set({ user: res.user });
  },

  logout: async () => {
    try {
      await authService.logout();
    } catch {
      // Even if logout API fails, clear local state
    }
    set({ user: null });
  },

  changePassword: async (currentPassword: string, newPassword: string) => {
    await authService.changePassword({
      current_password: currentPassword,
      new_password: newPassword,
    });
    // Update local state to reflect must_change_password = false
    set((state) => ({
      user: state.user ? { ...state.user, must_change_password: false } : null,
    }));
  },

  setUser: (user: User) => set({ user }),

  clearUser: () => set({ user: null }),
}));