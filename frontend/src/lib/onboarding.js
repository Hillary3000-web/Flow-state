import { authAPI } from '../api';
import useAuthStore from '../stores/authStore';

/* Whether an account has seen the product tour (see components/OnboardingTour). */

const seenKey = (userId) => `flowstate:tour-seen:${userId}`;

/** The account's preferences as an object (the API returns a JSON object; be lenient). */
export function preferencesOf(user) {
  const prefs = user?.preferences;
  if (prefs && typeof prefs === 'object' && !Array.isArray(prefs)) return prefs;
  if (typeof prefs === 'string') {
    try {
      const parsed = JSON.parse(prefs);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed;
    } catch {
      // fall through
    }
  }
  return {};
}

/** Whether this account still needs to see the tour. */
export const needsTour = (user) =>
  !!user?.id && !preferencesOf(user).tour_completed && !localStorage.getItem(seenKey(user.id));

/** Records that this account has seen the tour: on this device, then on the account. */
export async function markSeen(userId) {
  localStorage.setItem(seenKey(userId), '1');
  const current = useAuthStore.getState().user;
  if (current?.id !== userId) return;
  try {
    const updated = await authAPI.updateMe({
      preferences: { ...preferencesOf(current), tour_completed: true },
    });
    if (updated) useAuthStore.setState({ user: updated });
  } catch {
    // Saved on this device; other devices will show the tour once more.
  }
}
