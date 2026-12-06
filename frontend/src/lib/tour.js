import { driver } from 'driver.js';
import 'driver.js/dist/driver.css';
import './tour.css';

/*
 * The product tour: a spotlight on the real controls, one step at a time.
 * Loaded on demand (see OnboardingTour and Settings), so driver.js isn't part
 * of the main bundle. Elements are marked with data-tour="…" in AppLayout.
 */

const isMac = /Mac|iPhone|iPad/.test(navigator.platform);

/**
 * The on-screen element marked data-tour=name. Desktop and mobile layouts each
 * have their own copy of most controls and hide the other; pick the visible one.
 * Returns undefined when none is visible, and the step then shows centred.
 */
const visible = (name) => () =>
  [...document.querySelectorAll(`[data-tour="${name}"]`)].find((el) => el.getClientRects().length > 0);

function steps() {
  const mobile = window.matchMedia('(max-width: 767px)').matches;
  return [
    {
      popover: {
        title: 'Welcome to FlowState 👋',
        description: 'Tasks, daily habits and focus sessions in one calm place. Here’s a 30-second tour.',
      },
    },
    {
      element: visible('add-task'),
      popover: {
        title: 'Capture tasks fast',
        description: mobile
          ? 'Tap + on any page to add a task.'
          : `Add a task from anywhere: click here or press ${isMac ? '⌘K' : 'Ctrl K'}.`,
      },
    },
    {
      element: visible('nav-today'),
      popover: {
        title: 'Today',
        description: 'Your home screen: what’s overdue, what’s due next, today’s habits and your focus time.',
      },
    },
    {
      element: visible('nav-tasks'),
      popover: {
        title: 'Tasks',
        description: 'Give tasks a priority and a due date. Tick one when it’s done; tick it again if you change your mind.',
      },
    },
    {
      element: visible('nav-habits'),
      popover: {
        title: 'Habits',
        description: 'Check off your daily habits and watch your streak grow 🔥',
      },
    },
    {
      element: visible('nav-focus'),
      popover: {
        title: 'Focus',
        description: 'Start a 15–60 minute focus session. The timer keeps running while you use the rest of the app.',
      },
    },
    {
      element: visible('nav-analytics'),
      popover: {
        title: 'Analytics',
        description: 'See the tasks you completed and the minutes you focused over 7, 30 or 90 days.',
      },
    },
    {
      element: visible('settings'),
      popover: {
        title: 'Settings',
        description: 'Switch between light and dark, edit your profile, or replay this tour any time.',
      },
    },
  ];
}

/** Starts the tour. onFinish runs once when it closes, whether finished or skipped. */
export function startTour({ onFinish } = {}) {
  const tour = driver({
    steps: steps(),
    showProgress: true,
    progressText: '{{current}} of {{total}}',
    nextBtnText: 'Next',
    prevBtnText: 'Back',
    doneBtnText: 'Get started',
    popoverClass: 'fs-tour',
    stagePadding: 6,
    stageRadius: 10,
    smoothScroll: true,
    onDestroyed: () => onFinish?.(),
  });
  tour.drive();
  return tour;
}
