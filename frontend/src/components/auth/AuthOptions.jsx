import { useEffect, useId, useRef, useState } from 'react';
import { LuChevronDown, LuMail } from 'react-icons/lu';
import { googleEnabled } from '../../lib/google';
import GoogleButton from './GoogleButton';

/**
 * Two sign-in choices: Google, or email. Choosing email expands its form in place.
 * Without a Google client ID there is only one choice, so the form starts open.
 */
export default function AuthOptions({ mode = 'signin', onError, children }) {
  const [open, setOpen] = useState(!googleEnabled);
  const panelRef = useRef(null);
  const panelId = useId();
  const verb = mode === 'signup' ? 'Sign up' : 'Sign in';

  // Move focus into the form when it opens (not on first render).
  const opened = useRef(open);
  useEffect(() => {
    if (open && !opened.current) panelRef.current?.querySelector('input')?.focus({ preventScroll: true });
    opened.current = open;
  }, [open]);

  return (
    <div className="space-y-3">
      <GoogleButton mode={mode} onError={onError} />

      {googleEnabled && (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls={panelId}
          className="group flex h-10 w-full items-center justify-center gap-2.5 rounded-full border border-line-strong bg-surface px-4 text-sm text-fg transition-colors hover:bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/30"
        >
          <LuMail size={17} className="text-muted" aria-hidden="true" />
          {verb} with email
          <LuChevronDown
            size={16}
            aria-hidden="true"
            className={`text-muted transition-transform duration-200 motion-reduce:transition-none ${open ? 'rotate-180' : ''}`}
          />
        </button>
      )}

      {/* Grid-rows trick: animates height from 0 to auto. */}
      <div
        id={panelId}
        className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none ${
          open ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
        }`}
        inert={!open}
      >
        <div ref={panelRef} className="overflow-hidden">
          <div className={googleEnabled ? 'pt-3' : ''}>{children}</div>
        </div>
      </div>
    </div>
  );
}
