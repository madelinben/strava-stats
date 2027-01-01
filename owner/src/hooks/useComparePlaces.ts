import { useSyncExternalStore } from 'react';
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

// One list for the whole page, so every section sees a change at once.
let current: ComparePlace[] | undefined;
const listeners = new Set<() => void>();
const snapshot = () => (current ??= load());
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}
function update(next: ComparePlace[]) {
  current = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {}
  listeners.forEach((listener) => listener());
}

/** The places being compared, remembered on this device only. */
export function useComparePlaces() {
  const places = useSyncExternalStore(subscribe, snapshot);

  return {
    places,
    /** Adding the same name again moves that place. */
    add: ({ label, lat, lng }: ComparePlace) =>
      update([...places.filter((p) => p.label !== label), { label, lat, lng }].slice(0, MAX_COMPARE_PLACES)),
    remove: (label: string) => update(places.filter((p) => p.label !== label)),
  };
}
