import { useCallback, useState } from 'react';

/**
 * Remembers tasks completed while a list is on screen, so a list of open tasks
 * can keep showing them (ticked) instead of dropping them the moment they're
 * ticked. A mis-tap can then be undone by unticking. Forgotten on reset() or
 * when the page unmounts.
 */
export default function useKeptTasks() {
  const [kept, setKept] = useState(() => new Set());
  const keep = useCallback((id) => setKept((prev) => (prev.has(id) ? prev : new Set(prev).add(id))), []);
  const reset = useCallback(() => setKept((prev) => (prev.size ? new Set() : prev)), []);
  return { kept, keep, reset };
}

/** Open (not done or cancelled), or completed on screen and being kept. */
export const isOpenOrKept = (task, kept) =>
  (task.status !== 'done' && task.status !== 'cancelled') || kept.has(task.id);
