import { useState } from 'react';
import toast from 'react-hot-toast';
import { LuPlus, LuRepeat } from 'react-icons/lu';
import { errorMessage } from '../api';
import { useCreateHabit, useHabits } from '../api/queries';
import HabitRow from '../components/habits/HabitRow';
import { Button, Card, EmptyState, Input, PageHeader, Skeleton, Stat } from '../components/ui';

export default function Habits() {
  const [title, setTitle] = useState('');
  const { data: habits = [], isLoading, isError, refetch } = useHabits();
  const create = useCreateHabit();

  const doneToday = habits.filter((h) => h.checked_today).length;
  const bestStreak = habits.reduce((max, h) => Math.max(max, h.current_streak || 0), 0);
  const weekDone = habits.reduce((sum, h) => sum + (h.completed_days_7d ?? []).filter(Boolean).length, 0);
  const weekRate = habits.length ? Math.round((weekDone / (habits.length * 7)) * 100) : 0;

  const submit = (e) => {
    e.preventDefault();
    if (!title.trim()) return;
    create.mutate(title.trim(), {
      onSuccess: () => setTitle(''),
      onError: (err) => toast.error(errorMessage(err, 'Could not create the habit')),
    });
  };

  return (
    <>
      <PageHeader title="Habits" description="Small things, done every day." />

      {habits.length > 0 && (
        <div className="mb-6 grid grid-cols-3 gap-3">
          <Stat label="Done today" value={`${doneToday}/${habits.length}`} />
          <Stat label="Longest active streak" value={`${bestStreak}d`} />
          <Stat label="Last 7 days" value={`${weekRate}%`} />
        </div>
      )}

      <Card className="overflow-hidden">
        <form onSubmit={submit} className="flex gap-2 border-b border-line p-4">
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="New daily habit, e.g. Read for 20 minutes"
            aria-label="New habit"
            className="flex-1"
          />
          <Button type="submit" loading={create.isPending} disabled={!title.trim()} aria-label="Add habit">
            <LuPlus size={16} />
            <span className="hidden sm:inline">Add</span>
          </Button>
        </form>

        {isLoading ? (
          <div className="space-y-3 p-4">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-12" />
            ))}
          </div>
        ) : isError ? (
          <EmptyState
            title="Couldn’t load your habits"
            description="Check your connection and try again."
            action={
              <Button variant="secondary" size="sm" onClick={() => refetch()}>
                Retry
              </Button>
            }
          />
        ) : habits.length === 0 ? (
          <EmptyState
            icon={LuRepeat}
            title="No habits yet"
            description="Add one above. Check it off each day to build a streak."
          />
        ) : (
          <div className="divide-y divide-line">
            {habits.map((habit) => (
              <HabitRow key={habit.id} habit={habit} />
            ))}
          </div>
        )}
      </Card>
    </>
  );
}
