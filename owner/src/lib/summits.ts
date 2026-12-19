import challengeData from '../data/summit-challenges.json';
import type { ActivityLite, MapPoint, SportRoute } from '../types';
import { distanceKm } from './geo';
import { decodePolyline } from './polyline';

export interface Peak {
  id: string;
  name: string;
  lat: number;
  lng: number;
  metres: number;
}

export interface Challenge {
  id: string;
  name: string;
  blurb: string;
  region: string;
  items: Peak[];
}

/** A peak counts as summited when a route passes within this distance of it. */
export const SUMMIT_RADIUS_KM = 0.3;

export const TICKS_KEY = 'strava-summit-ticks';
const LIST_TRACKER_KEY = 'list-tracker';

/** Where a hike started, as the places people name hikes by. Checked in order, first match wins. */
const REGIONS: Array<{ name: string; south: number; north: number; west: number; east: number }> = [
  { name: 'Lake District', south: 54.2, north: 54.8, west: -3.5, east: -2.8 },
  { name: 'Yorkshire Dales', south: 54.0, north: 54.5, west: -2.6, east: -1.9 },
  { name: 'Snowdonia', south: 52.6, north: 53.25, west: -4.4, east: -3.6 },
  { name: 'Scottish Highlands', south: 56.0, north: 58.7, west: -6.5, east: -3.0 },
  { name: 'Cheshire', south: 52.95, north: 53.45, west: -3.1, east: -2.0 },
  { name: 'Peak District', south: 52.95, north: 53.55, west: -2.0, east: -1.5 },
];

export function regionFor(lat: number, lng: number): string {
  const hit = REGIONS.find((r) => lat >= r.south && lat <= r.north && lng >= r.west && lng <= r.east);
  return hit ? hit.name : 'Elsewhere';
}

export const LISTS_NOTE = challengeData.note;

interface HillFile {
  lists: Array<{ id: string; items: Array<[number, string, number, number, number, string]> }>;
}

/** Curated challenges plus the big hill lists. The hill file is large, so it is only fetched on demand. */
export async function loadChallenges(): Promise<Challenge[]> {
  const curated = challengeData.challenges as Challenge[];
  const hills = (await import('../data/summit-hills.json')).default as unknown as HillFile;
  const big: Challenge[] = challengeData.bigLists.map((b) => {
    const list = hills.lists.find((l) => l.id === b.id);
    return {
      id: b.id,
      name: b.name,
      blurb: b.blurb,
      region: b.region,
      items: (list?.items ?? []).map(([n, name, lat, lng, metres]) => ({
        id: String(n),
        name: name.split(' [')[0],
        lat,
        lng,
        metres,
      })),
    };
  });
  return [...curated, ...big];
}

export interface Summit {
  date: string;
  activityId: number;
  activityName: string;
}

export interface RouteInput {
  id: number;
  name: string;
  date: string;
  points: Array<[number, number]>;
}

export function routeInputs(routes: SportRoute[], names: Map<number, string>): RouteInput[] {
  return routes.map((r) => ({
    id: r.id,
    name: names.get(r.id) ?? 'Activity',
    date: r.date,
    points: decodePolyline(r.polyline),
  }));
}

const CELL = 0.01;
const cellKey = (lat: number, lng: number) => `${Math.floor(lat / CELL)}:${Math.floor(lng / CELL)}`;

/** Each peak's first ascent: the earliest route that passes within SUMMIT_RADIUS_KM of it. */
export function detectSummits(peaks: Peak[], routes: RouteInput[]): Map<string, Summit> {
  const grid = new Map<string, Peak[]>();
  for (const p of peaks) {
    const k = cellKey(p.lat, p.lng);
    (grid.get(k) ?? grid.set(k, []).get(k)!).push(p);
  }
  const found = new Map<string, Summit>();
  for (const route of routes) {
    for (const [lat, lng] of route.points) {
      const ci = Math.floor(lat / CELL);
      const cj = Math.floor(lng / CELL);
      for (let di = -1; di <= 1; di++) {
        for (let dj = -1; dj <= 1; dj++) {
          for (const p of grid.get(`${ci + di}:${cj + dj}`) ?? []) {
            if (distanceKm({ lat, lng }, p) > SUMMIT_RADIUS_KM) continue;
            const prev = found.get(p.id);
            if (!prev || route.date < prev.date) {
              found.set(p.id, { date: route.date, activityId: route.id, activityName: route.name });
            }
          }
        }
      }
    }
  }
  return found;
}

export function readManualTicks(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(TICKS_KEY) ?? '{}') as Record<string, string>;
  } catch {
    return {};
  }
}

export function writeManualTicks(ticks: Record<string, string>): void {
  try {
    localStorage.setItem(TICKS_KEY, JSON.stringify(ticks));
  } catch {
    /* storage can be blocked; ticks then last for this visit only */
  }
}

/** Ticks made in list-tracker (same site, so same storage), as hill id → date. */
export function readListTrackerTicks(): Record<string, string> {
  const out: Record<string, string> = {};
  try {
    const data = JSON.parse(localStorage.getItem(LIST_TRACKER_KEY) ?? 'null') as {
      lists?: Array<{ presetId?: string; done?: Record<string, { date: string }> }>;
    } | null;
    for (const l of data?.lists ?? []) {
      if (!l.presetId) continue;
      for (const [id, tick] of Object.entries(l.done ?? {})) out[id] = tick.date;
    }
  } catch {
    /* ignore a missing or malformed list-tracker store */
  }
  return out;
}

export interface HikeGroup {
  region: string;
  hikes: number;
  km: number;
  elevationM: number;
  longest: ActivityLite | null;
}

export function groupByRegion(hikes: ActivityLite[], points: MapPoint[]): HikeGroup[] {
  const at = new Map(points.map((p) => [p.id, p]));
  const groups = new Map<string, HikeGroup>();
  for (const h of hikes) {
    const p = at.get(h.id);
    const region = p ? regionFor(p.lat, p.lng) : 'Elsewhere';
    const g = groups.get(region) ?? { region, hikes: 0, km: 0, elevationM: 0, longest: null };
    g.hikes += 1;
    g.km += h.distanceKm;
    g.elevationM += h.elevationM ?? 0;
    if (!g.longest || h.distanceKm > g.longest.distanceKm) g.longest = h;
    groups.set(region, g);
  }
  return [...groups.values()].sort((a, b) => b.hikes - a.hikes);
}
