import type { ActivityLite, PhotosFile, SportRoute, TrackedEvent } from '../types';
import { eventActivityIds } from './event-activities';
import { decodePolyline } from './polyline';
import { normalisePoints } from './route-video';
import { bucketForSport } from './sports';
import { summariseYear } from './year-so-far';

/** One calendar day with something to show: a big event, or an activity with photos. */
export interface MediaDay {
  /** yyyy-mm-dd */
  date: string;
  /** 0-11 */
  month: number;
  day: number;
  title: string;
  /** e.g. "10.1 km · 56:38" */
  detail: string;
  isEvent: boolean;
  /** Every photo of the day, the highlight first. */
  photos: string[];
}

/** What a day without a photo shows: its main activity, as a route when it has one. */
export interface DayCell {
  name: string;
  km: number;
  bucketId: string;
  /** Route in a -1..1 box, or null (padel, football, treadmill…). */
  pts: Array<[number, number]> | null;
  /** Other activities logged that day. */
  more: number;
}

/** The main activity of every active day: one with a route first, then the longest. */
export function dayCells(log: ActivityLite[], routes: SportRoute[]): Map<string, DayCell> {
  const lines = new Map(routes.map((r) => [r.id, r.polyline]));
  const byDate = new Map<string, ActivityLite[]>();
  for (const a of log) byDate.set(a.date, [...(byDate.get(a.date) ?? []), a]);
  const cells = new Map<string, DayCell>();
  for (const [date, acts] of byDate) {
    const main = [...acts].sort(
      (a, b) => Number(lines.has(b.id)) - Number(lines.has(a.id)) || b.distanceKm - a.distanceKm || b.movingTimeSec - a.movingTimeSec,
    )[0];
    const line = lines.get(main.id);
    const pts = line ? normalisePoints(decodePolyline(line), 90) : [];
    cells.set(date, { name: main.name, km: main.distanceKm, bucketId: bucketForSport(main.type).id, pts: pts.length > 1 ? pts : null, more: acts.length - 1 });
  }
  return cells;
}

export interface MonthGrid {
  /** Empty cells before the 1st (weeks start on Monday). */
  offset: number;
  days: number;
  rows: number;
}

export function monthGrid(year: number, month: number): MonthGrid {
  const offset = (new Date(Date.UTC(year, month, 1)).getUTCDay() + 6) % 7;
  const days = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return { offset, days, rows: Math.ceil((offset + days) / 7) };
}

/**
 * The days of `log` worth a picture. Completed big events always count, even without photos; other days need one.
 * `fullLog` is every activity of the year (events are matched against it, so a run event never claims a ride),
 * `picks` holds the highlight photo chosen for a date.
 */
