import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { LuPause, LuPlay, LuRotateCcw, LuSquare } from 'react-icons/lu';
import { errorMessage } from '../api';
import { useFocusStats } from '../api/queries';
import { Button, Card, PageHeader, SegmentedControl, Stat } from '../components/ui';
import useFocusStore, { formatClock, remainingSeconds } from '../stores/focusStore';

const PRESETS = [15, 25, 45, 60].map((m) => ({ value: m, label: `${m} min` }));

/** The timer itself lives in the focus store, so it keeps running when you leave this page. */
export default function Focus() {
  const { data: stats } = useFocusStats();
  const timer = useFocusStore();
  const { minutes, status } = timer;
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  // Re-render while running so the countdown and ring move.
  useEffect(() => {
    if (status !== 'running') return undefined;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [status]);

  const total = minutes * 60;
  const remaining = remainingSeconds(timer, now);

  const start = async () => {
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission().catch(() => {});
    }
    setBusy(true);
    try {
      await timer.start();
      setNow(Date.now());
    } catch (err) {
      toast.error(errorMessage(err, 'Could not start the session'));
    } finally {
      setBusy(false);
    }
  };

  const progress = 1 - remaining / total;
  const radius = 120;
  const circumference = 2 * Math.PI * radius;

  return (
    <>
      <PageHeader title="Focus" description="One task, no interruptions." />

      <Card className="flex flex-col items-center px-6 py-10">
        <div className="relative h-64 w-64">
          <svg viewBox="0 0 260 260" className="h-full w-full -rotate-90" aria-hidden="true">
            <circle cx="130" cy="130" r={radius} fill="none" stroke="var(--line)" strokeWidth="6" />
            <circle
              cx="130"
              cy="130"
              r={radius}
              fill="none"
              stroke="var(--brand)"
              strokeWidth="6"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={circumference * (1 - progress)}
              style={{ transition: 'stroke-dashoffset 250ms linear' }}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-5xl font-semibold tracking-tight text-fg tabular-nums" aria-live="off">
              {formatClock(remaining)}
            </span>
            <span className="mt-1 text-sm text-muted">
              {status === 'running' ? 'Focusing' : status === 'paused' ? 'Paused' : `${minutes}-minute session`}
            </span>
          </div>
        </div>

        <div className="mt-8 flex flex-col items-center gap-4">
          {status === 'idle' ? (
            <>
              <SegmentedControl label="Session length" options={PRESETS} value={minutes} onChange={timer.setMinutes} />
              <Button size="lg" onClick={start} loading={busy} className="min-w-40">
                <LuPlay size={18} /> Start focus
              </Button>
            </>
          ) : (
            <div className="flex gap-2">
              {status === 'running' ? (
                <Button size="lg" variant="secondary" onClick={timer.pause}>
                  <LuPause size={18} /> Pause
                </Button>
              ) : (
                <Button size="lg" onClick={timer.resume}>
                  <LuPlay size={18} /> Resume
                </Button>
              )}
              <Button size="lg" variant="secondary" onClick={() => timer.finish(false)}>
                <LuSquare size={16} /> End
              </Button>
              {status === 'paused' && (
                <Button
                  size="lg"
                  variant="ghost"
                  onClick={timer.restart}
                  aria-label="Restart timer"
                >
                  <LuRotateCcw size={16} />
                </Button>
              )}
            </div>
          )}
        </div>
      </Card>

      <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Today" value={`${stats?.today?.total_minutes ?? 0}m`} />
        <Stat label="This week" value={`${stats?.this_week?.total_minutes ?? 0}m`} />
        <Stat label="Sessions" value={stats?.all_time?.sessions ?? 0} hint="All time" />
        <Stat label="Streak" value={`${stats?.current_streak_days ?? 0}d`} hint="Days in a row" />
      </div>
    </>
  );
}
