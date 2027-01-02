import type { ActivityLite, RunEffort, SportRoute, TrackedEvent } from '../types';
import { formatEffortTime, pbsByActivity } from './efforts';
import { matchActivities } from './events';
import { decodePolyline } from './polyline';
import { yearColour } from './year-so-far';

export const VIDEO_W = 1080;
export const VIDEO_H = 1920;

export interface PlayerRun {
  id: number;
  date: string;
  name: string;
  km: number;
  sec: number;
  elevM: number;
  colour: string;
  /** Route shape fitted into a box from -1 to 1, keeping its proportions. */
  pts: Array<[number, number]>;
}

export interface HighlightLine {
  big: string;
  small: string;
}
export interface Highlight {
  /** e.g. ["EVENT", "NEW PB"] */
  tags: string[];
  lines: HighlightLine[];
}

/** Fit a route into the -1..1 box (north up), thinned to at most `maxPoints`. */
export function normalisePoints(latlng: Array<[number, number]>, maxPoints = 140): Array<[number, number]> {
  if (latlng.length < 2) return [];
  const lats = latlng.map((p) => p[0]);
  const lngs = latlng.map((p) => p[1]);
  const lat0 = (Math.min(...lats) + Math.max(...lats)) / 2;
  const lng0 = (Math.min(...lngs) + Math.max(...lngs)) / 2;
  const k = Math.cos((lat0 * Math.PI) / 180);
  const xy = latlng.map(([lat, lng]) => [(lng - lng0) * k, -(lat - lat0)] as [number, number]);
  const half = Math.max(...xy.map(([x, y]) => Math.max(Math.abs(x), Math.abs(y))), 1e-9);
  const step = Math.max(1, Math.ceil(xy.length / maxPoints));
  const thin = xy.filter((_, i) => i % step === 0 || i === xy.length - 1);
  return thin.map(([x, y]) => [x / half, y / half]);
}

/** Routes joined to their activity (name, distance, time, climb), oldest first. Routes with no activity are left out. */
export function buildPlayerRuns(routes: Array<SportRoute & { bucketId: string }>, log: ActivityLite[]): PlayerRun[] {
  const byId = new Map(log.map((a) => [a.id, a]));
  const runs: PlayerRun[] = [];
  for (const r of routes) {
    const a = byId.get(r.id);
    if (!a) continue;
    const pts = normalisePoints(decodePolyline(r.polyline));
    if (pts.length < 2) continue;
    runs.push({ id: a.id, date: a.date, name: a.name, km: a.distanceKm, sec: a.movingTimeSec, elevM: a.elevationM ?? 0, colour: yearColour(r.bucketId), pts });
  }
  return runs.sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id);
}

/** Past events and new personal bests of `year` (null: every year), keyed by the activity they happened in. */
export function buildHighlights(year: number | null, log: ActivityLite[], events: TrackedEvent[], efforts: RunEffort[]): Map<number, Highlight> {
  const out = new Map<number, Highlight>();
  const add = (id: number, tag: string, lines: HighlightLine[]) => {
    const h = out.get(id) ?? { tags: [], lines: [] };
    if (!h.tags.includes(tag)) h.tags.push(tag);
    h.lines.push(...lines);
    out.set(id, h);
  };
  for (const e of events) {
    if (year !== null && !e.date.startsWith(String(year))) continue;
    const m = matchActivities(e, log);
    if (!m) continue;
    const time = e.officialTime ?? m.activities[0]?.movingTime ?? '';
    add(m.primaryId, 'EVENT', [{ big: e.title, small: `${e.distanceKm} km${time ? ` · ${time}` : ''}` }]);
  }
  for (const [id, lines] of pbsByActivity(efforts, year)) {
    // Longest distance first: the biggest news leads.
    for (const l of [...lines].reverse()) {
      add(id, 'NEW PB', [
        {
          big: `${l.label} · ${formatEffortTime(l.seconds)}`,
          small: l.previous === null ? `First ${l.label} on record` : `${formatEffortTime(l.previous - l.seconds)} faster than before`,
        },
      ]);
    }
  }
  for (const h of out.values()) h.lines = h.lines.slice(0, 3);
  return out;
}

