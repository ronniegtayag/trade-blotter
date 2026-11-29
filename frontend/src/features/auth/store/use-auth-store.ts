import { create } from 'zustand';
import { apiRequest } from '@/core/api/http-client';
import { DeskUserProfile } from '../types/auth.types';

interface AuthState {
  user: DeskUserProfile | null;
  loading: boolean;
  error: string | null;
  fetchMe: () => Promise<DeskUserProfile | null>;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  clear: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  loading: false,
  error: null,

  fetchMe: async () => {
    set({ loading: true, error: null });
    try {
      const user = await apiRequest<DeskUserProfile>('/api/auth/me');
      set({ user, loading: false });
      return user;
    } catch (err) {
      set({
        user: null,
        loading: false,
        error: err instanceof Error ? err.message : 'Not authenticated',
      });
      return null;
    }
  },

  login: async (email, password) => {
    set({ loading: true, error: null });
    try {
      const response = await apiRequest<{ user: DeskUserProfile }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
        skipAuthRedirect: true,
      });
      set({ user: response.user, loading: false });
    } catch (err) {
      set({
        loading: false,
        error: err instanceof Error ? err.message : 'Login failed',
      });
      throw err;
    }
  },

  logout: async () => {
    try {
      await apiRequest<void>('/api/auth/logout', { method: 'POST', skipAuthRedirect: true });
    } finally {
      set({ user: null, error: null });
    }
  },

  clear: () => set({ user: null, error: null }),
}));