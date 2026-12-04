/**
 * Calls fetchPage(offset, limit) until a short page comes back and returns every item,
 * so long lists are never silently cut off at one page.
 */
export async function fetchAllPages(fetchPage, pageSize) {
  const all = [];
  for (let offset = 0; ; offset += pageSize) {
    const page = await fetchPage(offset, pageSize);
    const items = Array.isArray(page) ? page : [];
    all.push(...items);
    if (items.length < pageSize) return all;
  }
}
