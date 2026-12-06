import { useCallback, useState } from 'react';

/**
 * Remembers tasks ticked or unticked while a list is on screen, with whether each
 * was done before, so the list keeps showing them where they were instead of
 * dropping them the moment the checkbox changes. A mis-tap can then be undone by
 * clicking again. Forgotten on reset() or when the page unmounts.
 */
export default function useKeptTasks() {
  const [kept, setKept] = useState(() => new Map());
  const keep = useCallback(
    (task) => setKept((prev) => (prev.has(task.id) ? prev : new Map(prev).set(task.id, task.status === 'done'))),
    [],
  );
  const reset = useCallback(() => setKept((prev) => (prev.size ? new Map() : prev)), []);
  return { kept, keep, reset };
}

/** Whether to treat the task as done when choosing where it's listed: as it was when first ticked on screen. */
export const listedAsDone = (task, kept) => (kept.has(task.id) ? kept.get(task.id) : task.status === 'done');

/** Belongs in a list of open tasks: not done or cancelled, or kept there after being ticked on screen. */
export const listedAsOpen = (task, kept) =>
  kept.has(task.id) ? !kept.get(task.id) : task.status !== 'done' && task.status !== 'cancelled';
