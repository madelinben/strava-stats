import type { ActivityLite } from '../types';
import { effortsFromLog, formatEffortTime, useRunEfforts, EFFORT_DISTANCES } from '../lib/efforts';
import { formatDurationLong } from '../lib/format';
import { groupTotals, quickest } from '../lib/group-filter';
import { StatCard } from './StatCard';

const day = (iso: string) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const pace = (secondsPerKm: number | null) => (secondsPerKm ? `${formatEffortTime(secondsPerKm)} /km` : '—');
const named = (a: ActivityLite | null) => (a ? `${a.name} · ${day(a.date)}` : 'None logged');

/** Headline figures for one recurring group, over the period shown. */
export function GroupPanel({ name, log }: { name: string; log: ActivityLite[] }) {
  const { data: synced } = useRunEfforts();
  const records = synced ?? effortsFromLog(log);
  const t = groupTotals(log);

  return (
    <section id="group-panel">
      <h2>{name} stats</h2>
      {log.length ? (
        <div className="grid grid-3">
          <StatCard label="Activities logged" value={String(t.count)} sub={`Last: ${t.last ? day(t.last.date) : '—'}`} />
          <StatCard label="Total distance" value={`${t.km.toFixed(1)} km`} sub={`${(t.km / t.count).toFixed(2)} km on average`} />
          <StatCard label="Total time" value={formatDurationLong(t.seconds)} sub={`${Math.round(t.elevationM)} m climbed`} />
          <StatCard label="Average pace" value={pace(t.avgPace)} sub={`Fastest ${pace(t.fastestPace)}`} />
          {EFFORT_DISTANCES.map((d) => {
            const best = quickest(records, log, d.id);
            return best ? (
              <StatCard key={d.id} label={`Quickest ${d.label}`} value={formatEffortTime(best.seconds)} sub={`${best.name} · ${day(best.date)}`} />
            ) : null;
          })}
          <StatCard label="Furthest" value={t.furthest ? `${t.furthest.distanceKm.toFixed(2)} km` : '—'} sub={named(t.furthest)} />
        </div>
      ) : (
        <p className="muted">No {name} activities in this period.</p>
      )}
    </section>
  );
}
