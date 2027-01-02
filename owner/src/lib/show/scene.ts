import type { ActivityLite, SportRoute } from '../../types';
import { decodePolyline } from '../polyline';
import type { Highlight, PlayerRun } from '../route-video';
import { CLIMB, chance } from './fireworks';
import { groundOf, type Ground } from './ground';
import type { Drawable, Pts } from './kit';

export type ShowId = 'fireworks' | 'globe' | 'ground' | 'pile';
export const SHOWS: Array<[ShowId, string]> = [
  ['fireworks', 'Fireworks'],
  ['globe', 'My world'],
  ['ground', 'New ground'],
  ['pile', 'Photo pile'],
];

export interface AreaMap {
  /** Routes near home in their true place, -1 to 1 across, oldest first. */
  routes: Array<{ date: string; pts: Pts }>;
  ground: Ground;
}
export interface Show {
  year: number;
  /** Every year together, e.g. "2024–27". Replaces the year on the poster. */
  span?: string;
  /** "ALL SPORTS", "RUNNING"… */
  label: string;
  runs: PlayerRun[];
  log: ActivityLite[];
  highlights: Map<number, Highlight>;
  pics: Drawable[];
  area: AreaMap;
}

export interface ShowTotals {
  n: number;
  km: number;
  sec: number;
  elevM: number;
}
export const sumOf = (log: ActivityLite[]): ShowTotals =>
  log.reduce((t, a) => ({ n: t.n + 1, km: t.km + a.distanceKm, sec: t.sec + a.movingTimeSec, elevM: t.elevM + (a.elevationM ?? 0) }), { n: 0, km: 0, sec: 0, elevM: 0 });

/** The part of the map with the most routes: one run on holiday would make home a speck. */
export function areaMap(routes: SportRoute[], dates: Map<number, string>): AreaMap {
  const none: AreaMap = { routes: [], ground: groundOf([], 1) };
  const lines = routes
    .flatMap((r) => {
      const [date, pts] = [dates.get(r.id), decodePolyline(r.polyline)];
      return date && pts.length > 1 ? [{ date, pts }] : [];
    })
    .sort((a, b) => a.date.localeCompare(b.date));
  if (!lines.length) return none;
  // About 25 km each way.
  const near = (p: [number, number], q: [number, number]) => Math.abs(p[0] - q[0]) < 0.23 && Math.abs(p[1] - q[1]) < 0.36;
  const mine = lines.map((x) => lines.filter((y) => near(x.pts[0], y.pts[0]))).reduce((a, b) => (b.length > a.length ? b : a));
  const all = mine.flatMap((x) => x.pts);
  const edges = (i: 0 | 1) => {
    // The furthest 2% may leave the picture.
    const s = all.map((p) => p[i]).sort((a, b) => a - b);
    return [s[Math.floor(s.length * 0.01)], s[Math.ceil(s.length * 0.99) - 1]];
  };
  const [[south, north], [west, east]] = [edges(0), edges(1)];
  const k = Math.cos((((south + north) / 2) * Math.PI) / 180);
  const half = Math.max((north - south) / 2, ((east - west) / 2) * k) || 0.01;
  const placed = mine.map(({ date, pts }) => {
    const each = Math.ceil(pts.length / 200);
    return {
      date,
      pts: pts.filter((_, i) => i % each === 0 || i === pts.length - 1).map(([la, ln]): [number, number] => [((ln - (west + east) / 2) * k) / half, ((north + south) / 2 - la) / half]),
    };
  });
  return { routes: placed, ground: groundOf(placed.map((r) => r.pts), half * 111.2) };
}

/** Why a highlighted activity is worth a stop, in two short lines. */
export function reasonOf(s: Show, run: PlayerRun): [string, string] | null {
  const h = s.highlights.get(run.id);
  return h ? [h.lines[0]?.big ?? h.tags[0], h.lines[0]?.small ?? ''] : null;
}

/** One firework of the display. */
export interface Lit {
  run?: PlayerRun;
  photo?: number;
  at: number;
  life: number;
  x: number;
  y: number;
  r: number;
  best: boolean;
}
export interface Display {
  lit: Lit[];
  /** When the finale starts. */
  end: number;
  total: number;
}
const MOST = 80;
const FINALE = 6;
/** Every route goes up in order, a few at a time. Events and personal bests get the sky to themselves for a moment. */
export function displayOf(s: Show): Display {
  const photos = Math.min(s.pics.length, 12);
  const all = s.runs;
  const list = all.filter((r, i) => s.highlights.has(r.id) || all.length <= MOST || Math.floor((i * MOST) / all.length) !== Math.floor(((i - 1) * MOST) / all.length));
  const few = list.length < 3;
  const gap = few ? 2 : Math.min(1.3, Math.max(0.2, 14 / Math.max(list.length, 1)));
  // Many highlights get shorter stops, so the display stays under about a minute.
  const stops = list.filter((r) => s.highlights.has(r.id)).length;
  const pause = Math.min(1.9, Math.max(0.7, 24 / Math.max(stops, 1)));
  const every = photos ? Math.max(1, Math.floor(list.length / photos)) : Infinity;
  const lit: Lit[] = [];
  let [t, used] = [0.5, 0];
  const sendPhoto = () => {
    lit.push({ photo: used, at: t, life: 3.4, x: used % 2 ? 760 : 320, y: 520 + 340 * chance(used * 9 + 4), r: 300, best: false });
    used++;
    t += 0.9;
  };
  list.forEach((run, i) => {
    const best = s.highlights.has(run.id);
    if (best) t += Math.min(0.7, pause / 2);
    lit.push(
      best || few
        ? { run, at: t, life: 3.6, x: 540, y: 720, r: 430, best }
        : { run, at: t, life: 2.5, x: (i % 3) * 300 + 240 + 120 * (chance(i * 7) - 0.5), y: 420 + 560 * chance(i * 3 + 1), r: 130 + 110 * chance(i * 13), best },
    );
    t += best ? pause : gap;
    if (used < photos && (i + 1) % every === 0) sendPhoto();
  });
  while (used < photos) sendPhoto();
  const end = lit.length ? Math.max(...lit.map((l) => l.at + l.life)) - 0.4 : 1.5;
  return { lit, end, total: end + FINALE };
}
export const hasBurst = (l: Lit, t: number) => t >= l.at + l.life * CLIMB;
