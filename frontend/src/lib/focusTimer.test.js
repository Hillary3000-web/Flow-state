import { describe, expect, it } from 'vitest';
import { formatClock, remainingSeconds } from './focusTimer';

describe('remainingSeconds', () => {
  const now = 1_000_000;

  it('counts down against the clock while running', () => {
    expect(remainingSeconds({ status: 'running', endsAt: now + 90_000, minutes: 25 }, now)).toBe(90);
  });

  it('never goes below zero, e.g. after the app was closed past the end', () => {
    expect(remainingSeconds({ status: 'running', endsAt: now - 60_000, minutes: 25 }, now)).toBe(0);
  });

  it('holds the paused value', () => {
    expect(remainingSeconds({ status: 'paused', pausedRemaining: 300, minutes: 25 }, now)).toBe(300);
  });

  it('shows the full length when idle', () => {
    expect(remainingSeconds({ status: 'idle', minutes: 45 }, now)).toBe(45 * 60);
  });
});

describe('formatClock', () => {
  it('pads minutes and seconds', () => {
    expect(formatClock(0)).toBe('00:00');
    expect(formatClock(90)).toBe('01:30');
    expect(formatClock(60 * 60)).toBe('60:00');
  });
});
