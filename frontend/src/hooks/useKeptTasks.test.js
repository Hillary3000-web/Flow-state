import { describe, expect, it } from 'vitest';
import { isOpenOrKept } from './useKeptTasks';

describe('isOpenOrKept', () => {
  const none = new Set();

  it('shows open tasks', () => {
    expect(isOpenOrKept({ id: 'a', status: 'todo' }, none)).toBe(true);
  });

  it('hides completed and cancelled tasks', () => {
    expect(isOpenOrKept({ id: 'a', status: 'done' }, none)).toBe(false);
    expect(isOpenOrKept({ id: 'a', status: 'cancelled' }, none)).toBe(false);
  });

  it('keeps showing a task completed on screen', () => {
    expect(isOpenOrKept({ id: 'a', status: 'done' }, new Set(['a']))).toBe(true);
    expect(isOpenOrKept({ id: 'b', status: 'done' }, new Set(['a']))).toBe(false);
  });
});
