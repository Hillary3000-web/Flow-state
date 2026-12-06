import { useEffect } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LuChartColumn,
  LuHouse,
  LuListChecks,
  LuLogOut,
  LuPlus,
  LuRepeat,
  LuSettings,
  LuTimer,
} from 'react-icons/lu';
import useAuthStore from '../../stores/authStore';
import useFocusStore from '../../stores/focusStore';
import FocusTimerController from '../focus/FocusTimerController';
import OnboardingTour from '../OnboardingTour';
import { InstallBanner } from '../InstallApp';
import useUIStore from '../../stores/uiStore';
import { Button, Logo } from '../ui';

const NAV = [
  { to: '/today', label: 'Today', icon: LuHouse },
  { to: '/tasks', label: 'Tasks', icon: LuListChecks },
  { to: '/habits', label: 'Habits', icon: LuRepeat },
  { to: '/focus', label: 'Focus', icon: LuTimer },
  { to: '/analytics', label: 'Analytics', icon: LuChartColumn },
];

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);

// data-tour marks what the product tour points at (see lib/tour.js).
const tourId = (to) => (to === '/settings' ? 'settings' : `nav-${to.slice(1)}`);

function SidebarLink({ to, label, icon: Icon }) {
  return (
    <NavLink
      to={to}
      data-tour={tourId(to)}
      className={({ isActive }) =>
        `flex h-9 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors ${
          isActive ? 'bg-hover text-fg' : 'text-muted hover:bg-hover hover:text-fg'
        }`
      }
    >
      <Icon size={17} />
      {label}
    </NavLink>
  );
}

export default function AppLayout() {
  const navigate = useNavigate();
  const { user, fetchUser, logout } = useAuthStore();
  const openQuickCapture = useUIStore((s) => s.openQuickCapture);

  useEffect(() => {
    if (!user) fetchUser();
  }, [user, fetchUser]);

  // Ctrl/Cmd + K opens quick capture from anywhere in the app.
  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        useUIStore.getState().toggleQuickCapture();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const signOut = async () => {
    // Save an in-progress focus session while the token is still valid.
    await useFocusStore.getState().finish(false, { quiet: true });
    logout();
    navigate('/login', { replace: true });
  };

  const initials = (user?.full_name || user?.username || '?')
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="min-h-dvh bg-canvas md:flex">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-line bg-surface md:flex">
        <div className="flex h-14 items-center px-5">
          <Logo />
        </div>

        <div className="px-3 pb-2">
          <button
            onClick={openQuickCapture}
            data-tour="add-task"
            className="flex h-9 w-full items-center gap-2 rounded-lg border border-line bg-canvas px-3 text-sm text-muted transition-colors hover:border-line-strong hover:text-fg"
          >
            <LuPlus size={16} />
            <span className="flex-1 text-left">Add task</span>
            <kbd className="rounded border border-line bg-surface px-1.5 text-[11px] font-medium text-dim">
              {isMac ? '⌘K' : 'Ctrl K'}
            </kbd>
          </button>
        </div>

        <nav className="flex-1 space-y-0.5 px-3 py-2" aria-label="Main">
          {NAV.map((item) => (
            <SidebarLink key={item.to} {...item} />
          ))}
        </nav>

        <div className="space-y-0.5 border-t border-line px-3 py-3">
          <SidebarLink to="/settings" label="Settings" icon={LuSettings} />
          <div className="flex items-center gap-3 px-3 pt-2">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-subtle text-[11px] font-semibold text-fg-2">
              {initials}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-fg">{user?.full_name || user?.username || ' '}</p>
              <p className="truncate text-xs text-muted">{user?.email || ' '}</p>
            </div>
            <button
              onClick={signOut}
              aria-label="Sign out"
              title="Sign out"
              className="rounded-md p-1.5 text-muted transition-colors hover:bg-hover hover:text-fg"
            >
              <LuLogOut size={16} />
            </button>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile top bar */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-surface/95 px-4 backdrop-blur md:hidden">
          <Logo />
          <div className="flex items-center gap-1">
            <Button size="icon" variant="ghost" onClick={openQuickCapture} aria-label="Add task" data-tour="add-task">
              <LuPlus size={20} />
            </Button>
            <NavLink
              to="/settings"
              data-tour="settings"
              aria-label="Settings"
              className="flex h-9 w-9 items-center justify-center rounded-lg text-fg-2 hover:bg-hover"
            >
              <LuSettings size={19} />
            </NavLink>
          </div>
        </header>

        <main className="mx-auto w-full max-w-5xl flex-1 px-4 pt-6 pb-28 md:px-8 md:pt-10 md:pb-12">
          <InstallBanner />
          <Outlet />
          <FocusTimerController />
          <OnboardingTour />
        </main>
      </div>

      {/* Mobile bottom navigation */}
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        {NAV.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            data-tour={tourId(to)}
            className={({ isActive }) =>
              `flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium ${
                isActive ? 'text-brand-text' : 'text-muted'
              }`
            }
          >
            <Icon size={20} />
            {label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
