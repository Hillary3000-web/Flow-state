/** Seconds left on a focus timer. Measured against the clock, so it stays right across navigation and reloads. */
export function remainingSeconds(state, now = Date.now()) {
  if (state.status === 'running') return Math.max(0, Math.round((state.endsAt - now) / 1000));
  if (state.status === 'paused') return state.pausedRemaining ?? state.minutes * 60;
  return state.minutes * 60;
}

/** 90 -> "01:30" */
export function formatClock(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
