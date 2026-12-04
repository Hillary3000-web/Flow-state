import { forwardRef } from 'react';
import { Helmet } from 'react-helmet-async';

const cx = (...classes) => classes.filter(Boolean).join(' ');

/* ─── Button ────────────────────────────────────────── */

const BUTTON_VARIANTS = {
  primary: 'bg-brand text-on-brand hover:bg-brand-hover border border-transparent',
  secondary: 'bg-surface text-fg border border-line-strong hover:bg-hover',
  ghost: 'bg-transparent text-fg-2 border border-transparent hover:bg-hover hover:text-fg',
  danger: 'bg-surface text-danger border border-line-strong hover:bg-danger-subtle',
};

const BUTTON_SIZES = {
  sm: 'h-8 px-3 text-[13px] gap-1.5',
  md: 'h-10 px-4 text-sm gap-2',
  lg: 'h-11 px-5 text-[15px] gap-2',
  icon: 'h-9 w-9 justify-center',
};

export const Button = forwardRef(function Button(
  { variant = 'primary', size = 'md', loading = false, className, children, disabled, ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={cx(
        'inline-flex shrink-0 items-center justify-center rounded-lg font-medium whitespace-nowrap transition-colors disabled:opacity-50',
        BUTTON_VARIANTS[variant],
        BUTTON_SIZES[size],
        className,
      )}
      {...props}
    >
      {loading && <Spinner className="h-4 w-4" />}
      {children}
    </button>
  );
});

/* ─── Form controls ─────────────────────────────────── */

const CONTROL =
  'w-full h-10 rounded-lg border border-line-strong bg-surface px-3 text-fg placeholder:text-dim transition-colors focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 disabled:bg-subtle disabled:text-muted';

export const Input = forwardRef(function Input({ className, ...props }, ref) {
  return <input ref={ref} className={cx(CONTROL, className)} {...props} />;
});

export const Select = forwardRef(function Select({ className, children, ...props }, ref) {
  return (
    <select ref={ref} className={cx(CONTROL, 'pr-8', className)} {...props}>
      {children}
    </select>
  );
});

export function Field({ label, htmlFor, hint, children }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="block text-sm font-medium text-fg-2">
        {label}
      </label>
      {children}
      {hint && <p className="text-xs text-muted">{hint}</p>}
    </div>
  );
}

/* ─── Layout primitives ─────────────────────────────── */

export function Card({ className, children, ...props }) {
  return (
    <div className={cx('rounded-xl border border-line bg-surface', className)} {...props}>
      {children}
    </div>
  );
}

export function CardHeader({ title, description, action }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
      <div className="min-w-0">
        <h2 className="text-sm font-semibold text-fg">{title}</h2>
        {description && <p className="mt-0.5 text-[13px] text-muted">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function PageHeader({ title, description, action }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <Helmet>
        <title>{`${title} · FlowState`}</title>
      </Helmet>
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-fg md:text-2xl">{title}</h1>
        {description && <p className="mt-1 text-sm text-muted">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function Stat({ label, value, hint }) {
  return (
    <Card className="p-4 md:p-5">
      <p className="text-[13px] font-medium text-muted">{label}</p>
      <p className="mt-1.5 text-2xl font-semibold tracking-tight text-fg tabular-nums">{value}</p>
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </Card>
  );
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      {Icon && (
        <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-subtle text-muted">
          <Icon size={20} />
        </div>
      )}
      <p className="text-sm font-medium text-fg">{title}</p>
      {description && <p className="mt-1 max-w-xs text-[13px] text-muted">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

/** Shown in place of content that failed to load. */
export function LoadError({ what, onRetry }) {
  return (
    <div role="alert">
      <EmptyState
        title={`Couldn’t load ${what}`}
        description="Check your connection and try again."
        action={
          onRetry && (
            <Button variant="secondary" size="sm" onClick={onRetry}>
              Retry
            </Button>
          )
        }
      />
    </div>
  );
}

/* ─── Feedback ──────────────────────────────────────── */

export function Spinner({ className = 'h-5 w-5' }) {
  return (
    <span
      role="status"
      aria-label="Loading"
      className={cx('inline-block animate-spin rounded-full border-2 border-current border-t-transparent', className)}
    />
  );
}

export function Skeleton({ className }) {
  return <div className={cx('animate-pulse rounded-lg bg-subtle', className)} />;
}

const BADGE_TONES = {
  neutral: 'bg-subtle text-fg-2',
  brand: 'bg-brand-subtle text-brand-text',
  danger: 'bg-danger-subtle text-danger',
  warning: 'bg-warning-subtle text-warning',
};

export function Badge({ tone = 'neutral', children }) {
  return (
    <span className={cx('inline-flex items-center rounded-md px-1.5 py-0.5 text-xs font-medium', BADGE_TONES[tone])}>
      {children}
    </span>
  );
}

/* ─── Controls ──────────────────────────────────────── */

export function SegmentedControl({ options, value, onChange, label }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-lg border border-line bg-subtle p-0.5">
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(opt.value)}
            className={cx(
              'h-8 rounded-md px-3 text-[13px] font-medium transition-colors',
              active ? 'bg-surface text-fg shadow-sm' : 'text-muted hover:text-fg',
            )}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

export function Checkbox({ checked, onChange, label, disabled }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={onChange}
      className={cx(
        'flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors',
        checked ? 'border-brand bg-brand text-on-brand' : 'border-line-strong bg-surface hover:border-brand',
      )}
    >
      {checked && (
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.25">
          <path d="M3.5 8.5l3 3 6-7" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
    </button>
  );
}

export function Logo({ className }) {
  return (
    <span className={cx('inline-flex items-center gap-2 font-semibold tracking-tight text-fg', className)}>
      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand text-on-brand">
        <svg viewBox="0 0 20 20" className="h-4 w-4" fill="currentColor" aria-hidden="true">
          <rect x="3" y="11" width="3.5" height="6" rx="1.25" />
          <rect x="8.25" y="7" width="3.5" height="10" rx="1.25" />
          <rect x="13.5" y="3" width="3.5" height="14" rx="1.25" />
        </svg>
      </span>
      FlowState
    </span>
  );
}
