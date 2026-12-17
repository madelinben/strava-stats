import type { LatLng, ParkrunLocation } from './parkrun';

export interface PlaceResult {
  label: string;
  /** Extra context shown under the label, for example "parkrun course". */
  sub: string;
  lat: number;
  lng: number;
}

/** Towns and cities as [id, name, lat, lng] (OpenStreetMap/Wikidata; see places-tracker). */
export type TownRow = [string, string, number, number];

const norm = (s: string): string =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[’']/g, '')
    .trim();

/**
 * Offline type-ahead over towns and parkrun courses (many small places only exist as a parkrun
 * course name). Names that start with the text rank above names that merely contain it; towns
 * rank above courses; results are unique by name+rounded position.
 */
export function searchPlaces(
  query: string,
  towns: TownRow[],
  locations: ParkrunLocation[],
  limit = 8,
): PlaceResult[] {
  const q = norm(query);
  if (q.length < 2) return [];
  const scored: { r: PlaceResult; score: number }[] = [];
  const seen = new Set<string>();
  const add = (name: string, sub: string, lat: number, lng: number, base: number) => {
    const n = norm(name);
    const at = n.indexOf(q);
    if (at < 0) return;
    const key = `${n}|${lat.toFixed(2)}|${lng.toFixed(2)}`;
    if (seen.has(key)) return;
    seen.add(key);
    // Match quality first (starts with, word starts with, contains), then source (town, course, nearby).
    const quality = at === 0 ? 0 : n.split(/[\s-]+/).some((w) => w.startsWith(q)) ? 1 : 2;
    const score = quality * 10 + base;
    scored.push({ r: { label: name, sub, lat, lng }, score });
  };
  for (const [, name, lat, lng] of towns) add(name, 'Town or city', lat, lng, 0);
  for (const loc of locations) {
    add(loc.name, 'parkrun course', loc.lat, loc.lng, 1);
    if (norm(loc.location) !== norm(loc.name)) add(loc.location, `Near ${loc.name} parkrun`, loc.lat, loc.lng, 2);
  }
  return scored
    .sort((a, b) => a.score - b.score || a.r.label.localeCompare(b.r.label))
    .slice(0, limit)
    .map((s) => s.r);
}

export const toLatLng = (p: PlaceResult): LatLng => ({ lat: p.lat, lng: p.lng });
