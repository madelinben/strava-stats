import { useEffect, useMemo, useState } from 'react';
import type { ActivityLite, YearBundle } from '../types';
import { bucketForSport } from '../lib/sports';
import {
  LISTS_NOTE,
  detectSummits,
  groupByRegion,
  loadChallenges,
  routeInputs,
  type Challenge,
  type Peak,
} from '../lib/summits';

interface Props {
  /** The all-time bundle: every hike, plus the routes that can pass over a summit. */
  bundle: YearBundle | undefined;
}

function fmtDate(d: string): string {
  return new Date(`${d}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function SummitsPanel({ bundle }: Props) {
  const hikes = useMemo(
    () => (bundle?.activityLog ?? []).filter((a) => bucketForSport(a.type).id === 'hike'),
    [bundle],
  );
  const points = useMemo(() => bundle?.pointsByBucket['hike'] ?? [], [bundle]);
  const routes = useMemo(
    () => (['hike', 'walk', 'run'] as const).flatMap((b) => bundle?.routesByBucket[b] ?? []),
    [bundle],
  );
  const activityNames = useMemo(() => new Map((bundle?.activityLog ?? []).map((a) => [a.id, a.name])), [bundle]);

  const [challenges, setChallenges] = useState<Challenge[] | null>(null);
  const [open, setOpen] = useState<string | null>('national-three-peaks');
  const [region, setRegion] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    void loadChallenges().then((c) => live && setChallenges(c));
    return () => {
      live = false;
    };
  }, []);

  const peaks = useMemo(() => {
    const byId = new Map<string, Peak>();
    for (const c of challenges ?? []) for (const p of c.items) byId.set(p.id, p);
    return [...byId.values()];
  }, [challenges]);
  const detection = useMemo(
    () => detectSummits(peaks, routeInputs(routes, activityNames)),
    [peaks, routes, activityNames],
  );

  const found = detection.first;
  const done = (id: string): { date: string; how: string } | null => {
    const f = found.get(id);
    return f ? { date: f.date, how: f.activityName } : null;
  };
  /** A hike's tags: distance, ascent and the peaks it passed, all from Strava. */
  const tags = (h: ActivityLite): string => {
    const up = h.elevationM ? ` · ${h.elevationM} m up` : '';
    const n = detection.byActivity.get(h.id)?.length ?? 0;
    return `${h.distanceKm} km${up}${n ? ` · ${n} peak${n === 1 ? '' : 's'}` : ''}`;
  };
  const peakNames = (h: ActivityLite): string =>
    (detection.byActivity.get(h.id) ?? []).slice(0, 4).map((p) => p.name).join(', ');

  const climbed = peaks.filter((p) => done(p.id));
  const highest = climbed.reduce<Peak | null>((m, p) => (!m || p.metres > m.metres ? p : m), null);
  const totalAscent = hikes.reduce((s, h) => s + (h.elevationM ?? 0), 0);
  const hasAscent = hikes.some((h) => h.elevationM !== undefined);
  const longest = [...hikes].sort((a, b) => b.distanceKm - a.distanceKm).slice(0, 5);
  const biggest = [...hikes]
    .filter((h) => (h.elevationM ?? 0) > 0)
    .sort((a, b) => (b.elevationM ?? 0) - (a.elevationM ?? 0))
    .slice(0, 5);
  const groups = useMemo(() => groupByRegion(hikes, points), [hikes, points]);
  const regionHikes = region
    ? hikes
        .filter((h) => {
          const p = points.find((x) => x.id === h.id);
          return (p ? groupByRegion([h], [p])[0].region : 'Elsewhere') === region;
        })
        .sort((a, b) => b.distanceKm - a.distanceKm)
    : [];

  const byRegion = new Map<string, Challenge[]>();
  for (const c of challenges ?? []) (byRegion.get(c.region) ?? byRegion.set(c.region, []).get(c.region)!).push(c);

  return (
    <>
      <section id="summits-overview">
        <h2>Summits</h2>
        <div className="summit-stats">
          <div className="card summit-stat">
            <div className="home-kicker">Peaks climbed</div>
            <div className="summit-figure">{challenges ? climbed.length : '…'}</div>
            <p className="muted">of {peaks.length || '…'} on your lists</p>
          </div>
          <div className="card summit-stat">
            <div className="home-kicker">Total ascent</div>
            <div className="summit-figure">{hasAscent ? `${totalAscent.toLocaleString('en-GB')} m` : '—'}</div>
            <p className="muted">{hasAscent ? `${hikes.length} hikes` : 'Appears after the next sync'}</p>
          </div>
          <div className="card summit-stat">
            <div className="home-kicker">Highest climbed</div>
            <div className="summit-figure">{highest ? `${highest.metres} m` : '—'}</div>
            <p className="muted">{highest ? highest.name : 'No peaks matched yet'}</p>
          </div>
        </div>
      </section>

      <section id="summits-records">
        <h2>Longest hikes and biggest climbs</h2>
        <div className="summit-records">
          <div className="card">
            <h3>Longest</h3>
            <ol className="summit-rank">
              {longest.map((h) => (
                <li key={h.id}>
                  <span>
                    {h.name}
                    <small className="muted"> {tags(h)}</small>
                  </span>
                  <b>{h.distanceKm} km</b>
                </li>
              ))}
            </ol>
          </div>
          <div className="card">
            <h3>Biggest climbs</h3>
            {biggest.length ? (
              <ol className="summit-rank">
                {biggest.map((h) => (
                  <li key={h.id}>
                    <span>
                      {h.name}
                      <small className="muted"> {tags(h)}</small>
                    </span>
                    <b>{h.elevationM} m</b>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="muted">Ascent per hike appears after the next sync.</p>
            )}
          </div>
        </div>
      </section>

      <section id="summits-locations">
        <h2>By location</h2>
        <div className="summit-groups">
          {groups.map((g) => (
            <button
              key={g.region}
              type="button"
              className={`card summit-group${region === g.region ? ' is-active' : ''}`}
              aria-pressed={region === g.region}
              onClick={() => setRegion(region === g.region ? null : g.region)}
            >
              <b>{g.region}</b>
              <span>
                {g.hikes} hike{g.hikes === 1 ? '' : 's'} · {Math.round(g.km)} km
                {g.elevationM ? ` · ${g.elevationM.toLocaleString('en-GB')} m up` : ''}
              </span>
            </button>
          ))}
        </div>
        {region ? (
          <div className="card">
            <h3>Best hikes · {region}</h3>
            <ol className="summit-rank">
              {regionHikes.slice(0, 8).map((h) => (
                <li key={h.id}>
                  <span>
                    {h.name} <small className="muted">{fmtDate(h.date)} · {tags(h)}</small>
                    {peakNames(h) ? <small className="muted summit-tagline">Summited: {peakNames(h)}</small> : null}
                  </span>
                  <b>{h.distanceKm} km</b>
                </li>
              ))}
            </ol>
          </div>
        ) : null}
      </section>

      <section id="summits-challenges">
        <h2>Challenges and checklists</h2>
        {!challenges ? <p className="muted">Loading…</p> : null}
        {[...byRegion.entries()].map(([name, list]) => (
          <div key={name}>
            <h3 className="summit-region">{name}</h3>
            {list.map((c) => {
              const n = c.items.filter((p) => done(p.id)).length;
              const pct = c.items.length ? Math.round((n / c.items.length) * 100) : 0;
              const isOpen = open === c.id;
              return (
                <div key={c.id} className="card summit-challenge">
                  <button
                    type="button"
                    className="summit-challenge-head"
                    aria-expanded={isOpen}
                    onClick={() => setOpen(isOpen ? null : c.id)}
                  >
                    <span>
                      <b>{c.name}</b> {n === c.items.length && n > 0 ? <span className="summit-done">Complete</span> : null}
                      <small className="muted"> {c.blurb}</small>
                    </span>
                    <span className="summit-count">
                      {n}/{c.items.length}
                    </span>
                  </button>
                  <div className="wear-bar-bg" role="img" aria-label={`${c.name}: ${n} of ${c.items.length}`}>
                    <div className="wear-bar-fill" style={{ width: `${pct}%` }} />
                  </div>
                  {isOpen ? (
                    <ul className="summit-peaks">
                      {c.items.slice(0, 300).map((p) => {
                        const d = done(p.id);
                        return (
                          <li key={p.id} className="summit-peak">
                            <span className={d ? 'summit-tick is-done' : 'summit-tick'} aria-hidden="true">
                              {d ? '✓' : '○'}
                            </span>
                            <span>
                              {p.name} <small className="muted">{p.metres} m</small>
                              <span className="visually-hidden">{d ? ', climbed' : ', not yet'}</span>
                            </span>
                            <small className="muted">{d ? `${fmtDate(d.date)} · ${d.how}` : ''}</small>
                          </li>
                        );
                      })}
                    </ul>
                  ) : null}
                </div>
              );
            })}
          </div>
        ))}
        <p className="muted">
          Ticked automatically from your Strava hikes, walks and runs: a peak counts when a route passes within 300 m
          of it. {LISTS_NOTE}
        </p>
      </section>
    </>
  );
}
