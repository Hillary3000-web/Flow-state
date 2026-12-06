import { useEffect } from 'react';
import { markSeen, needsTour } from '../lib/onboarding';
import useAuthStore from '../stores/authStore';

/**
 * Starts the product tour once for each account, the first time it opens the app.
 * Whether it has been seen is saved to the account (so other devices skip it) and
 * to this device (in case that request fails). Closing the tour, finished or
 * skipped, counts as seen; leaving the app (e.g. signing out) mid-tour doesn't.
 */
export default function OnboardingTour() {
  const user = useAuthStore((s) => s.user);
  const userId = user?.id;
  const pending = needsTour(user);

  useEffect(() => {
    if (!pending) return undefined;
    let tour;
    let cancelled = false;
    let closed = false;

    // Let the page finish rendering so the spotlight lands on laid-out elements.
    const timer = setTimeout(() => {
      import('../lib/tour')
        .then(({ startTour }) => {
          if (cancelled) return;
          tour = startTour({
            onFinish: () => {
              closed = true;
              if (!cancelled) markSeen(userId);
            },
          });
        })
        .catch(() => {}); // couldn't load it; the next visit tries again
    }, 700);

    return () => {
      cancelled = true;
      clearTimeout(timer);
      if (tour && !closed) tour.destroy();
    };
  }, [userId, pending]);

  return null;
}
