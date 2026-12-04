import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { Logo } from '../ui';

export default function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <div className="relative flex min-h-dvh flex-col items-center justify-center overflow-hidden bg-canvas px-4 py-12">
      <Helmet>
        <title>{`${title} · FlowState`}</title>
      </Helmet>
      {/* Soft brand glow behind the card. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[36rem] bg-[radial-gradient(ellipse_60%_55%_at_50%_0%,color-mix(in_oklab,var(--brand)_12%,transparent),transparent)]"
      />
      <div className="relative w-full max-w-[400px]">
        <Link to="/" className="mx-auto mb-8 flex w-fit">
          <Logo className="text-lg" />
        </Link>
        <div className="rounded-2xl border border-line bg-surface/90 p-6 shadow-[0_1px_2px_rgb(0_0_0/0.04),0_12px_32px_-12px_rgb(0_0_0/0.12)] backdrop-blur sm:p-8">
          <div className="text-center">
            <h1 className="text-2xl font-semibold tracking-tight text-fg">{title}</h1>
            {subtitle && <p className="mt-1.5 text-sm text-muted">{subtitle}</p>}
          </div>
          <div className="mt-7">{children}</div>
        </div>
        {footer && <p className="mt-6 text-center text-sm text-muted">{footer}</p>}
      </div>
    </div>
  );
}

export function FormError({ children }) {
  if (!children) return null;
  return (
    <div role="alert" className="mb-4 rounded-lg border border-danger/20 bg-danger-subtle px-3 py-2 text-sm text-danger">
      {children}
    </div>
  );
}
