import { useState } from 'react';
import toast from 'react-hot-toast';
import { LuFlame, LuTrash2 } from 'react-icons/lu';
import { errorMessage } from '../../api';
import { useDeleteHabit, useToggleHabit } from '../../api/queries';
import { Button, Checkbox } from '../ui';
import AnimatedEmoji from '../ui/AnimatedEmoji';

// Labels for the last 7 days, oldest first, ending today.
function lastSevenDays() {
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    return d.toLocaleDateString(undefined, { weekday: 'narrow' });
  });
}

export default function HabitRow({ habit, showHistory = true, deletable = true }) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const toggle = useToggleHabit();
  const remove = useDeleteHabit();
  const history = habit.completed_days_7d ?? Array(7).fill(false);
  const labels = lastSevenDays();

  const onToggle = () =>
    toggle.mutate(habit.id, {
      onError: (err) => toast.error(errorMessage(err, 'Could not update the habit')),
    });

  const onDelete = () =>
    remove.mutate(habit.id, {
      onSuccess: () => toast.success('Habit deleted'),
      onError: (err) => toast.error(errorMessage(err, 'Could not delete the habit')),
    });

  return (
    <div className="group flex items-center gap-3 px-4 py-3 transition-colors hover:bg-subtle">
      <Checkbox
        checked={!!habit.checked_today}
        onChange={onToggle}
        label={habit.checked_today ? `Undo “${habit.title}” for today` : `Mark “${habit.title}” done today`}
      />

      <div className="min-w-0 flex-1">
        <p className="truncate text-sm text-fg">{habit.title}</p>
        <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-muted">
          {habit.current_streak > 0 ? (
            // Plays when the row appears and again each time the streak grows.
            <AnimatedEmoji name="fire" size={14} playKey={habit.current_streak} />
          ) : (
            <LuFlame size={12} />
          )}
          {habit.current_streak > 0
            ? `${habit.current_streak}-day streak`
            : 'No active streak'}
          {habit.longest_streak > 0 && ` · best ${habit.longest_streak}`}
        </p>
      </div>

      {showHistory && (
        <div className="hidden items-end gap-1 sm:flex" aria-label="Last 7 days">
          {history.map((done, i) => (
            <div key={i} className="flex flex-col items-center gap-1">
              <span
                title={done ? 'Done' : 'Missed'}
                className={`h-5 w-5 rounded ${done ? 'bg-brand' : 'border border-line bg-subtle'}`}
              />
              <span className="text-[10px] text-dim">{labels[i]}</span>
            </div>
          ))}
        </div>
      )}

      {deletable && (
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
            <Button size="icon" variant="ghost" onClick={() => setConfirmDelete(true)} aria-label="Delete habit">
              <LuTrash2 size={15} />
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
