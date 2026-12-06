import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../api', () => ({ authAPI: {} }));
vi.mock('../stores/authStore', () => ({ default: { getState: () => ({}) } }));

const store = new Map();
vi.stubGlobal('localStorage', {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
});

const { needsTour, preferencesOf } = await import('./onboarding');

describe('preferencesOf', () => {
  it('reads an object, a JSON string, or nothing', () => {
    expect(preferencesOf({ preferences: { a: 1 } })).toEqual({ a: 1 });
    expect(preferencesOf({ preferences: '{"a":1}' })).toEqual({ a: 1 });
    expect(preferencesOf({ preferences: null })).toEqual({});
    expect(preferencesOf({ preferences: 'not json' })).toEqual({});
    expect(preferencesOf({ preferences: [1] })).toEqual({});
    expect(preferencesOf(null)).toEqual({});
  });
});

describe('needsTour', () => {
  beforeEach(() => store.clear());

  it('is true for an account that has not seen it', () => {
    expect(needsTour({ id: 'u1', preferences: {} })).toBe(true);
  });

  it('is false once the account records it', () => {
    expect(needsTour({ id: 'u1', preferences: { tour_completed: true } })).toBe(false);
  });

  it('is false once this device records it', () => {
    store.set('flowstate:tour-seen:u1', '1');
    expect(needsTour({ id: 'u1', preferences: {} })).toBe(false);
    expect(needsTour({ id: 'u2', preferences: {} })).toBe(true);
  });

  it('is false while the user is not loaded', () => {
    expect(needsTour(null)).toBe(false);
  });
});
