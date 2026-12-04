import { useState } from 'react';
import toast from 'react-hot-toast';
import { errorMessage } from '../../api';
import { useQuickCapture } from '../../api/queries';
import useUIStore from '../../stores/uiStore';
import { Button } from '../ui';
import { PRIORITIES } from '../../lib/tasks';

export default function QuickCapture() {
  const open = useUIStore((s) => s.quickCaptureOpen);
  return open ? <QuickCaptureDialog /> : null;
}

function QuickCaptureDialog() {
  const closeQuickCapture = useUIStore((s) => s.closeQuickCapture);
  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState('P3');
  const capture = useQuickCapture();

  const close = () => !capture.isPending && closeQuickCapture();

  const submit = (e) => {
    e.preventDefault();
    if (!title.trim()) return;
    capture.mutate(
      { title: title.trim(), priority },
      {
        onSuccess: () => {
          toast.success('Task added');
          closeQuickCapture();
        },
        onError: (err) => toast.error(errorMessage(err, 'Could not add the task')),
      },
    );
  };

  return (
    <div
      className="animate-fade-in fixed inset-0 z-50 flex items-start justify-center bg-black/40 px-3 pt-[12vh]"
      onMouseDown={(e) => e.target === e.currentTarget && close()}
      onKeyDown={(e) => e.key === 'Escape' && close()}
      role="dialog"
      aria-modal="true"
      aria-label="Add a task"
    >
      <form onSubmit={submit} className="w-full max-w-lg overflow-hidden rounded-xl border border-line bg-surface shadow-xl">
        <input
          autoFocus
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="What needs to get done?"
          disabled={capture.isPending}
          className="h-14 w-full bg-transparent px-5 text-base text-fg placeholder:text-dim focus:outline-none"
        />
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-subtle px-4 py-3">
          <div className="flex gap-1" role="radiogroup" aria-label="Priority">
            {PRIORITIES.map((p) => (
              <button
                key={p.value}
                type="button"
                role="radio"
                aria-checked={priority === p.value}
                onClick={() => setPriority(p.value)}
                className={`h-7 rounded-md px-2.5 text-xs font-medium transition-colors ${
                  priority === p.value
                    ? 'bg-surface text-fg shadow-sm ring-1 ring-line-strong'
                    : 'text-muted hover:text-fg'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={close}>
              Cancel
            </Button>
            <Button type="submit" size="sm" loading={capture.isPending} disabled={!title.trim()}>
              Add task
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}
