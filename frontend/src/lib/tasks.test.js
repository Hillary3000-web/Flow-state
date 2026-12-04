import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { formatDue, isOverdue, priorityOf, toDateInput } from './tasks';

describe('task helpers', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 5, 15, 9, 30)); // 15 June 2026, local time
  });
  afterEach(() => vi.useRealTimers());

  it('reads due dates as calendar dates, whatever the timezone', () => {
    expect(formatDue('2026-06-15T00:00:00Z')).toBe('Today');
    expect(formatDue('2026-06-16T00:00:00Z')).toBe('Tomorrow');
    expect(formatDue('2026-06-14T00:00:00Z')).toBe('Yesterday');
    expect(formatDue(null)).toBeNull();
  });

  it('flags open tasks due before today as overdue', () => {
    expect(isOverdue({ status: 'todo', due_date: '2026-06-14T00:00:00Z' })).toBe(true);
    expect(isOverdue({ status: 'todo', due_date: '2026-06-15T00:00:00Z' })).toBe(false);
    expect(isOverdue({ status: 'done', due_date: '2026-06-01T00:00:00Z' })).toBe(false);
    expect(isOverdue({ status: 'todo', due_date: null })).toBeFalsy();
  });

  it('falls back to medium priority', () => {
    expect(priorityOf('P1').label).toBe('Urgent');
    expect(priorityOf(undefined).value).toBe('P3');
  });

  it('formats date inputs', () => {
    expect(toDateInput('2026-06-15T00:00:00Z')).toBe('2026-06-15');
    expect(toDateInput(null)).toBe('');
  });
});
