/** OAuth client ID for Sign in with Google; the button is hidden when it isn't set. */
export const GOOGLE_CLIENT_ID = (import.meta.env.VITE_GOOGLE_CLIENT_ID || '').trim();
export const googleEnabled = GOOGLE_CLIENT_ID !== '';