export function mediaDays(opts: {
  log: ActivityLite[];
  fullLog: ActivityLite[];
  events: TrackedEvent[];
  photos: PhotosFile['byActivity'];
  eventsOnly: boolean;
  picks?: Record<string, string>;
}): MediaDay[] {
  const { log, fullLog, events, photos, eventsOnly, picks = {} } = opts;
  const byDate = new Map<string, ActivityLite[]>();
  for (const a of log) byDate.set(a.date, [...(byDate.get(a.date) ?? []), a]);
  const out: MediaDay[] = [];
  for (const [date, acts] of byDate) {
    const event = events.find((e) => {
      if (e.date !== date) return false;
      const ids = eventActivityIds([e], fullLog);
      return acts.some((a) => ids.has(a.id));
    });
    if (eventsOnly && !event) continue;
    // The event's own activities first, then the ones with most photos.
    const ids = event ? eventActivityIds([event], fullLog) : new Set<number>();
    const sorted = [...acts].sort(
      (a, b) =>
        Number(ids.has(b.id)) - Number(ids.has(a.id)) ||
        (photos[String(b.id)]?.length ?? 0) - (photos[String(a.id)]?.length ?? 0) ||
        b.distanceKm - a.distanceKm,
    );
    const urls = sorted.flatMap((a) => (photos[String(a.id)] ?? []).map((p) => p.url));
    if (!event && !urls.length) continue;
    const pick = picks[date];
    const ordered = pick && urls.includes(pick) ? [pick, ...urls.filter((u) => u !== pick)] : urls;
    const own = sorted.filter((a) => ids.has(a.id));
    const main = sorted[0];
    const km = event ? own.reduce((s, a) => s + a.distanceKm, 0) : main.distanceKm;
    const time = event?.officialTime ?? (own.length > 1 ? '' : main.movingTime);
    out.push({
      date,
      month: Number(date.slice(5, 7)) - 1,
      day: Number(date.slice(8, 10)),
      // "Race the Sun (Hike, Bike, Canoe)": the note in brackets does not fit on a picture.
      title: (event?.title ?? main.name).replace(/\s*\([^)]*\)\s*$/, '') || main.name,
      detail: [km ? `${km.toFixed(1)} km` : '', time].filter(Boolean).join(' · '),
      isEvent: !!event,
      photos: ordered,
    });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

export interface MediaTotals {
  km: number;
  sec: number;
  activities: number;
  photos: number;
}

/** Totals of everything up to the end of a day. */
export function totalsTo(log: ActivityLite[], days: MediaDay[], date: string): MediaTotals {
  const s = summariseYear(log.filter((a) => a.date <= date));
  return {
    km: s.km,
    sec: s.seconds,
    activities: s.activities,
    photos: days.filter((d) => d.date <= date).reduce((n, d) => n + d.photos.length, 0),
  };
}

const INTRO = 2.2;
const OUTRO = 5;
/** Longest the photo pauses may add up to before they are shortened together. */
const MAX_HOLDS = 60;
/** Pause on a finished month page, while its last routes are drawn. */
export const MONTH_TAIL = 0.7;
export const ZOOM_IN = 0.45;
export const ZOOM_OUT = 0.35;

export type Beat =
  | { kind: 'intro'; at: number; dur: number }
  | { kind: 'outro'; at: number; dur: number }
  /** A month page: days light up from `from` to `to` (exclusive start, inclusive end). */
  | { kind: 'sweep'; at: number; dur: number; month: number; from: number; to: number }
  /** The day's photo grows out of its cell, stays, and goes back. */
  | { kind: 'photo'; at: number; dur: number; month: number; day: MediaDay; shots: number };

export interface MediaTimeline {
  beats: Beat[];
  total: number;
}

/** Turn the pages of the year: days light up in order, and each photo day stops for its pictures. */
export function buildMediaTimeline(year: number, months: number[], days: MediaDay[]): MediaTimeline {
  const shotsOf = (d: MediaDay) => Math.min(Math.max(d.photos.length, 1), d.isEvent ? 4 : 2);
  const holdOf = (d: MediaDay) => (d.isEvent ? 1.7 + 1.1 * (shotsOf(d) - 1) : 0.9 + 0.8 * (shotsOf(d) - 1));
  const holds = days.filter((d) => months.includes(d.month)).reduce((s, d) => s + holdOf(d) + ZOOM_IN + ZOOM_OUT, 0);
  const squeeze = Math.min(1, MAX_HOLDS / Math.max(holds, 1));
  const beats: Beat[] = [];
  let t = 0;
  const push = (b: Beat) => {
    beats.push(b);
    t += b.dur;
  };
  push({ kind: 'intro', at: t, dur: INTRO });
  for (const month of months) {
    const last = monthGrid(year, month).days;
    const mine = days.filter((d) => d.month === month);
    // Each page takes about the same time to fill, however many stops it has.
    const perDay = (mine.length ? 2 : 1.6) / last;
    let from = 0;
    for (const day of mine) {
      push({ kind: 'sweep', at: t, dur: Math.max((day.day - from) * perDay, 0.05), month, from, to: day.day });
      push({ kind: 'photo', at: t, dur: (holdOf(day) + ZOOM_IN + ZOOM_OUT) * squeeze, month, day, shots: shotsOf(day) });
      from = day.day;
    }
    push({ kind: 'sweep', at: t, dur: Math.max((last - from) * perDay, 0) + MONTH_TAIL, month, from, to: last });
  }
  push({ kind: 'outro', at: t, dur: OUTRO });
  return { beats, total: t };
}

/** The beat showing at time `t`, and how far through it is (0 to 1). */
export function beatAt(tl: MediaTimeline, t: number): { beat: Beat; p: number; elapsed: number } {
  const i = tl.beats.findIndex((b) => t < b.at + b.dur);
  const beat = i < 0 ? tl.beats[tl.beats.length - 1] : tl.beats[i];
  const elapsed = Math.min(Math.max(t - beat.at, 0), beat.dur);
  return { beat, p: beat.dur ? elapsed / beat.dur : 1, elapsed };
}
