import { useState } from 'react';
import { MAX_COMPARE_PLACES, type ComparePlace } from '../lib/parkrun';

const KEY = 'parkrun-compare-places';

const isPlace = (p: Partial<ComparePlace> | null): p is ComparePlace =>
  typeof p?.label === 'string' && Number.isFinite(p.lat) && Number.isFinite(p.lng);

function load(): ComparePlace[] {
  try {
    const raw: Partial<ComparePlace>[] = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(raw) ? raw.filter(isPlace).slice(0, MAX_COMPARE_PLACES) : [];
  } catch {
    return [];
  }
}

/** The places being compared, remembered on this device only. */
export function useComparePlaces() {
  const [places, setPlaces] = useState(load);

  function update(next: ComparePlace[]) {
    setPlaces(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {}
  }

  return {
    places,
    /** Adding the same name again moves that place. */
    add: ({ label, lat, lng }: ComparePlace) =>
      update([...places.filter((p) => p.label !== label), { label, lat, lng }].slice(0, MAX_COMPARE_PLACES)),
    remove: (label: string) => update(places.filter((p) => p.label !== label)),
  };
}
