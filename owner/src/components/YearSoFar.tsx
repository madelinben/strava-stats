import { useMemo } from 'react';
import type { ActivityLite, SportRoute, TrackedEvent } from '../types';
import { SPORT_BUCKETS, bucketForSport } from '../lib/sports';
import { ComparisonCard } from './ComparisonCard';
import { YearGraphics } from './YearGraphics';
import {
  MONTHS,
  compareMonths,
  compareYears,
  MONTH_NAMES,
  formatHours,
  layoutPoster,
  monthsSoFar,
  posterSvg,
  summariseMonth,
  summariseYear,
  yearColour,
  type SportShare,
} from '../lib/year-so-far';

interface Props {
  year: number;
  /** The year is over: it is called by its name, not "so far". */
  finished: boolean;
  events: TrackedEvent[];
  onYear: (year: number) => void;
  activityLog: ActivityLite[];
  /** The year before's activities, or null when the data has no such year. */
  previousLog: ActivityLite[] | null;
  /** Every route this year, keyed by sport-bucket id. */
  routesByBucket: Record<string, SportRoute[]>;
  /** The selected activity type: 'all' or a bucket id. */
  sport: string;
  sportLabel: string;
}

const n0 = (n: number) => Math.round(n).toLocaleString('en-GB');
const km1 = (n: number) => n.toLocaleString('en-GB', { maximumFractionDigits: 1 });

function SportDot({ id }: { id: string }) {
  return <span className="yr-dot" style={{ background: yearColour(id) }} aria-hidden="true" />;
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="yr-stat">
      <b>{value}</b>
      <span>{label}</span>
    </div>
  );
}

function MixBar({ sports, total }: { sports: SportShare[]; total: number }) {
  return (
    <>
      <div className="yr-mix" role="img" aria-label={sports.map((s) => `${s.label} ${s.count}`).join(', ')}>
        {sports.map((s) => (
          <span key={s.id} style={{ width: `${(s.count / Math.max(total, 1)) * 100}%`, background: yearColour(s.id) }} />
        ))}
      </div>
      <ul className="yr-legend">
        {sports.map((s) => (
          <li key={s.id}>
            <SportDot id={s.id} />
            {s.label} <b>{s.count}</b>
          </li>
        ))}
      </ul>
    </>
  );
}

