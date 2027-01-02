import { useMemo, useState } from 'react';
import type { ActivityLite, SportRoute, TrackedEvent } from '../types';
import { downloadPoster } from '../lib/export/svg-png';
import { GROUPS, groupOf, type GroupId } from '../lib/groups';
import { SPORT_BUCKETS, bucketForSport } from '../lib/sports';
import { formatHours, layoutPoster, posterSvg, spanOf, summariseYear } from '../lib/year-so-far';
import { YearGraphics } from './YearGraphics';

interface Props {
  events: TrackedEvent[];
  /** Every activity of every year. */
  activityLog: ActivityLite[];
  routesByBucket: Record<string, SportRoute[]>;
  /** The selected activity type: 'all' or a bucket id. */
  sport: string;
  sportLabel: string;
}

const n0 = (n: number) => Math.round(n).toLocaleString('en-GB');
const day = (iso: string) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

/** Totals and highlight graphics for all time, for everything or one recurring group. */
export function LifetimeHighlights({ events, activityLog, routesByBucket, sport, sportLabel }: Props) {
  const [chosen, setChosen] = useState<GroupId | null>(null);

  const ofSport = useMemo(
    () => activityLog.filter((a) => sport === 'all' || bucketForSport(a.type).id === sport),
    [activityLog, sport],
  );
  const groups = GROUPS.filter((g) => ofSport.some((a) => groupOf(a.name) === g.id));
  // A group with nothing of this activity type falls back to everything.
  const group = groups.find((g) => g.id === chosen);
  const log = useMemo(
    () => (group ? ofSport.filter((a) => groupOf(a.name) === group.id) : ofSport),
    [ofSport, group],
  );
  const routes = useMemo(() => {
    const ids = new Set(log.map((a) => a.id));
    return Object.entries(routesByBucket).flatMap(([bucketId, rs]) =>
      rs.filter((r) => ids.has(r.id)).map((r) => ({ ...r, bucketId })),
    );
  }, [routesByBucket, log]);
  const layout = useMemo(() => layoutPoster(routes), [routes]);
  const total = useMemo(() => summariseYear(log), [log]);

  if (!log.length) {
    return (
      <section id="lifetime">
        <h2>Lifetime</h2>
        <p className="muted">No {sport === 'all' ? '' : `${sportLabel.toLowerCase()} `}activities logged yet.</p>
      </section>
    );
  }

  const dates = log.map((a) => a.date).sort();
  const span = spanOf(log);
  const label = group?.name ?? (sport === 'all' ? 'All sports' : sportLabel);
  const routeIds = new Set(layout.glyphs.map((g) => g.id));
  const poster = posterSvg({
    layout,
    year: span,
    km: log.filter((a) => routeIds.has(a.id)).reduce((s, a) => s + a.distanceKm, 0),
    title: 'THE SHAPE OF IT ALL',
    legend: [...new Set(layout.glyphs.map((g) => g.bucketId))].map((id) => ({
      id,
      label: SPORT_BUCKETS.find((b) => b.id === id)?.label ?? id,
    })),
  });

  return (
    <section id="lifetime">
      <h2>Lifetime · {label}</h2>
      {groups.length > 0 ? (
        <div className="chips gallery-filters" role="group" aria-label="Activity group">
          {[{ id: null, name: 'Everything' }, ...groups].map((g) => {
            const active = (group?.id ?? null) === g.id;
            return (
              <button
                key={g.name}
                type="button"
                className={`gallery-chip${active ? ' is-active' : ''}`}
                aria-pressed={active}
                onClick={() => setChosen(g.id)}
              >
                {g.name}
              </button>
            );
          })}
        </div>
      ) : null}

      <div className="yr-card yr-hero">
        <p className="yr-kicker">
          {day(dates[0])} to {day(dates[dates.length - 1])}
        </p>
        <div className="yr-big">{n0(total.km)}</div>
        <p className="yr-unit">kilometres</p>
        <div className="yr-stats">
          {[
            [n0(total.activities), 'activities'],
            [formatHours(total.seconds), 'hours moving'],
            [n0(total.activeDays), 'active days'],
            [n0(total.elevationM), 'metres climbed'],
          ].map(([value, name]) => (
            <div key={name} className="yr-stat">
              <b>{value}</b>
              <span>{name}</span>
            </div>
          ))}
        </div>
      </div>

      <YearGraphics
        year={Number(dates[dates.length - 1].slice(0, 4))}
        span={span}
        log={log}
        fullLog={ofSport}
        previousLog={null}
        events={events}
        routes={routes}
        months={[]}
        label={label}
        routesPoster={<div className="yr-poster" dangerouslySetInnerHTML={{ __html: poster }} />}
        onDownloadRoutes={() => downloadPoster(poster, `shape-of-it-all-${label.toLowerCase().replace(/ /g, '-')}.png`)}
        hasRoutes={layout.glyphs.length > 0}
      />
    </section>
  );
}
