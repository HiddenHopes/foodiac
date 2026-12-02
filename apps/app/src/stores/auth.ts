import { create } from 'zustand';
import { api, setApiToken, setOnUnauthorized } from '@/lib/api';
import { secureStorage } from '@/lib/storage';
import { disconnectSocket } from '@/lib/socket';
import type { User } from '@/lib/types';

const TOKEN_KEY = 'foodiac.token';
const USER_KEY = 'foodiac.user';

type AuthState = {
  ready: boolean;
  token: string | null;
  user: User | null;
  hydrate: () => Promise<void>;
  signIn: (token: string, user: User) => Promise<void>;
  setUser: (user: User) => void;
  signOut: () => Promise<void>;
};

export const useAuth = create<AuthState>((set, get) => ({
  ready: false,
  token: null,
  user: null,

  hydrate: async () => {
    const [token, userJson] = await Promise.all([secureStorage.get(TOKEN_KEY), secureStorage.get(USER_KEY)]);
    if (token && userJson) {
      setApiToken(token);
      set({ token, user: JSON.parse(userJson) as User });
      // refresh profile in the background; a 401 signs out via onUnauthorized
      api
        .me()
        .then(({ user }) => get().setUser(user))
        .catch(() => undefined);
    }
    set({ ready: true });
  },

  signIn: async (token, user) => {
    setApiToken(token);
    set({ token, user });
    await Promise.all([secureStorage.set(TOKEN_KEY, token), secureStorage.set(USER_KEY, JSON.stringify(user))]);
  },

  setUser: (user) => {
    set({ user });
    void secureStorage.set(USER_KEY, JSON.stringify(user));
  },

  signOut: async () => {
    setApiToken(null);
    disconnectSocket();
    set({ token: null, user: null });
    await Promise.all([secureStorage.remove(TOKEN_KEY), secureStorage.remove(USER_KEY)]);
  },
}));

setOnUnauthorized(() => void useAuth.getState().signOut());
