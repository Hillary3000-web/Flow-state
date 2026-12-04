export const PRIORITIES = [
  { value: 'P1', label: 'Urgent', tone: 'danger' },
  { value: 'P2', label: 'High', tone: 'warning' },
  { value: 'P3', label: 'Medium', tone: 'neutral' },
  { value: 'P4', label: 'Low', tone: 'neutral' },
];

export const priorityOf = (value) => PRIORITIES.find((p) => p.value === value) ?? PRIORITIES[2];

const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

// Due dates are calendar dates stored as UTC midnight; read the date part so they
// don't shift by a day in timezones behind UTC.
const dueDay = (iso) => {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return new Date(y, m - 1, d);
};

/** "Today", "Tomorrow", "Yesterday" or a short date such as "Mar 4". */
export function formatDue(iso) {
  if (!iso) return null;
  const due = dueDay(iso);
  const days = Math.round((due - startOfDay(new Date())) / 86_400_000);
  if (days === 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  if (days === -1) return 'Yesterday';
  return due.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    ...(due.getFullYear() !== new Date().getFullYear() ? { year: 'numeric' } : {}),
  });
}

export function isOverdue(task) {
  return task.status !== 'done' && task.due_date && dueDay(task.due_date) < startOfDay(new Date());
}

/** <input type="date"> value (YYYY-MM-DD) from an ISO timestamp. */
export const toDateInput = (iso) => (iso ? iso.slice(0, 10) : '');
