import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { GoogleLogin } from '@react-oauth/google';
import { errorMessage } from '../../api';
import { googleEnabled } from '../../lib/google';
import useAuthStore from '../../stores/authStore';
import useUIStore from '../../stores/uiStore';
import { Spinner } from '../ui';
import { authOptionButton } from './buttonStyles';

function messageFor(err) {
  switch (err.response?.status) {
    case 403:
      return 'Your Google account’s email address isn’t verified.';
    case 503:
      return 'Google sign-in isn’t available right now. Use your email and password instead.';
    default:
      return errorMessage(err, 'Google sign-in failed. Please try again.');
  }
}

/**
 * Google's own sign-in button, matched to the app's theme and to the email option's
 * width and pill shape. Google's ID-token sign-in only works through this button
 * (an iframe that can't be restyled). Renders nothing when VITE_GOOGLE_CLIENT_ID
 * isn't configured.
 */
export default function GoogleButton({ mode = 'signin', onError }) {
  const googleLogin = useAuthStore((s) => s.googleLogin);
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [width, setWidth] = useState(320);
  // Re-render when the theme changes; data-theme holds the resolved light/dark value.
  useUIStore((s) => s.theme);
  const dark = document.documentElement.getAttribute('data-theme') === 'dark';

  if (!googleEnabled) return null;

  const measure = (el) => {
    // Google accepts widths from 200 to 400 px.
    const w = el && Math.max(200, Math.min(400, Math.floor(el.getBoundingClientRect().width)));
    if (w && w !== width) setWidth(w);
  };

  const handleSuccess = async ({ credential }) => {
    if (!credential) {
      onError?.('Google sign-in failed. Please try again.');
      return;
    }
    onError?.('');
    setBusy(true);
    try {
      await googleLogin(credential);
      navigate('/today', { replace: true });
    } catch (err) {
      onError?.(messageFor(err));
      setBusy(false);
    }
  };

  if (busy) {
    return (
      <div className={`${authOptionButton} text-muted`} role="status">
        <Spinner className="h-4 w-4" /> Signing you in…
      </div>
    );
  }

  // Google's button is shown as-is, never hidden or covered: once someone has signed in,
  // Chrome shows a one-click "Continue as …" button that ignores clicks unless it is
  // visible (clickjacking protection), so an invisible overlay stops working.
  // color-scheme: light matches Google's iframe; in dark mode a mismatch makes the
  // browser paint an opaque white box behind the button.
  return (
    <div ref={measure} className="flex h-10 w-full justify-center" style={{ colorScheme: 'light' }}>
      <GoogleLogin
        onSuccess={handleSuccess}
        onError={() => onError?.('Google sign-in was cancelled or failed. Please try again.')}
        text={mode === 'signup' ? 'signup_with' : 'signin_with'}
        theme={dark ? 'filled_black' : 'outline'}
        shape="pill"
        size="large"
        width={String(width)}
      />
    </div>
  );
}
