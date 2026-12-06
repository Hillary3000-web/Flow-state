import { createElement } from 'react';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import toast from 'react-hot-toast';
import { errorMessage, focusAPI } from '../api';
import AnimatedEmoji from '../components/ui/AnimatedEmoji';
import { keys } from '../api/queries';
import { remainingSeconds } from '../lib/focusTimer';
import { queryClient } from '../lib/queryClient';

export { formatClock, remainingSeconds } from '../lib/focusTimer';

const IDLE = { sessionId: null, status: 'idle', endsAt: 0, pausedRemaining: null };

/**
 * The active focus session. It lives outside the Focus page (and in localStorage)
 * so leaving the page or reloading neither loses the timer nor leaves the server
 * session unfinished.
 */
const useFocusStore = create(
  persist(
    (set, get) => ({
      minutes: 25,
      ...IDLE,

      setMinutes: (minutes) => {
        if (get().status === 'idle') set({ minutes });
      },

      start: async () => {
        if (get().status !== 'idle') return;
        const { minutes } = get();
        const session = await focusAPI.start({ target_minutes: minutes, session_type: 'pomodoro' });
        set({ sessionId: session.id, status: 'running', endsAt: Date.now() + minutes * 60_000, pausedRemaining: null });
      },

      pause: () => {
        const state = get();
        if (state.status === 'running') set({ status: 'paused', pausedRemaining: remainingSeconds(state) });
      },

      resume: () => {
        const state = get();
        if (state.status === 'paused') {
          set({ status: 'running', endsAt: Date.now() + state.pausedRemaining * 1000, pausedRemaining: null });
        }
      },

      restart: () => {
        const state = get();
        if (state.status !== 'idle') {
          set({ status: 'running', endsAt: Date.now() + state.minutes * 60_000, pausedRemaining: null });
        }
      },

      /** Ends the session and records it. Safe to call more than once. */
      finish: async (completed, { quiet = false } = {}) => {
        const state = get();
        if (state.status === 'idle') return;
        set(IDLE); // clear first so a second tick can't finish the same session twice
        if (!state.sessionId) return;

        const total = state.minutes * 60;
        const focused = completed ? total : total - remainingSeconds(state);
        try {
          await focusAPI.finish(state.sessionId, {
            duration_seconds: Math.max(0, focused),
            is_completed: completed,
          });
          queryClient.invalidateQueries({ queryKey: keys.focusStats });
          queryClient.invalidateQueries({ queryKey: ['analytics'] });
          if (quiet) return;
          if (completed) {
            toast.success(`Session complete: ${state.minutes} minutes of focus`, {
              icon: createElement(AnimatedEmoji, { name: 'party', size: 28 }),
              duration: 5000,
            });
          } else {
            toast.success('Session saved');
          }
          if (completed && 'Notification' in window && Notification.permission === 'granted') {
            new Notification('Focus session complete', { body: `You focused for ${state.minutes} minutes.` });
          }
        } catch (err) {
          if (!quiet) toast.error(errorMessage(err, 'Could not save the session'));
        }
      },

      /** Forget the session locally without saving (used on sign-out). */
      reset: () => set(IDLE),
    }),
    {
      name: 'flowstate-focus',
      partialize: ({ minutes, sessionId, status, endsAt, pausedRemaining }) => ({
        minutes,
        sessionId,
        status,
        endsAt,
        pausedRemaining,
      }),
    },
  ),
);

export default useFocusStore;
