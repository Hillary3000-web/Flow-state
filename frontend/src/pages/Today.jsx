import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { LuArrowRight, LuCircleCheck, LuRepeat, LuTimer } from 'react-icons/lu';
import { useFocusStats, useHabits, useTasks } from '../api/queries';
import HabitRow from '../components/habits/HabitRow';
import TaskRow from '../components/tasks/TaskRow';
import useKeptTasks, { isOpenOrKept } from '../hooks/useKeptTasks';
import { Card, CardHeader, EmptyState, LoadError, PageHeader, Skeleton, Stat } from '../components/ui';
import { formatDue, isOverdue } from '../lib/tasks';
import useAuthStore from '../stores/authStore';

const MAX_TASKS = 6;

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

/** Overdue first, then due today/tomorrow, then the highest-priority undated work.
 * Tasks ticked on this page (kept) stay in the list until you leave it. */
function pickUpNext(tasks, kept) {
  const open = tasks.filter((t) => isOpenOrKept(t, kept));
  const rank = (t) => {
    // Ranked as if open, so a task ticked on this page doesn't jump.
    if (isOverdue({ ...t, status: 'todo' })) return 0;
    const due = formatDue(t.due_date);
    if (due === 'Today') return 1;
    if (due === 'Tomorrow') return 2;
    return 3;
  };
  return open
    .sort((a, b) => rank(a) - rank(b) || (a.priority || 'P3').localeCompare(b.priority || 'P3'))
    .slice(0, MAX_TASKS);
}

function SectionLink({ to, children }) {
  return (
    <Link to={to} className="inline-flex items-center gap-1 text-[13px] font-medium text-brand-text hover:underline">
      {children} <LuArrowRight size={14} />
    </Link>
  );
}

export default function Today() {
  const user = useAuthStore((s) => s.user);
  const tasks = useTasks();
  const habits = useHabits();
  const focus = useFocusStats();

  const allTasks = useMemo(() => tasks.data ?? [], [tasks.data]);
  const { kept, keep } = useKeptTasks();
  const upNext = useMemo(() => pickUpNext(allTasks, kept), [allTasks, kept]);
  const dueToday = allTasks.filter((t) => t.status !== 'done' && (isOverdue(t) || formatDue(t.due_date) === 'Today')).length;
  const habitList = habits.data ?? [];
  const habitsDone = habitList.filter((h) => h.checked_today).length;

  const statValue = (query, value) => (query.isLoading || query.isError ? '–' : value);
  const firstName = (user?.full_name || '').split(' ')[0];
  const date = new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });

  return (
    <>
      <PageHeader title={firstName ? `${greeting()}, ${firstName}` : greeting()} description={date} />

      <div className="mb-6 grid grid-cols-3 gap-3">
        <Stat label="Due today" value={statValue(tasks, dueToday)} />
        <Stat label="Habits done" value={statValue(habits, `${habitsDone}/${habitList.length}`)} />
        <Stat label="Focus today" value={statValue(focus, `${focus.data?.today?.total_minutes ?? 0}m`)} />
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="overflow-hidden lg:col-span-3">
          <CardHeader title="Up next" action={<SectionLink to="/tasks">All tasks</SectionLink>} />
          {tasks.isLoading ? (
            <div className="space-y-3 p-4">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-10" />
              ))}
            </div>
          ) : tasks.isError ? (
            <LoadError what="your tasks" onRetry={() => tasks.refetch()} />
          ) : upNext.length === 0 ? (
            <EmptyState
              icon={LuCircleCheck}
              title="Nothing on your plate"
              description="Press Ctrl K (⌘K on Mac) to add a task."
            />
          ) : (
            <div className="divide-y divide-line">
              {upNext.map((task) => (
                <TaskRow key={task.id} task={task} onComplete={keep} />
              ))}
            </div>
          )}
        </Card>

        <div className="space-y-6 lg:col-span-2">
          <Card className="overflow-hidden">
            <CardHeader title="Habits" action={<SectionLink to="/habits">Manage</SectionLink>} />
            {habits.isLoading ? (
              <div className="space-y-3 p-4">
                <Skeleton className="h-10" />
                <Skeleton className="h-10" />
              </div>
            ) : habits.isError ? (
              <LoadError what="your habits" onRetry={() => habits.refetch()} />
            ) : habitList.length === 0 ? (
              <EmptyState
                icon={LuRepeat}
                title="No habits yet"
                action={<SectionLink to="/habits">Add your first habit</SectionLink>}
              />
            ) : (
              <div className="divide-y divide-line">
                {habitList.map((habit) => (
                  <HabitRow key={habit.id} habit={habit} showHistory={false} deletable={false} />
                ))}
              </div>
            )}
          </Card>

          <Card className="flex items-center gap-4 p-5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-subtle text-brand-text">
              <LuTimer size={20} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-fg">Ready to focus?</p>
              <p className="text-[13px] text-muted">
                {focus.data?.current_streak_days
                  ? `${focus.data.current_streak_days}-day focus streak`
                  : 'Start a 25-minute session.'}
              </p>
            </div>
            <SectionLink to="/focus">Start</SectionLink>
          </Card>
        </div>
      </div>
    </>
  );
}