/** "Year so far": a Strava/Spotify-wrapped style round-up for the year and each month. */
export function YearSoFar({ year, finished, events, onYear, activityLog, previousLog, routesByBucket, sport, sportLabel }: Props) {
  const heading = finished ? `Your year · ${year}` : `Year so far · ${year}`;
  const log = useMemo(
    () => activityLog.filter((a) => sport === 'all' || bucketForSport(a.type).id === sport),
    [activityLog, sport],
  );
  const lastLog = useMemo(
    () => (previousLog ? previousLog.filter((a) => sport === 'all' || bucketForSport(a.type).id === sport) : null),
    [previousLog, sport],
  );
  const total = useMemo(() => summariseYear(log), [log]);
  const monthNumbers = useMemo(() => monthsSoFar(log, year), [log, year]);
  const months = useMemo(() => monthNumbers.map((m) => summariseMonth(log, m)), [log, monthNumbers]);
  const routes = useMemo(
    () =>
      Object.entries(routesByBucket)
        .filter(([id]) => sport === 'all' || id === sport)
        .flatMap(([id, rs]) => rs.map((r) => ({ ...r, bucketId: id }))),
    [routesByBucket, sport],
  );
  const layout = useMemo(() => layoutPoster(routes), [routes]);
  const legend = useMemo(() => {
    const ids = [...new Set(layout.glyphs.map((g) => g.bucketId))];
    return ids.map((id) => ({ id, label: SPORT_BUCKETS.find((b) => b.id === id)?.label ?? id }));
  }, [layout]);
  const routeKm = useMemo(() => {
    const ids = new Set(layout.glyphs.map((g) => g.id));
    return log.filter((a) => ids.has(a.id)).reduce((s, a) => s + a.distanceKm, 0);
  }, [layout, log]);

  if (!log.length) {
    return (
      <section id="year-so-far">
        <h2>{heading}</h2>
        <p className="muted">No {sport === 'all' ? '' : `${sportLabel.toLowerCase()} `}activities logged in {year}{finished ? '' : ' yet'}.</p>
        {previousLog?.length ? (
          <button type="button" className="export-trigger" onClick={() => onYear(year - 1)}>
            See your {year - 1}
          </button>
        ) : null}
      </section>
    );
  }

  const yearCompare = lastLog ? compareYears(log, lastLog, year) : null;
  const lastMonth = months.at(-1)?.month;
  const monthCompare = lastMonth === undefined ? null : compareMonths(log, lastLog ?? [], year, lastMonth);
  const poster = posterSvg({ layout, year, km: routeKm, legend });
  const maxKm = Math.max(...months.map((m) => m.km), 1);
  const best = total.busiestMonth?.month;

  const download = async () => {
    const url = URL.createObjectURL(new Blob([poster], { type: 'image/svg+xml' }));
    const img = new Image();
    await new Promise<void>((res, rej) => {
      img.onload = () => res();
      img.onerror = () => rej(new Error('poster failed to render'));
      img.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1350;
    canvas.getContext('2d')!.drawImage(img, 0, 0, 1080, 1350);
    URL.revokeObjectURL(url);
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/png'));
    if (!blob) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `shape-of-my-${year}.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };

  return (
    <section id="year-so-far">
      <h2>
        {heading}
        {sport === 'all' ? '' : ` · ${sportLabel}`}
      </h2>

      <div className="yr-card yr-hero">
        <p className="yr-kicker">{finished ? year : `${year} so far`}</p>
        <div className="yr-big">{n0(total.km)}</div>
        <p className="yr-unit">kilometres</p>
        <div className="yr-stats">
          <Stat value={n0(total.activities)} label="activities" />
          <Stat value={formatHours(total.seconds)} label="hours moving" />
          <Stat value={n0(total.activeDays)} label="active days" />
          {total.elevationM ? <Stat value={n0(total.elevationM)} label="metres climbed" /> : null}
        </div>
      </div>

      <YearGraphics
        year={year}
        log={log}
        fullLog={activityLog}
        previousLog={lastLog}
        events={events}
        routes={routes}
        months={monthNumbers}
        label={sport === 'all' ? 'All sports' : sportLabel}
        routesPoster={<div className="yr-poster" dangerouslySetInnerHTML={{ __html: poster }} />}
        onDownloadRoutes={download}
        hasRoutes={layout.glyphs.length > 0}
      />

      <h3 className="yr-sub">Month by month</h3>
      <div className="yr-months" aria-label="Monthly round-ups">
        {months
          .slice()
          .reverse()
          .map((m) => (
            <article key={m.month} className={`yr-card yr-month${m.activities ? '' : ' is-empty'}`}>
              <p className="yr-kicker">
                {MONTH_NAMES[m.month]} {year}
              </p>
              {m.activities ? (
                <>
                  <div className="yr-big yr-big-sm">{km1(m.km)}</div>
                  <p className="yr-unit">km · {m.activities} activities</p>
                  <MixBar sports={m.sports} total={m.activities} />
                  <dl className="yr-facts">
                    <div>
                      <dt>Time</dt>
                      <dd>{formatHours(m.seconds)} h</dd>
                    </div>
                    <div>
                      <dt>Active days</dt>
                      <dd>{m.activeDays}</dd>
                    </div>
                    {m.elevationM ? (
                      <div>
                        <dt>Climbed</dt>
                        <dd>{n0(m.elevationM)} m</dd>
                      </div>
                    ) : null}
                  </dl>
                  {m.longest ? (
                    <p className="yr-longest">
                      Longest: <b>{m.longest.name}</b> · {km1(m.longest.distanceKm)} km
                    </p>
                  ) : null}
                </>
              ) : (
                <p className="yr-unit">A rest month.</p>
              )}
            </article>
          ))}
      </div>

      {yearCompare ? (
        <ComparisonCard c={yearCompare} id="year-vs-last-year" />
      ) : (
        <div className="yr-card" id="year-vs-last-year">
          <p className="yr-kicker">{year} vs {year - 1}</p>
          <p className="yr-unit">There is no {year - 1} data to compare with.</p>
        </div>
      )}
      {monthCompare && (monthCompare.lastFull.activities > 0 || lastMonth !== 0 || lastLog) ? (
        <ComparisonCard c={monthCompare} id="month-vs-last-month" />
      ) : null}

      <div className="yr-card">
        <p className="yr-kicker">Kilometres each month</p>
        <div className="yr-bars" role="img" aria-label={`Kilometres by month: ${months.map((m) => `${MONTHS[m.month]} ${n0(m.km)}`).join(', ')}`}>
          {months.map((m) => (
            <div key={m.month} className={`yr-bar${m.month === best ? ' is-best' : ''}`}>
              <span className="yr-bar-km">{n0(m.km)}</span>
              <span className="yr-bar-fill" style={{ height: `${Math.max((m.km / maxKm) * 78, m.km ? 3 : 0)}%` }} />
              <span className="yr-bar-label">{MONTHS[m.month]}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="yr-card">
        <p className="yr-kicker">Your mix</p>
        <MixBar sports={total.sports} total={total.activities} />
      </div>

      <div className="yr-facts-grid">
        {total.busiestMonth ? (
          <div className="yr-card yr-fact">
            <p className="yr-kicker">Biggest month</p>
            <b>{MONTH_NAMES[total.busiestMonth.month]}</b>
            <span>{km1(total.busiestMonth.km)} km</span>
          </div>
        ) : null}
        {total.busiestWeekday ? (
          <div className="yr-card yr-fact">
            <p className="yr-kicker">Favourite day</p>
            <b>{total.busiestWeekday.name}s</b>
            <span>{total.busiestWeekday.count} activities</span>
          </div>
        ) : null}
        <div className="yr-card yr-fact">
          <p className="yr-kicker">Longest streak</p>
          <b>{total.longestStreak} day{total.longestStreak === 1 ? '' : 's'}</b>
          <span>in a row</span>
        </div>
        {total.longest ? (
          <div className="yr-card yr-fact">
            <p className="yr-kicker">Longest effort</p>
            <b>{km1(total.longest.distanceKm)} km</b>
            <span>{total.longest.name}</span>
          </div>
        ) : null}
        {total.biggestClimb && total.biggestClimb.elevationM ? (
          <div className="yr-card yr-fact">
            <p className="yr-kicker">Biggest climb</p>
            <b>{n0(total.biggestClimb.elevationM)} m</b>
            <span>{total.biggestClimb.name}</span>
          </div>
        ) : null}
        {total.topSport ? (
          <div className="yr-card yr-fact">
            <p className="yr-kicker">Top activity</p>
            <b>{total.topSport.label}</b>
            <span>{total.topSport.count} times</span>
          </div>
        ) : null}
      </div>
    </section>
  );
}
