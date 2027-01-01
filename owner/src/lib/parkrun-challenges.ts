import {
  LETTERS,
  type ComparePlace,
  type LatLng,
  type ParkrunLocation,
  type ParkrunVisit,
  letterStatuses,
  withDistance,
} from './parkrun.ts';

/** What a parkrun must be called to fill a slot. */
export type SlotRule = { kind: 'letter'; value: string } | { kind: 'contains'; value: string };

export interface Challenge {
  id: string;
  title: string;
  about: string;
  /** One entry for each parkrun needed. A parkrun fills one slot only. */
  slots: SlotRule[];
}

/** Name used by the Namely challenge. */
export const NAMELY_NAME = 'Benjamin Madelin';

const letters = (word: string): SlotRule[] =>
  [...word.toUpperCase()].filter((c) => LETTERS.includes(c)).map((value) => ({ kind: 'letter', value }));
const names = (...values: string[]): SlotRule[] => values.map((value) => ({ kind: 'contains', value }));

export const CHALLENGES: readonly Challenge[] = [
  { id: 'staying-alive', title: 'Staying Alive', about: 'Three parkruns starting with B and three with G.', slots: letters('BBBGGG') },
  { id: 'parkrun-word', title: 'parkrun', about: 'A parkrun for each letter of the word parkrun.', slots: letters('parkrun') },
  { id: 'pirates', title: 'Pirates', about: 'Seven parkruns starting with C and one with R.', slots: letters('CCCCCCCR') },
  { id: 'namely', title: 'Namely', about: `A parkrun for each letter of ${NAMELY_NAME}.`, slots: letters(NAMELY_NAME) },
  { id: 'compass', title: 'Compass Club', about: 'Parkruns with north, south, east and west in their names.', slots: names('North', 'South', 'East', 'West') },
  { id: 'old-macdonald', title: 'Old MacDonald', about: 'The letters in the Old MacDonald song: E, I, E, I, O.', slots: letters('EIEIO') },
  { id: 'snakes', title: 'Snakes', about: 'Ten parkruns starting with S.', slots: letters('SSSSSSSSSS') },
  { id: 'full-ponty', title: 'The Full Ponty', about: 'Every parkrun with Ponty or Ponte in its name.', slots: names('Pontefract', 'Pontypool', 'Pontypridd', 'Pont y Bala') },
];

export function matchesRule(location: ParkrunLocation, rule: SlotRule): boolean {
  switch (rule.kind) {
    case 'letter':
      return location.letter === rule.value;
    case 'contains':
      return location.name.toLowerCase().includes(rule.value.toLowerCase());
    default: {
      const _exhaustive: never = rule;
      return _exhaustive;
    }
  }
}

export interface FilledSlot {
  rule: SlotRule;
  visit?: ParkrunVisit;
}

/** Fill the slots from visits, oldest first. Running the same parkrun again does not count twice. */
export function fillSlots(challenge: Challenge, visits: ParkrunVisit[]): FilledSlot[] {
  const slots: FilledSlot[] = challenge.slots.map((rule) => ({ rule }));
  const seen = new Set<string>();
  for (const visit of [...visits].sort((a, b) => a.date.localeCompare(b.date))) {
    if (seen.has(visit.location.slug)) continue;
    seen.add(visit.location.slug);
    const open = slots.find((s) => !s.visit && matchesRule(visit.location, s.rule));
    if (open) open.visit = visit;
  }
  return slots;
}

/** Fewest options shown for each thing still to find, and the most. */
const MIN_OPTIONS = 3;
const MAX_OPTIONS = 10;

export interface Remaining {
  rule: SlotRule;
  count: number;
  /** Nearest UK and Ireland parkruns not yet run that would count. */
  options: Array<ParkrunLocation & { distanceKm: number }>;
}

export function remaining(slots: FilledSlot[], locations: ParkrunLocation[], visits: ParkrunVisit[], origin: LatLng): Remaining[] {
  const visited = new Set(visits.map((v) => v.location.slug));
  const open = new Map<string, { rule: SlotRule; count: number }>();
  for (const { rule, visit } of slots) {
    if (visit) continue;
    const entry = open.get(rule.value) ?? { rule, count: 0 };
    entry.count += 1;
    open.set(rule.value, entry);
  }
  const pool = locations.filter((l) => !visited.has(l.slug) && (l.country === 'UK' || l.country === 'IE'));
  return [...open.values()].map(({ rule, count }) => ({
    rule,
    count,
    options: withDistance(pool.filter((l) => matchesRule(l, rule)), origin)
      .sort((a, b) => a.distanceKm - b.distanceKm)
      .slice(0, Math.min(MAX_OPTIONS, Math.max(MIN_OPTIONS, count))),
  }));
}

export interface Goal {
  id: string;
  title: string;
  counts: (location: ParkrunLocation) => boolean;
}

export const ALPHABETEER_ID = 'alphabeteer';

/** Everything still open: a new letter, plus any challenge with an empty slot. */
export function openGoals(locations: ParkrunLocation[], visits: ParkrunVisit[]): Goal[] {
  const statuses = letterStatuses(locations, visits);
  const alphabeteer: Goal = { id: ALPHABETEER_ID, title: 'Alphabeteer', counts: (l) => statuses[l.letter] === 'todo' };
  const challenges = CHALLENGES.flatMap(({ id, title, ...rest }) => {
    const open = fillSlots({ id, title, ...rest }, visits).filter((s) => !s.visit);
    return open.length ? [{ id, title, counts: (l: ParkrunLocation) => open.some((s) => matchesRule(l, s.rule)) }] : [];
  });
  return [...(Object.values(statuses).includes('todo') ? [alphabeteer] : []), ...challenges];
}

export interface Suggestion {
  location: ParkrunLocation & { distanceKm: number };
  from: ComparePlace;
  covers: string[];
}

/** Miles added to every distance, so a few miles do not outweigh an extra challenge. */
const HEAD_START_KM = 16;

/**
 * UK and Ireland parkruns not yet run, best first: challenges covered for the distance from the nearest place.
 * While Alphabeteer is selected, only parkruns with a new letter are suggested.
 */
export function suggestNext(
  locations: ParkrunLocation[],
  visits: ParkrunVisit[],
  goals: Goal[],
  places: ComparePlace[],
  limit = 5,
): Suggestion[] {
  if (!places.length) return [];
  const visited = new Set(visits.map((v) => v.location.slug));
  const main = goals.find((g) => g.id === ALPHABETEER_ID);
  const score = (s: Suggestion) => s.covers.length / (s.location.distanceKm + HEAD_START_KM);
  return locations
    .filter((l) => !visited.has(l.slug) && (l.country === 'UK' || l.country === 'IE') && (!main || main.counts(l)))
    .flatMap((l) => {
      const covers = goals.filter((g) => g.counts(l)).map((g) => g.title);
      if (!covers.length) return [];
      const [best] = places
        .map((from) => ({ from, location: withDistance([l], from)[0] }))
        .sort((a, b) => a.location.distanceKm - b.location.distanceKm);
      return [{ ...best, covers }];
    })
    .sort((a, b) => score(b) - score(a) || a.location.distanceKm - b.location.distanceKm)
    .slice(0, limit);
}
