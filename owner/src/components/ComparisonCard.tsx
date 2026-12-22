import { deltaLabel, formatHours, type Comparison } from '../lib/year-so-far';

const n0 = (n: number) => Math.round(n).toLocaleString('en-GB');
const km1 = (n: number) => n.toLocaleString('en-GB', { maximumFractionDigits: 1 });

const W = 320;
const H = 130;
const PAD = 6;

function path(series: number[], length: number, max: number): string {
  return series
    .map((v, i) => `${i ? 'L' : 'M'}${(PAD + (i / Math.max(length - 1, 1)) * (W - 2 * PAD)).toFixed(1)} ${(H - PAD - (v / max) * (H - 2 * PAD)).toFixed(1)}`)
    .join('');
}

/** Two periods side by side: a running-kilometres chart (this one solid, last one dashed) and a table of changes. */
export function ComparisonCard({ c, id }: { c: Comparison; id: string }) {
  const length = Math.max(c.thisSeries.length, c.lastSeries.length);
  const max = Math.max(c.thisSeries.at(-1) ?? 0, c.lastSeries.at(-1) ?? 0, 1);
  const rows: Array<{ label: string; a: number; b: number; fmt: (n: number) => string }> = [
    { label: 'Distance', a: c.thisTotals.km, b: c.lastTotals.km, fmt: (n) => `${km1(n)} km` },
    { label: 'Activities', a: c.thisTotals.activities, b: c.lastTotals.activities, fmt: n0 },
    { label: 'Time', a: c.thisTotals.seconds, b: c.lastTotals.seconds, fmt: (n) => `${formatHours(n)} h` },
    { label: 'Active days', a: c.thisTotals.activeDays, b: c.lastTotals.activeDays, fmt: n0 },
    ...(c.thisTotals.elevationM || c.lastTotals.elevationM
      ? [{ label: 'Climbed', a: c.thisTotals.elevationM, b: c.lastTotals.elevationM, fmt: (n: number) => `${n0(n)} m` }]
      : []),
    { label: 'Longest', a: c.thisTotals.longest?.distanceKm ?? 0, b: c.lastTotals.longest?.distanceKm ?? 0, fmt: (n) => `${km1(n)} km` },
  ];
  const headline = deltaLabel(c.thisTotals.km, c.lastTotals.km);

  return (
    <div className="yr-card yr-compare" id={id}>
      <p className="yr-kicker">{c.title}</p>
      <div className={`yr-headline is-${headline.dir}`}>
        {headline.text}
        <span> distance</span>
      </div>
      <p className="yr-unit">{c.window}</p>

      <svg
        className="yr-line"
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`Running kilometres: ${c.thisLabel} ${km1(c.thisSeries.at(-1) ?? 0)}, ${c.lastLabel} ${km1(c.lastSeries.at(-1) ?? 0)} in full`}
      >
        <line x1={PAD} y1={H - PAD} x2={W - PAD} y2={H - PAD} stroke="#374151" strokeWidth="1" />
        <path d={path(c.lastSeries, length, max)} fill="none" stroke="#94a3b8" strokeWidth="2" strokeDasharray="5 4" strokeLinecap="round" />
        <path d={path(c.thisSeries, length, max)} fill="none" className="yr-line-now" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <div className="yr-axis">
        <span>{c.axis[0]}</span>
        <span className="yr-key">
          <i className="yr-key-now" /> {c.thisLabel} <i className="yr-key-last" /> {c.lastLabel}
        </span>
        <span>{c.axis[1]}</span>
      </div>

      <div className="yr-table" role="table" aria-label={c.title}>
        <div className="yr-row yr-row-head" role="row">
          <span role="columnheader" />
          <span role="columnheader">{c.thisLabel}</span>
          <span role="columnheader">{c.lastLabel}</span>
          <span role="columnheader">Change</span>
        </div>
        {rows.map((r) => {
          const d = deltaLabel(r.a, r.b);
          return (
            <div className="yr-row" role="row" key={r.label}>
              <span role="rowheader">{r.label}</span>
              <b role="cell">{r.fmt(r.a)}</b>
              <span role="cell">{r.fmt(r.b)}</span>
              <span role="cell" className={`yr-delta is-${d.dir}`}>
                {d.text}
              </span>
            </div>
          );
        })}
      </div>
      <p className="yr-note">
        Same days in both. {c.lastLabel} in full: {km1(c.lastFull.km)} km over {c.lastFull.activities} activities.
      </p>
    </div>
  );
}
