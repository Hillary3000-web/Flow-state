import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { GoogleLogin } from '@react-oauth/google';
import { errorMessage } from '../../api';
import { googleEnabled } from '../../lib/google';
import useAuthStore from '../../stores/authStore';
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

function GoogleLogo() {
  return (
    <svg viewBox="0 0 48 48" className="h-[18px] w-[18px]" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

/**
 * A Google option styled exactly like the email option.
 *
 * Google's ID-token sign-in only works through its own button (rendered in an
 * iframe that can't be restyled), so that button is laid invisibly over ours:
 * people see our button, and their click and keyboard focus reach Google's.
 * Renders nothing when VITE_GOOGLE_CLIENT_ID isn't configured.
 */
export default function GoogleButton({ mode = 'signin', onError }) {
  const googleLogin = useAuthStore((s) => s.googleLogin);
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [width, setWidth] = useState(320);

  if (!googleEnabled) return null;

  const label = mode === 'signup' ? 'Sign up with Google' : 'Sign in with Google';

  const measure = (el) => {
    const w = el && Math.min(400, Math.floor(el.getBoundingClientRect().width));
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

  return (
    <div
      ref={measure}
      className="group relative h-10 rounded-full focus-within:ring-2 focus-within:ring-brand/30"
    >
      {/* What people see. */}
      <div className={`${authOptionButton} pointer-events-none group-hover:bg-hover`} aria-hidden="true">
        <GoogleLogo />
        {label}
      </div>
      {/* What they click: Google's real button, transparent, covering ours. */}
      <div className="absolute inset-0 flex items-center justify-center overflow-hidden rounded-full opacity-0">
        <GoogleLogin
          onSuccess={handleSuccess}
          onError={() => onError?.('Google sign-in was cancelled or failed. Please try again.')}
          text={mode === 'signup' ? 'signup_with' : 'signin_with'}
          theme="filled_black"
          shape="rectangular"
          size="large"
          width={String(width)}
        />
      </div>
    </div>
  );
}
