import { create } from 'zustand';
import { authAPI } from '../api';
import { SESSION_EXPIRED_EVENT } from '../api/client';
import { browserTimeZone } from '../lib/timezone';
import useUIStore from './uiStore';

const ACCESS = 'access_token';
const REFRESH = 'refresh_token';

function storeSession(payload) {
  const tokens = payload?.tokens ?? {};
  const access = tokens.access_token || tokens.access;
  const refresh = tokens.refresh_token || tokens.refresh;
  if (access) localStorage.setItem(ACCESS, access);
  if (refresh) localStorage.setItem(REFRESH, refresh);
  return payload?.user ?? null;
}

function clearSession() {
  localStorage.removeItem(ACCESS);
  localStorage.removeItem(REFRESH);
}

const useAuthStore = create((set) => ({
  user: null,
  isAuthenticated: !!localStorage.getItem(ACCESS),

  login: async (credentials) => {
    const user = storeSession(await authAPI.login(credentials));
    set({ user, isAuthenticated: true });
  },

  /** Exchanges a Google ID token for a FlowState session. */
  googleLogin: async (credential) => {
    const user = storeSession(await authAPI.google(credential));
    set({ user, isAuthenticated: true });
  },

  register: async (details) => {
    const user = storeSession(await authAPI.register(details));
    set({ user, isAuthenticated: true });
  },

  /** Loads the signed-in user's profile. A 401 is handled by the API client. */
  fetchUser: async () => {
    try {
      let user = await authAPI.getMe();
      set({ user });
      // The theme follows the account across devices.
      if (user?.theme) useUIStore.getState().applyLocalTheme(user.theme);
      // Keep the profile timezone in step with where the user actually is.
      const timezone = browserTimeZone();
      if (user && user.timezone !== timezone) {
        user = await authAPI.updateMe({ timezone }).catch(() => user);
        set({ user });
      }
    } catch {
      // Network errors (e.g. a cold-starting server) keep the session; the next request retries.
    }
  },

  logout: () => {
    clearSession();
    set({ user: null, isAuthenticated: false });
  },
}));

window.addEventListener(SESSION_EXPIRED_EVENT, () => useAuthStore.setState({ user: null, isAuthenticated: false }));

export default useAuthStore;
