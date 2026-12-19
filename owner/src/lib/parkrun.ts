import { distanceKm, type LatLng } from './geo';
export { distanceKm } from './geo';
export type { LatLng } from './geo';

export interface ParkrunLocation {
  name: string;
  slug: string;
  letter: string;
  lat: number;
  lng: number;
  location: string;
  country: string;
  url: string;
}

export interface ParkrunLocationsData {
  updatedAt: string;
  region: string;
  source: string;
  notes?: string;
  locations: ParkrunLocation[];
}

export interface ParkrunVisit {
  activityName: string;
  date: string;
  location: ParkrunLocation;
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

/** Max distance from Strava start pin to count as that parkrun location. */
export const PARKRUN_MATCH_KM = 1.5;

/** Titles the user labels parkrun results with: "parkrun" or CHSTR (Chester) anywhere in the name. */
const PARKRUN_TITLE = /parkrun|chstr/i;

export function nearestForLetter(
  locations: ParkrunLocation[],
  letter: string,
  origin: LatLng,
  limit = 3,
): Array<ParkrunLocation & { distanceKm: number }> {
  const upper = letter.toUpperCase();
  return locations
    .filter((loc) => loc.letter === upper)
    .map((loc) => ({ ...loc, distanceKm: distanceKm(origin, loc) }))
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .slice(0, limit);
}

/** Closest location across every letter not yet done; undefined when nothing is left. */
export function nearestNewLetter(
  locations: ParkrunLocation[],
  statuses: Record<string, LetterStatus>,
  origin: LatLng,
) {
  return LETTERS.filter((l) => statuses[l] !== 'done')
    .flatMap((l) => nearestForLetter(locations, l, origin, 1))
    .sort((a, b) => a.distanceKm - b.distanceKm)[0];
}

export function formatDistance(km: number): string {
  if (km < 10) return `${km.toFixed(1)} km`;
  if (km < 100) return `${Math.round(km)} km`;
  return `${Math.round(km).toLocaleString('en-GB')} km`;
}

function isDomestic(location: ParkrunLocation): boolean {
  return location.country === 'UK' || location.country === 'IE';
}

/**
 * Match Strava activities titled with "Parkrun" to parkrun locations.
 * Titles are often "Parkrun 19" with no location name — use start lat/lng.
 * Also accept titles that contain the location short name (e.g. "Chester parkrun").
 */
export function matchParkrunVisits(
  activities: Array<{ name: string; date: string; lat: number; lng: number }>,
  locations: ParkrunLocation[],
  maxKm = PARKRUN_MATCH_KM,
): ParkrunVisit[] {
  const parkrunRuns = activities.filter((a) => PARKRUN_TITLE.test(a.name));
  const visits: ParkrunVisit[] = [];

  for (const run of parkrunRuns) {
    const nameLower = run.name.toLowerCase();

    const named = locations.find((loc) => {
      const short = loc.name.toLowerCase();
      return (
        nameLower.includes(short) ||
        nameLower.includes(loc.slug.replace(/-/g, ' '))
      );
    });
    if (named) {
      visits.push({
        activityName: run.name,
        date: run.date,
        location: named,
        matchKm: distanceKm(run, named),
      });
      continue;
    }

    let best: ParkrunLocation | null = null;
    let bestKm = Infinity;
    for (const loc of locations) {
      const km = distanceKm(run, loc);
      if (km < bestKm) {
        bestKm = km;
        best = loc;
      }
    }
    if (best && bestKm <= maxKm) {
      visits.push({
        activityName: run.name,
        date: run.date,
        location: best,
        matchKm: bestKm,
      });
    }
  }

  return visits;
}

export function letterStatuses(
  locations: ParkrunLocation[],
  visits: ParkrunVisit[],
): Record<string, LetterStatus> {
  const done = new Set(visits.map((v) => v.location.letter));
  const byLetter = new Map<string, ParkrunLocation[]>();
  for (const loc of locations) {
    const list = byLetter.get(loc.letter) ?? [];
    list.push(loc);
    byLetter.set(loc.letter, list);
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
  // Alphabeteer credits first occurrence: oldest first, keep earliest visit per location.
  const sorted = [...visits].sort((a, b) => a.date.localeCompare(b.date));
  for (const v of sorted) {
    if (v.location.letter !== upper) continue;
    if (seen.has(v.location.slug)) continue;
    seen.add(v.location.slug);
    out.push(v);
  }
  return out;
}

/** Which parkrun locations hold a Christmas Day / New Year's Day run: parkrun-special-events.json. */
export interface ParkrunSpecialEventsData {
  updatedAt: string | null;
  /** e.g. "2026/27"; null when unknown. */
  season: string | null;
  source: string;
  /** Location slug → start time, for each day. */
  christmas: Record<string, string>;
  newYear: Record<string, string>;
}

export type SpecialEventKey = 'christmas' | 'newYear';

export interface SpecialEventDay {
  key: SpecialEventKey;
  label: string;
  /** MM-DD of the run, compared against Strava activity dates. */
  monthDay: string;
}

export const SPECIAL_EVENT_DAYS: readonly SpecialEventDay[] = [
  { key: 'christmas', label: 'Christmas Day', monthDay: '12-25' },
  { key: 'newYear', label: "New Year's Day", monthDay: '01-01' },
];

/** Parkrun visits on that day of the year, oldest first. */
export function specialEventVisits(visits: ParkrunVisit[], monthDay: string): ParkrunVisit[] {
  return visits
    .filter((v) => v.date.slice(5, 10) === monthDay)
    .sort((a, b) => a.date.localeCompare(b.date));
}

/** Nearest locations that have announced a run on the special event day, with their start time. */
export function nearestForSpecialEvent(
  locations: ParkrunLocation[],
  times: Record<string, string>,
  origin: LatLng,
  limit = 3,
): Array<ParkrunLocation & { distanceKm: number; time: string }> {
  return locations
    .filter((loc) => Object.hasOwn(times, loc.slug))
    .map((loc) => ({ ...loc, distanceKm: distanceKm(origin, loc), time: times[loc.slug] }))
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .slice(0, limit);
}
