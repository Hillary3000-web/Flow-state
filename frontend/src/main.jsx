import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { GoogleOAuthProvider } from '@react-oauth/google';
import App from './App';
import { GOOGLE_CLIENT_ID, googleEnabled } from './lib/google';
import { setUpPWA } from './lib/pwa';
import './index.css';

// After a deploy, an already-open tab may ask for code files that no longer exist.
// Reload once to pick up the new version instead of leaving a broken page.
window.addEventListener('vite:preloadError', (event) => {
  const key = 'flowstate:reloaded-for-update';
  if (sessionStorage.getItem(key)) return; // already tried; let the error boundary show
  sessionStorage.setItem(key, '1');
  event.preventDefault();
  window.location.reload();
});
window.addEventListener('load', () => setTimeout(() => sessionStorage.removeItem('flowstate:reloaded-for-update'), 10_000));

setUpPWA();

const app = googleEnabled ? (
  <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>
    <App />
  </GoogleOAuthProvider>
) : (
  <App />
);

createRoot(document.getElementById('root')).render(<StrictMode>{app}</StrictMode>);