const INTRO = 1.6;
const OUTRO = 4.5;
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

export interface Segment {
  run: PlayerRun;
  /** Start of this run's draw, in seconds. */
  at: number;
  draw: number;
  /** Pause at the end (longer when there is a highlight). */
  hold: number;
  highlight?: Highlight;
  /** Totals before this run. */
  before: Totals;
}
export interface Totals {
  km: number;
  sec: number;
  elev: number;
  runs: number;
}
export interface Timeline {
  segments: Segment[];
  tunnel: number;
  total: number;
  totals: Totals;
}

/** Lay the runs out in time: each is drawn, held (longer for highlights), then flown through into the next. */
export function buildTimeline(runs: PlayerRun[], highlights: Map<number, Highlight>, target = 50): Timeline {
  const n = runs.length;
  const holdOf = (r: PlayerRun) => {
    const h = highlights.get(r.id);
    return h ? 2.2 + 0.5 * (h.lines.length - 1) : 0.1;
  };
  const holds = runs.map(holdOf);
  const tunnel = n ? clamp((0.22 * target) / n, 0.14, 0.6) : 0.4;
  const draw = n ? clamp((target - INTRO - OUTRO - holds.reduce((a, b) => a + b, 0) - n * tunnel) / n, 0.3, 2.4) : 1;
  const segments: Segment[] = [];
  const running: Totals = { km: 0, sec: 0, elev: 0, runs: 0 };
  let t = INTRO;
  runs.forEach((run, i) => {
    segments.push({ run, at: t, draw, hold: holds[i], highlight: highlights.get(run.id), before: { ...running } });
    running.km += run.km;
    running.sec += run.sec;
    running.elev += run.elevM;
    running.runs += 1;
    t += draw + holds[i] + (i < n - 1 ? tunnel : 0.6);
  });
  return { segments, tunnel, total: t + OUTRO, totals: running };
}

export type Phase = 'intro' | 'draw' | 'hold' | 'tunnel' | 'outro';
export interface FrameState {
  phase: Phase;
  index: number;
  /** Progress through the phase, 0 to 1. */
  p: number;
  /** Seconds since the phase began. */
  elapsed: number;
  totals: Totals;
}

/** What the video shows at time `t` (seconds). */
export function stateAt(tl: Timeline, t: number): FrameState {
  const zero: Totals = { km: 0, sec: 0, elev: 0, runs: 0 };
  if (tl.segments.length === 0) return { phase: 'outro', index: 0, p: 1, elapsed: 0, totals: zero };
  if (t < tl.segments[0].at) return { phase: 'intro', index: 0, p: clamp(t / tl.segments[0].at, 0, 1), elapsed: t, totals: zero };
  for (let i = 0; i < tl.segments.length; i++) {
    const s = tl.segments[i];
    const end = s.at + s.draw;
    if (t < end) {
      const p = (t - s.at) / s.draw;
      return {
        phase: 'draw',
        index: i,
        p,
        elapsed: t - s.at,
        totals: { km: s.before.km + p * s.run.km, sec: s.before.sec + p * s.run.sec, elev: s.before.elev + p * s.run.elevM, runs: s.before.runs },
      };
    }
    const after: Totals = { km: s.before.km + s.run.km, sec: s.before.sec + s.run.sec, elev: s.before.elev + s.run.elevM, runs: s.before.runs + 1 };
    const holdEnd = end + s.hold;
    if (t < holdEnd) return { phase: 'hold', index: i, p: (t - end) / s.hold, elapsed: t - end, totals: after };
    const next = tl.segments[i + 1];
    if (next && t < next.at) return { phase: 'tunnel', index: i, p: (t - holdEnd) / (next.at - holdEnd), elapsed: t - holdEnd, totals: after };
    if (!next && t < holdEnd + 0.6) return { phase: 'hold', index: i, p: 1, elapsed: t - end, totals: after };
  }
  const last = tl.segments.length - 1;
  return { phase: 'outro', index: last, p: clamp((t - (tl.total - OUTRO)) / OUTRO, 0, 1), elapsed: t - (tl.total - OUTRO), totals: tl.totals };
}
