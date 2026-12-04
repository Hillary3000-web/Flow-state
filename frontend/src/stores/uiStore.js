import { create } from 'zustand';
import { authAPI } from '../api';

const THEME_KEY = 'theme';
const THEMES = ['light', 'dark', 'system'];
const media = window.matchMedia('(prefers-color-scheme: dark)');

/** Stored preference: 'light' | 'dark' | 'system'. Defaults to light. */
function readPreference() {
  const stored = localStorage.getItem(THEME_KEY);
  return THEMES.includes(stored) ? stored : 'light';
}

function applyTheme(preference) {
  const resolved = preference === 'system' ? (media.matches ? 'dark' : 'light') : preference;
  document.documentElement.setAttribute('data-theme', resolved);
}

const useUIStore = create((set, get) => ({
  theme: readPreference(),
  quickCaptureOpen: false,

  /** Applies a theme on this device and saves it to the account (when signed in). */
  setTheme: (theme) => {
    if (!THEMES.includes(theme)) return;
    get().applyLocalTheme(theme);
    if (localStorage.getItem('access_token')) {
      authAPI.updateMe({ theme }).catch(() => {
        // Kept locally; the account copy updates next time a save succeeds.
      });
    }
  },

  /** Applies a theme on this device only (e.g. the one loaded from the account). */
  applyLocalTheme: (theme) => {
    if (!THEMES.includes(theme)) return;
    localStorage.setItem(THEME_KEY, theme);
    applyTheme(theme);
    set({ theme });
  },

  openQuickCapture: () => set({ quickCaptureOpen: true }),
  closeQuickCapture: () => set({ quickCaptureOpen: false }),
  toggleQuickCapture: () => set((s) => ({ quickCaptureOpen: !s.quickCaptureOpen })),
  _syncSystemTheme: () => get().theme === 'system' && applyTheme('system'),
}));

applyTheme(readPreference());
media.addEventListener('change', () => useUIStore.getState()._syncSystemTheme());

export default useUIStore;
