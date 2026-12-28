import { create } from 'zustand';
import type { User } from '@shared/types';
import { authApi } from '@/services';

type Status = 'loading' | 'authed' | 'anon';

interface AuthState {
  user: User | null;
  status: Status;
  init: () => Promise<void>;
  setSession: (user: User) => void;
  login: (email: string, password: string) => Promise<User>;
  signup: (name: string, email: string, password: string) => Promise<User>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
}

let initPromise: Promise<void> | null = null;

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  status: 'loading',
  init: () => {
    if (initPromise) return initPromise;
    initPromise = (async () => {
      try {
        const user = await authApi.me();
        set({ user, status: 'authed' });
      } catch {
        set({ user: null, status: 'anon' });
      } finally {
        initPromise = null;
      }
    })();
    return initPromise;
  },
  setSession: (user) => set({ user, status: 'authed' }),
  login: async (email, password) => {
    const { user } = await authApi.login(email, password);
    set({ user, status: 'authed' });
    return user;
  },
  signup: async (name, email, password) => {
    const { user } = await authApi.signup(name, email, password);
    set({ user, status: 'authed' });
    return user;
  },
  logout: async () => {
    try {
      await authApi.logout();
    } finally {
      set({ user: null, status: 'anon' });
    }
  },
  refresh: async () => {
    try {
      const user = await authApi.me();
      set({ user, status: 'authed' });
    } catch {
      set({ user: null, status: 'anon' });
    }
  },
}));

export const selectIsAdmin = (s: AuthState) => s.user?.role === 'admin' || s.user?.role === 'superadmin';
