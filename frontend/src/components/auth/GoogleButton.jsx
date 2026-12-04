import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { GoogleLogin } from '@react-oauth/google';
import { errorMessage } from '../../api';
import { googleEnabled } from '../../lib/google';
import useAuthStore from '../../stores/authStore';
import useUIStore from '../../stores/uiStore';
import { Spinner } from '../ui';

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
 * "Continue with Google" plus an "or" divider, shown above the email form.
 * Renders nothing when VITE_GOOGLE_CLIENT_ID isn't configured.
 */
export default function GoogleButton({ mode = 'signin', onError }) {
  const googleLogin = useAuthStore((s) => s.googleLogin);
  const theme = useUIStore((s) => s.theme);
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [width, setWidth] = useState(320);

  if (!googleEnabled) return null;

  const dark =
    theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);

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

  return (
    <div className="mb-5">
      <div ref={measure} className="flex min-h-10 justify-center">
        {busy ? (
          <span className="flex h-10 items-center gap-2 text-sm text-muted">
            <Spinner className="h-4 w-4" /> Signing you in…
          </span>
        ) : (
          <GoogleLogin
            onSuccess={handleSuccess}
            onError={() => onError?.('Google sign-in was cancelled or failed. Please try again.')}
            text={mode === 'signup' ? 'signup_with' : 'continue_with'}
            theme={dark ? 'filled_black' : 'outline'}
            shape="rectangular"
            size="large"
            width={String(width)}
          />
        )}
      </div>
      <div className="mt-5 flex items-center gap-3 text-xs text-muted" aria-hidden="true">
        <span className="h-px flex-1 bg-line" />
        or
        <span className="h-px flex-1 bg-line" />
      </div>
    </div>
  );
}
