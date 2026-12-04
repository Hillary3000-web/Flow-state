import axios from 'axios';
import { browserTimeZone } from '../lib/timezone';

const API_ROOT = (import.meta.env.VITE_API_URL || 'http://localhost:8080').replace(/\/+$/, '');
const baseURL = API_ROOT.endsWith('/api/v1') ? API_ROOT : `${API_ROOT}/api/v1`;

const client = axios.create({
  baseURL,
  headers: { 'Content-Type': 'application/json' },
  timeout: 60_000, // the free-tier host can take up to a minute to wake
});

client.interceptors.request.use((config) => {
  const token = localStorage.getItem('access_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  config.headers['X-Timezone'] = browserTimeZone();
  return config;
});

/** Fired when the session can't be refreshed; the auth store listens and signs out. */
export const SESSION_EXPIRED_EVENT = 'flowstate:session-expired';

function signOut() {
  localStorage.removeItem('access_token');
  localStorage.removeItem('refresh_token');
  window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
}

// One in-flight refresh shared by every request that hit a 401 at the same time.
let refreshing = null;

function refreshAccessToken() {
  const refresh = localStorage.getItem('refresh_token');
  if (!refresh) return Promise.reject(new Error('No refresh token'));
  refreshing ??= axios
    .post(`${baseURL}/auth/refresh`, { refresh_token: refresh })
    .then(({ data }) => {
      const tokens = data?.data?.tokens ?? data?.data ?? {};
      const access = tokens.access_token || tokens.access;
      if (!access) throw new Error('Refresh returned no access token');
      localStorage.setItem('access_token', access);
      if (tokens.refresh_token) localStorage.setItem('refresh_token', tokens.refresh_token);
      return access;
    })
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

client.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    const isAuthCall = ['/auth/login', '/auth/register', '/auth/google'].some((path) => original?.url?.startsWith(path));

    if (error.response?.status === 401 && original && !original._retry && !isAuthCall) {
      original._retry = true;
      try {
        const access = await refreshAccessToken();
        original.headers.Authorization = `Bearer ${access}`;
        return client(original);
      } catch {
        signOut();
      }
    }

    if (!error.response) {
      error.message = 'Cannot reach the server. Check your connection and try again.';
    }
    return Promise.reject(error);
  },
);

export default client;
