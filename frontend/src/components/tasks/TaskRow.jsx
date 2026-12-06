import { useState } from 'react';
import toast from 'react-hot-toast';
import { LuCalendar, LuPencil, LuTrash2 } from 'react-icons/lu';
import { errorMessage } from '../../api';
import { useDeleteTask, useToggleTask, useUpdateTask } from '../../api/queries';
import { formatDue, isOverdue, priorityOf, PRIORITIES, toDateInput } from '../../lib/tasks';
import { Badge, Button, Checkbox, Input, Select } from '../ui';

function TaskEditor({ task, onDone }) {
  const [form, setForm] = useState({
    title: task.title,
    priority: task.priority,
    due_date: toDateInput(task.due_date),
  });
  const update = useUpdateTask();

  const save = (e) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    update.mutate(
      { id: task.id, title: form.title.trim(), priority: form.priority, due_date: form.due_date || null },
      {
        onSuccess: () => {
          toast.success('Task updated');
          onDone();
        },
        onError: (err) => toast.error(errorMessage(err, 'Could not update the task')),
      },
    );
  };

  return (
    <form onSubmit={save} className="space-y-3 bg-subtle px-4 py-3">
      <Input
        value={form.title}
        onChange={(e) => setForm({ ...form, title: e.target.value })}
        aria-label="Task title"
        autoFocus
      />
      <div className="flex flex-wrap items-center gap-2">
        <Select
          value={form.priority}
          onChange={(e) => setForm({ ...form, priority: e.target.value })}
          aria-label="Priority"
          className="w-auto"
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
          className="w-auto"
        />
        <div className="ml-auto flex gap-2">
          <Button type="button" variant="ghost" size="sm" onClick={onDone}>
            Cancel
          </Button>
          <Button type="submit" size="sm" loading={update.isPending}>
            Save
          </Button>
        </div>
      </div>
    </form>
  );
}

/** onToggle(task) is called as the checkbox changes, so a list can keep showing the task. */
export default function TaskRow({ task, editable = true, onToggle: onToggled }) {
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const toggle = useToggleTask();
  const remove = useDeleteTask();

  if (editing) return <TaskEditor task={task} onDone={() => setEditing(false)} />;

  const done = task.status === 'done';
  const overdue = isOverdue(task);
  const priority = priorityOf(task.priority);

  const onToggle = () => {
    onToggled?.(task);
    toggle.mutate(task, {
      onError: (err) => toast.error(errorMessage(err, 'Could not update the task')),
    });
  };

  const onDelete = () =>
    remove.mutate(task.id, {
      onSuccess: () => toast.success('Task deleted'),
      onError: (err) => toast.error(errorMessage(err, 'Could not delete the task')),
    });

  return (
    <div className="group flex items-start gap-3 px-4 py-3 transition-colors hover:bg-subtle">
      <div className="pt-0.5">
        <Checkbox
          checked={done}
          onChange={onToggle}
          disabled={toggle.isPending}
          label={done ? `Reopen “${task.title}”` : `Complete “${task.title}”`}
        />
      </div>

      <div className="min-w-0 flex-1">
        <p className={`text-sm break-words ${done ? 'text-dim line-through' : 'text-fg'}`}>{task.title}</p>
        {(!done && (priority.value === 'P1' || priority.value === 'P2')) || task.due_date ? (
          <div className="mt-1 flex flex-wrap items-center gap-2">
            {!done && (priority.value === 'P1' || priority.value === 'P2') && (
              <Badge tone={priority.tone}>{priority.label}</Badge>
            )}
            {task.due_date && (
              <span className={`inline-flex items-center gap-1 text-xs ${overdue ? 'text-danger' : 'text-muted'}`}>
                <LuCalendar size={12} />
                {formatDue(task.due_date)}
                {overdue && ' · Overdue'}
              </span>
            )}
          </div>
        ) : null}
      </div>

      {editable && (
        <div className="flex shrink-0 items-center gap-1 md:opacity-0 md:transition-opacity md:group-focus-within:opacity-100 md:group-hover:opacity-100">
          {confirmDelete ? (
            <>
              <Button size="sm" variant="danger" onClick={onDelete} loading={remove.isPending}>
                Delete
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setConfirmDelete(false)}>
                Cancel
              </Button>
            </>
          ) : (
            <>
              <Button size="icon" variant="ghost" onClick={() => setEditing(true)} aria-label="Edit task">
                <LuPencil size={15} />
              </Button>
              <Button size="icon" variant="ghost" onClick={() => setConfirmDelete(true)} aria-label="Delete task">
                <LuTrash2 size={15} />
              </Button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
