/** The browser's IANA timezone, e.g. "Africa/Lagos". The API uses it for "today" and per-day totals. */
export function browserTimeZone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}
