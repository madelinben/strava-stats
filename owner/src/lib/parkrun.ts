import { distanceKm, type LatLng } from './geo';
export { distanceKm } from './geo';
export type { LatLng } from './geo';

export interface ParkrunEvent {
  name: string;
  slug: string;
  letter: string;
  lat: number;
  lng: number;
  location: string;
  country: string;
  url: string;
}

export interface ParkrunsData {
  updatedAt: string;
  region: string;
  source: string;
  notes?: string;
  events: ParkrunEvent[];
}

export interface ParkrunVisit {
  activityName: string;
  date: string;
  event: ParkrunEvent;
  matchKm: number;
}

/** Green / red / yellow for Alphabeteer letter buttons. */
export type LetterStatus = 'done' | 'todo' | 'abroad';

/** London — last-resort origin when nothing is saved and geolocation is denied. */
export const DEFAULT_LOCATION: LatLng = {
  lat: 51.5072,
  lng: -0.1276,
};

export const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

/** Max distance from Strava start pin to count as that parkrun event. */
export const PARKRUN_MATCH_KM = 1.5;

const PARKRUN_TITLE = /parkrun/i;

export function nearestForLetter(
  events: ParkrunEvent[],
  letter: string,
  origin: LatLng,
  limit = 3,
): Array<ParkrunEvent & { distanceKm: number }> {
  const upper = letter.toUpperCase();
  return events
    .filter((e) => e.letter === upper)
    .map((e) => ({ ...e, distanceKm: distanceKm(origin, e) }))
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .slice(0, limit);
}

/** Closest event across every letter not yet done; undefined when nothing is left. */
export function nearestNewLetter(
  events: ParkrunEvent[],
  statuses: Record<string, LetterStatus>,
  origin: LatLng,
) {
  return LETTERS.filter((l) => statuses[l] !== 'done')
    .flatMap((l) => nearestForLetter(events, l, origin, 1))
    .sort((a, b) => a.distanceKm - b.distanceKm)[0];
}

export function formatDistance(km: number): string {
  if (km < 10) return `${km.toFixed(1)} km`;
  if (km < 100) return `${Math.round(km)} km`;
  return `${Math.round(km).toLocaleString('en-GB')} km`;
}

function isDomestic(event: ParkrunEvent): boolean {
  return event.country === 'UK' || event.country === 'IE';
}

/**
 * Match Strava activities titled with "Parkrun" to events.
 * Titles are often "Parkrun 19" with no event name — use start lat/lng.
 * Also accept titles that contain the event short name (e.g. "Chester parkrun").
 */
export function matchParkrunVisits(
  activities: Array<{ name: string; date: string; lat: number; lng: number }>,
  events: ParkrunEvent[],
  maxKm = PARKRUN_MATCH_KM,
): ParkrunVisit[] {
  const parkrunRuns = activities.filter((a) => PARKRUN_TITLE.test(a.name));
  const visits: ParkrunVisit[] = [];

  for (const run of parkrunRuns) {
    const nameLower = run.name.toLowerCase();

    const named = events.find((e) => {
      const short = e.name.toLowerCase();
      return (
        nameLower.includes(short) ||
        nameLower.includes(e.slug.replace(/-/g, ' '))
      );
    });
    if (named) {
      visits.push({
        activityName: run.name,
        date: run.date,
        event: named,
        matchKm: distanceKm(run, named),
      });
      continue;
    }

    let best: ParkrunEvent | null = null;
    let bestKm = Infinity;
    for (const e of events) {
      const km = distanceKm(run, e);
      if (km < bestKm) {
        bestKm = km;
        best = e;
      }
    }
    if (best && bestKm <= maxKm) {
      visits.push({
        activityName: run.name,
        date: run.date,
        event: best,
        matchKm: bestKm,
      });
    }
  }

  return visits;
}

export function letterStatuses(
  events: ParkrunEvent[],
  visits: ParkrunVisit[],
): Record<string, LetterStatus> {
  const done = new Set(visits.map((v) => v.event.letter));
  const byLetter = new Map<string, ParkrunEvent[]>();
  for (const e of events) {
    const list = byLetter.get(e.letter) ?? [];
    list.push(e);
    byLetter.set(e.letter, list);
  }

  const statuses: Record<string, LetterStatus> = {};
  for (const letter of LETTERS) {
    if (done.has(letter)) {
      statuses[letter] = 'done';
      continue;
    }
    const list = byLetter.get(letter) ?? [];
    if (list.length === 0 || !list.some(isDomestic)) {
      statuses[letter] = 'abroad';
    } else {
      statuses[letter] = 'todo';
    }
  }
  return statuses;
}

export function visitsForLetter(
  visits: ParkrunVisit[],
  letter: string,
): ParkrunVisit[] {
  const upper = letter.toUpperCase();
  const seen = new Set<string>();
  const out: ParkrunVisit[] = [];
  // Alphabeteer credits first occurrence: oldest first, keep earliest visit per event.
  const sorted = [...visits].sort((a, b) => a.date.localeCompare(b.date));
  for (const v of sorted) {
    if (v.event.letter !== upper) continue;
    if (seen.has(v.event.slug)) continue;
    seen.add(v.event.slug);
    out.push(v);
  }
  return out;
}

/** Which events hold a Christmas Day / New Year's Day run, keyed by event slug → start time. */
export interface FestiveData {
  updatedAt: string | null;
  /** e.g. "2026/27", from the special-events page title; null when unknown. */
  season: string | null;
  source: string;
  christmas: Record<string, string>;
  newYear: Record<string, string>;
}

export type FestiveKey = 'christmas' | 'newYear';

export interface FestiveDay {
  key: FestiveKey;
  label: string;
  /** MM-DD of the run, compared against Strava activity dates. */
  monthDay: string;
}

export const FESTIVE_DAYS: readonly FestiveDay[] = [
  { key: 'christmas', label: 'Christmas Day', monthDay: '12-25' },
  { key: 'newYear', label: "New Year's Day", monthDay: '01-01' },
];

/** Parkrun visits on that day of the year, oldest first. */
export function festiveVisits(visits: ParkrunVisit[], monthDay: string): ParkrunVisit[] {
  return visits
    .filter((v) => v.date.slice(5, 10) === monthDay)
    .sort((a, b) => a.date.localeCompare(b.date));
}

/** Nearest events that have announced a run on the festive day, with their start time. */
export function nearestFestive(
  events: ParkrunEvent[],
  times: Record<string, string>,
  origin: LatLng,
  limit = 3,
): Array<ParkrunEvent & { distanceKm: number; time: string }> {
  return events
    .filter((e) => Object.hasOwn(times, e.slug))
    .map((e) => ({ ...e, distanceKm: distanceKm(origin, e), time: times[e.slug] }))
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .slice(0, limit);
}
