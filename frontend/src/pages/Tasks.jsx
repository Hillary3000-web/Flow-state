import { useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { LuInbox, LuPlus } from 'react-icons/lu';
import { errorMessage } from '../api';
import { useCreateTask, useTasks } from '../api/queries';
import TaskRow from '../components/tasks/TaskRow';
import useKeptTasks, { listedAsDone, listedAsOpen } from '../hooks/useKeptTasks';
import { Button, Card, EmptyState, Input, PageHeader, SegmentedControl, Select, Skeleton } from '../components/ui';
import { PRIORITIES } from '../lib/tasks';

const FILTERS = [
  { value: 'open', label: 'Open' },
  { value: 'done', label: 'Completed' },
  { value: 'all', label: 'All' },
];

const BLANK = { title: '', priority: 'P3', due_date: '' };

// Open tasks: overdue and soonest-due first, then by priority, undated last.
// Tasks ticked or unticked on screen (kept) sort as before, so they stay where they were.
function sortTasks(tasks, kept) {
  const finished = (t) => listedAsDone(t, kept);
  return [...tasks].sort((a, b) => {
    if (finished(a) !== finished(b)) return finished(a) ? 1 : -1;
    if (a.due_date && b.due_date && a.due_date !== b.due_date) return a.due_date < b.due_date ? -1 : 1;
    if (!!a.due_date !== !!b.due_date) return a.due_date ? -1 : 1;
    return (a.priority || 'P3').localeCompare(b.priority || 'P3');
  });
}

function NewTaskForm() {
  const [form, setForm] = useState(BLANK);
  const create = useCreateTask();

  const submit = (e) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    create.mutate(
      { title: form.title.trim(), priority: form.priority, due_date: form.due_date || null },
      {
        onSuccess: () => setForm(BLANK),
        onError: (err) => toast.error(errorMessage(err, 'Could not create the task')),
      },
    );
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-2 border-b border-line p-4 sm:flex-row">
      <Input
        value={form.title}
        onChange={(e) => setForm({ ...form, title: e.target.value })}
        placeholder="Add a task…"
        aria-label="New task title"
        className="flex-1"
      />
      <div className="flex gap-2">
        <Select
          value={form.priority}
          onChange={(e) => setForm({ ...form, priority: e.target.value })}
          aria-label="Priority"
          className="sm:w-32"
        >
          {PRIORITIES.map((p) => (
            <option key={p.value} value={p.value}>
              {p.label}
            </option>
          ))}
        </Select>
        <Input
          type="date"
          value={form.due_date}
          onChange={(e) => setForm({ ...form, due_date: e.target.value })}
          aria-label="Due date"
          className="sm:w-40"
        />
        <Button type="submit" loading={create.isPending} disabled={!form.title.trim()} aria-label="Add task">
          <LuPlus size={16} />
          <span className="hidden sm:inline">Add</span>
        </Button>
      </div>
    </form>
  );
}

export default function Tasks() {
  const [filter, setFilterState] = useState('open');
  const { data: tasks = [], isLoading, isError, refetch } = useTasks();
  const { kept, keep, reset } = useKeptTasks();

  const setFilter = (value) => {
    reset(); // switching views is when ticked tasks move to Completed
    setFilterState(value);
  };

  const visible = useMemo(() => {
    const filtered = tasks.filter((t) => {
      if (filter === 'open') return listedAsOpen(t, kept);
      if (filter === 'done') return listedAsDone(t, kept);
      return true;
    });
    return sortTasks(filtered, kept);
  }, [tasks, filter, kept]);

  const openCount = tasks.filter((t) => t.status !== 'done' && t.status !== 'cancelled').length;

  return (
    <>
      <PageHeader
        title="Tasks"
        description={isLoading ? ' ' : `${openCount} open`}
        action={<SegmentedControl label="Filter tasks" options={FILTERS} value={filter} onChange={setFilter} />}
      />

      <Card className="overflow-hidden">
        <NewTaskForm />

        {isLoading ? (
          <div className="space-y-3 p-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-10" />
            ))}
          </div>
        ) : isError ? (
          <EmptyState
            title="Couldn’t load your tasks"
            description="Check your connection and try again."
            action={
              <Button variant="secondary" size="sm" onClick={() => refetch()}>
                Retry
              </Button>
            }
          />
        ) : visible.length === 0 ? (
          <EmptyState
            icon={LuInbox}
            title={filter === 'done' ? 'Nothing completed yet' : 'You’re all caught up'}
            description={filter === 'done' ? 'Completed tasks will show up here.' : 'Add a task above to get started.'}
          />
        ) : (
          <div className="divide-y divide-line">
            {visible.map((task) => (
              <TaskRow key={task.id} task={task} onToggle={keep} />
            ))}
          </div>
        )}
      </Card>
    </>
  );
}
