import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { LuArrowRight, LuChartColumn, LuListChecks, LuRepeat, LuTimer } from 'react-icons/lu';
import { Logo } from '../components/ui';

const FEATURES = [
  {
    icon: LuListChecks,
    title: 'Tasks',
    body: 'Capture anything in a second with Ctrl K. Today shows what’s overdue and due next, so you always know what to do now.',
  },
  {
    icon: LuRepeat,
    title: 'Habits',
    body: 'Check off daily habits and watch your streaks grow. A simple 7-day view keeps you honest.',
  },
  {
    icon: LuTimer,
    title: 'Focus',
    body: 'Run timed focus sessions. Every minute counts toward your daily total and focus streak.',
  },
  {
    icon: LuChartColumn,
    title: 'Analytics',
    body: 'See tasks completed and time focused per day over the last week, month, or quarter.',
  },
];

/** Static illustration of the Today screen, built from the app's own styles. */
function ProductPreview() {
  const tasks = [
    { title: 'Finish the quarterly report', meta: 'Today', done: false },
    { title: 'Reply to design review comments', meta: 'Tomorrow', done: false },
    { title: 'Book dentist appointment', meta: 'Fri', done: true },
  ];
  const habits = [
    { title: 'Read 20 minutes', streak: 12, done: true },
    { title: 'Walk 8,000 steps', streak: 5, done: false },
  ];
  const Box = ({ done }) => (
    <span
      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
        done ? 'border-brand bg-brand' : 'border-line-strong'
      }`}
    >
      {done && (
        <svg viewBox="0 0 16 16" className="h-3 w-3" fill="none" stroke="white" strokeWidth="2.5">
          <path d="M3.5 8.5l3 3 6-7" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
    </span>
  );

  return (
    <div aria-hidden="true" className="rounded-2xl border border-line bg-subtle p-2 shadow-sm">
      <div className="grid gap-2 rounded-xl border border-line bg-canvas p-4 sm:grid-cols-5">
        <div className="rounded-lg border border-line bg-surface sm:col-span-3">
          <p className="border-b border-line px-4 py-3 text-xs font-semibold text-fg">Up next</p>
          {tasks.map((t) => (
            <div key={t.title} className="flex items-center gap-3 border-b border-line px-4 py-2.5 last:border-0">
              <Box done={t.done} />
              <span className={`flex-1 truncate text-xs ${t.done ? 'text-dim line-through' : 'text-fg'}`}>{t.title}</span>
              <span className="text-[11px] text-muted">{t.meta}</span>
            </div>
          ))}
        </div>
        <div className="rounded-lg border border-line bg-surface sm:col-span-2">
          <p className="border-b border-line px-4 py-3 text-xs font-semibold text-fg">Habits</p>
          {habits.map((h) => (
            <div key={h.title} className="flex items-center gap-3 border-b border-line px-4 py-2.5 last:border-0">
              <Box done={h.done} />
              <span className="flex-1 truncate text-xs text-fg">{h.title}</span>
              <span className="text-[11px] text-muted">{h.streak}d</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function LandingPage() {
  return (
    <div className="min-h-dvh bg-canvas">
      <Helmet>
        <title>FlowState · Tasks, habits and focus in one place</title>
        <meta
          name="description"
          content="FlowState brings your tasks, daily habits and focus sessions into one calm, simple app."
        />
      </Helmet>

      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Logo />
          <nav className="flex items-center gap-2">
            <Link to="/login" className="rounded-lg px-3 py-2 text-sm font-medium text-fg-2 hover:bg-hover hover:text-fg">
              Sign in
            </Link>
            <Link
              to="/register"
              className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-on-brand hover:bg-brand-hover"
            >
              Get started
            </Link>
          </nav>
        </div>
      </header>

      <main>
        <section className="mx-auto max-w-6xl px-4 pt-16 pb-20 sm:px-6 md:pt-24">
          <div className="mx-auto max-w-2xl text-center">
            <h1 className="text-4xl font-semibold tracking-tight text-fg sm:text-5xl">
              Do the work that matters, every day.
            </h1>
            <p className="mt-5 text-lg text-muted">
              FlowState brings your tasks, daily habits and focus sessions into one calm, simple app, so you
              spend less time planning and more time doing.
            </p>
            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
              <Link
                to="/register"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-brand px-5 text-[15px] font-medium text-on-brand hover:bg-brand-hover"
              >
                Create a free account <LuArrowRight size={16} />
              </Link>
              <Link
                to="/login"
                className="inline-flex h-11 items-center justify-center rounded-lg border border-line-strong bg-surface px-5 text-[15px] font-medium text-fg hover:bg-hover"
              >
                Sign in
              </Link>
            </div>
          </div>

          <div className="mx-auto mt-16 max-w-4xl">
            <ProductPreview />
          </div>
        </section>

        <section className="border-t border-line bg-surface">
          <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
            <h2 className="text-2xl font-semibold tracking-tight text-fg">Everything you need. Nothing you don’t.</h2>
            <p className="mt-2 max-w-xl text-muted">Four tools that work together, built for daily use.</p>
            <div className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
              {FEATURES.map(({ icon: Icon, title, body }) => (
                <div key={title}>
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-subtle text-brand-text">
                    <Icon size={18} />
                  </div>
                  <h3 className="mt-4 text-[15px] font-semibold text-fg">{title}</h3>
                  <p className="mt-1.5 text-sm text-muted">{body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 py-8 text-sm text-muted sm:flex-row sm:px-6">
          <Logo className="text-sm" />
          <p>Designed and built by Hillary Chukwuma Prince</p>
        </div>
      </footer>
    </div>
  );
}
