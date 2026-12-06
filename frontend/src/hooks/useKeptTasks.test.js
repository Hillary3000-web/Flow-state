import { describe, expect, it } from 'vitest';
import { listedAsDone, listedAsOpen } from './useKeptTasks';

const none = new Map();

describe('listedAsOpen', () => {
  it('lists open tasks', () => {
    expect(listedAsOpen({ id: 'a', status: 'todo' }, none)).toBe(true);
  });

  it('leaves out completed and cancelled tasks', () => {
    expect(listedAsOpen({ id: 'a', status: 'done' }, none)).toBe(false);
    expect(listedAsOpen({ id: 'a', status: 'cancelled' }, none)).toBe(false);
  });

  it('keeps listing a task ticked on screen', () => {
    expect(listedAsOpen({ id: 'a', status: 'done' }, new Map([['a', false]]))).toBe(true);
    expect(listedAsOpen({ id: 'b', status: 'done' }, new Map([['a', false]]))).toBe(false);
  });
});

describe('listedAsDone', () => {
  it('follows the status of tasks not changed on screen', () => {
    expect(listedAsDone({ id: 'a', status: 'done' }, none)).toBe(true);
    expect(listedAsDone({ id: 'a', status: 'todo' }, none)).toBe(false);
  });

  it('keeps listing a task unticked on screen as completed', () => {
    expect(listedAsDone({ id: 'a', status: 'todo' }, new Map([['a', true]]))).toBe(true);
  });
});
