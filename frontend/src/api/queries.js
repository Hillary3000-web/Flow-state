import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchAllPages } from '../lib/pagination';
import { analyticsAPI, focusAPI, habitsAPI, tasksAPI } from './index';

export const keys = {
  tasks: (status) => ['tasks', status ?? 'all'],
  habits: ['habits'],
  focusStats: ['focus', 'stats'],
  overview: ['analytics', 'overview'],
  trends: (days) => ['analytics', 'trends', days],
};

const asArray = (value) => (Array.isArray(value) ? value : []);

/* ─── Tasks ─────────────────────────────────────────── */

const TASK_PAGE_SIZE = 200; // the API's maximum page size

const listAllTasks = (params) =>
  fetchAllPages((offset, limit) => tasksAPI.list({ ...params, limit, offset }), TASK_PAGE_SIZE);

/** One-off tasks only; recurring tasks are shown as habits. */
export function useTasks(status) {
  return useQuery({
    queryKey: keys.tasks(status),
    queryFn: () => listAllTasks({ is_recurring: false, ...(status && status !== 'all' ? { status } : {}) }),
  });
}

function useInvalidate() {
  const qc = useQueryClient();
  return (...prefixes) => prefixes.forEach((queryKey) => qc.invalidateQueries({ queryKey }));
}

export function useCreateTask() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: tasksAPI.create,
    onSuccess: () => invalidate(['tasks'], ['analytics']),
  });
}

export function useQuickCapture() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: tasksAPI.quickCapture,
    onSuccess: () => invalidate(['tasks'], ['analytics']),
  });
}

export function useUpdateTask() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ id, ...data }) => tasksAPI.update(id, data),
    onSuccess: () => invalidate(['tasks'], ['analytics']),
  });
}

/** Marks a task done, or reopens it if it is already done. */
export function useToggleTask() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (task) =>
      task.status === 'done'
        ? tasksAPI.update(task.id, { status: 'todo' })
        : tasksAPI.complete(task.id),
    onSuccess: () => invalidate(['tasks'], ['analytics']),
  });
}

export function useDeleteTask() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: tasksAPI.remove,
    onSuccess: () => invalidate(['tasks'], ['analytics']),
  });
}

/* ─── Habits ────────────────────────────────────────── */

export function useHabits() {
  return useQuery({ queryKey: keys.habits, queryFn: () => habitsAPI.list().then(asArray) });
}

export function useCreateHabit() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (title) => habitsAPI.create({ title, recurrence_rule: 'DAILY' }),
    onSuccess: () => invalidate(keys.habits),
  });
}

export function useDeleteHabit() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: habitsAPI.remove,
    onSuccess: () => invalidate(keys.habits),
  });
}

/** Toggles today's check-in, updating the list optimistically. */
export function useToggleHabit() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) => habitsAPI.toggleToday(id),
    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey: keys.habits });
      const previous = qc.getQueryData(keys.habits);
      qc.setQueryData(keys.habits, (list = []) =>
        list.map((h) => {
          if (h.id !== id) return h;
          const checked = !h.checked_today;
          const days = [...(h.completed_days_7d ?? Array(7).fill(false))];
          days[days.length - 1] = checked;
          return {
            ...h,
            checked_today: checked,
            current_streak: Math.max(0, (h.current_streak ?? 0) + (checked ? 1 : -1)),
            completed_days_7d: days,
          };
        }),
      );
      return { previous };
    },
    onError: (_err, _id, ctx) => qc.setQueryData(keys.habits, ctx?.previous),
    onSettled: () => qc.invalidateQueries({ queryKey: keys.habits }),
  });
}

/* ─── Focus & analytics ─────────────────────────────── */

export function useFocusStats() {
  return useQuery({ queryKey: keys.focusStats, queryFn: focusAPI.stats });
}

export function useOverview() {
  return useQuery({ queryKey: keys.overview, queryFn: analyticsAPI.overview });
}

export function useTrends(days) {
  return useQuery({
    queryKey: keys.trends(days),
    queryFn: () => analyticsAPI.trends(days).then(asArray),
  });
}
