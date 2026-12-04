import { describe, expect, it, vi } from 'vitest';
import { fetchAllPages } from './pagination';

const makePages = (total) => (offset, limit) =>
  Promise.resolve(Array.from({ length: Math.max(0, Math.min(limit, total - offset)) }, (_, i) => offset + i));

describe('fetchAllPages', () => {
  it('keeps fetching past the first page', async () => {
    const fetchPage = vi.fn(makePages(450));
    const items = await fetchAllPages(fetchPage, 200);
    expect(items).toHaveLength(450);
    expect(fetchPage.mock.calls.map(([offset]) => offset)).toEqual([0, 200, 400]);
  });

  it('makes one extra call when the total is an exact multiple of the page size', async () => {
    const fetchPage = vi.fn(makePages(400));
    expect(await fetchAllPages(fetchPage, 200)).toHaveLength(400);
    expect(fetchPage).toHaveBeenCalledTimes(3);
  });

  it('treats a non-array response as empty', async () => {
    expect(await fetchAllPages(() => Promise.resolve(null), 200)).toEqual([]);
  });
});
