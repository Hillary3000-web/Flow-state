import { useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useOverview, useTrends } from '../api/queries';
import { Button, Card, CardHeader, LoadError, PageHeader, SegmentedControl, Skeleton, Stat } from '../components/ui';

const RANGES = [
  { value: 7, label: '7 days' },
  { value: 30, label: '30 days' },
  { value: 90, label: '90 days' },
];

const shortDate = (iso) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
};

function ChartTooltip({ active, payload, unit }) {
  if (!active || !payload?.length) return null;
  const point = payload[0].payload;
  return (
    <div className="rounded-lg border border-line bg-surface px-3 py-2 text-xs shadow-md">
      <p className="text-muted">{shortDate(point.date)}</p>
      <p className="mt-0.5 font-semibold text-fg tabular-nums">
        {payload[0].value} {unit}
      </p>
    </div>
  );
}

function DailyBarChart({ data, dataKey, unit, title, description, loading, error, onRetry }) {
  const [asTable, setAsTable] = useState(false);
  const hasData = data.some((d) => d[dataKey] > 0);

  return (
    <Card className="overflow-hidden">
      <CardHeader
        title={title}
        description={description}
        action={
          <Button variant="ghost" size="sm" onClick={() => setAsTable((v) => !v)} aria-pressed={asTable}>
            {asTable ? 'Chart' : 'Table'}
          </Button>
        }
      />
      <div className="p-4">
        {loading ? (
          <Skeleton className="h-56" />
        ) : error ? (
          <LoadError what="this chart" onRetry={onRetry} />
        ) : asTable ? (
          <div className="max-h-56 overflow-y-auto">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-surface text-left text-xs text-muted">
                <tr>
                  <th className="py-1.5 font-medium">Date</th>
                  <th className="py-1.5 text-right font-medium capitalize">{unit}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {[...data].reverse().map((d) => (
                  <tr key={d.date}>
                    <td className="py-1.5 text-fg-2">{shortDate(d.date)}</td>
                    <td className="py-1.5 text-right text-fg tabular-nums">{d[dataKey]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : !hasData ? (
          <div className="flex h-56 items-center justify-center text-sm text-muted">No activity in this period yet</div>
        ) : (
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: -20 }} barCategoryGap={2}>
                <CartesianGrid vertical={false} stroke="var(--line)" />
                <XAxis
                  dataKey="date"
                  tickFormatter={shortDate}
                  tick={{ fontSize: 11, fill: 'var(--muted)' }}
                  axisLine={{ stroke: 'var(--line-strong)' }}
                  tickLine={false}
                  minTickGap={24}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: 'var(--muted)' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={<ChartTooltip unit={unit} />} cursor={{ fill: 'var(--hover)' }} />
                <Bar
                  dataKey={dataKey}
                  fill="var(--chart)"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={28}
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </Card>
  );
}

export default function Analytics() {
  const [days, setDays] = useState(30);
  const overview = useOverview();
  const trends = useTrends(days);

  const series = trends.data ?? [];
  const completedInRange = series.reduce((sum, d) => sum + (d.completed || 0), 0);
  const focusInRange = series.reduce((sum, d) => sum + (d.focus_minutes || 0), 0);
  const activeDays = series.filter((d) => d.completed > 0 || d.focus_minutes > 0).length;

  const total = overview.data?.total_tasks ?? 0;
  const completed = overview.data?.completed ?? 0;
  const completionRate = total ? Math.round((completed / total) * 100) : 0;

  const pending = (query) => query.isLoading || query.isError;
  const focusHours = focusInRange >= 60 ? `${(focusInRange / 60).toFixed(1)}h` : `${focusInRange}m`;

  return (
    <>
      <PageHeader
        title="Analytics"
        description="How your work has been going."
        action={<SegmentedControl label="Time range" options={RANGES} value={days} onChange={setDays} />}
      />

      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Tasks completed" value={pending(trends) ? '–' : completedInRange} hint={`Last ${days} days`} />
        <Stat label="Focus time" value={pending(trends) ? '–' : focusHours} hint={`Last ${days} days`} />
        <Stat label="Active days" value={pending(trends) ? '–' : `${activeDays}/${days}`} hint="Days with any progress" />
        <Stat
          label="Completion rate"
          value={pending(overview) ? '–' : `${completionRate}%`}
          hint={`${completed} of ${total} tasks, all time`}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <DailyBarChart
          title="Tasks completed"
          description="Per day"
          data={series}
          dataKey="completed"
          unit="tasks"
          loading={trends.isLoading}
          error={trends.isError}
          onRetry={() => trends.refetch()}
        />
        <DailyBarChart
          title="Focus time"
          description="Minutes per day"
          data={series}
          dataKey="focus_minutes"
          unit="minutes"
          loading={trends.isLoading}
          error={trends.isError}
          onRetry={() => trends.refetch()}
        />
      </div>
    </>
  );
}
