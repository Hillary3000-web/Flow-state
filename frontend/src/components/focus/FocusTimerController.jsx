import { useEffect } from 'react';
import useFocusStore, { formatClock, remainingSeconds } from '../../stores/focusStore';

const TIMER_TITLE = / · Focus$/;

/**
 * Mounted once in the app shell: completes the running session when its time is up,
 * whichever page is open, and shows the countdown in the tab title.
 */
export default function FocusTimerController() {
  const status = useFocusStore((s) => s.status);

  useEffect(() => {
    if (status !== 'running') return undefined;
    let baseTitle = document.title;

    const tick = () => {
      const state = useFocusStore.getState();
      const left = remainingSeconds(state);
      if (!TIMER_TITLE.test(document.title)) baseTitle = document.title; // the page changed it
      document.title = `${formatClock(left)} · Focus`;
      if (left === 0) state.finish(true);
    };

    tick(); // also completes a session that ran out while the app was closed
    const id = setInterval(tick, 1000);
    return () => {
      clearInterval(id);
      document.title = baseTitle;
    };
  }, [status]);

  return null;
}
