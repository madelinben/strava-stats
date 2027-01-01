import { createContext, useContext, useState, type ReactNode } from 'react';
import { toLatLng, type PlaceResult } from '../lib/place-search';
import { DEFAULT_LOCATION, type LatLng } from '../lib/parkrun';

export type SearchLocationSource = 'default' | 'browser' | 'place';

export interface SearchLocation {
  /** Where "nearest parkrun" searches start from. */
  origin: LatLng;
  /** Name of the place the user picked; null for the browser's location or the fallback. */
  label: string | null;
  source: SearchLocationSource;
  locating: boolean;
  error: string | null;
  /** Asks the browser and saves the result; resolves the current origin on failure. */
  locate: () => Promise<LatLng>;
  /** A town or course typed and picked by the user: saved like "Use my location". */
  pick: (place: PlaceResult) => void;
}

// Keys keep their original names so a location saved before the split still loads.
const ORIGIN_KEY = 'parkrun-alphabeteer-origin';
const ORIGIN_LABEL_KEY = 'parkrun-alphabeteer-origin-label';

function loadLabel(): string | null {
  try {
    return localStorage.getItem(ORIGIN_LABEL_KEY);
  } catch {
    return null;
  }
}

/** Saved "Use my location" result; null when never set or storage is blocked. */
function loadOrigin(): LatLng | null {
  try {
    const raw = localStorage.getItem(ORIGIN_KEY);
    return raw ? (JSON.parse(raw) as LatLng) : null;
  } catch {
    return null;
  }
}

export function currentPosition(): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('Geolocation is not supported in this browser.'));
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: false,
      timeout: 10000,
      maximumAge: 300000,
    });
  });
}

const SearchLocationContext = createContext<SearchLocation | null>(null);

/** One search location shared by every parkrun section on the Events page. Hierarchy: saved > browser (on click only) > London. */
export function SearchLocationProvider({ children }: { children: ReactNode }) {
  const [saved] = useState(loadOrigin);
  const [origin, setOrigin] = useState<LatLng>(saved ?? DEFAULT_LOCATION);
  const [label, setLabel] = useState<string | null>(loadLabel);
  const [source, setSource] = useState<SearchLocationSource>(
    saved ? (loadLabel() ? 'place' : 'browser') : 'default',
  );
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function pick(place: PlaceResult) {
    const next = toLatLng(place);
    setOrigin(next);
    setLabel(place.label);
    setSource('place');
    setError(null);
    try {
      localStorage.setItem(ORIGIN_KEY, JSON.stringify(next));
      localStorage.setItem(ORIGIN_LABEL_KEY, place.label);
    } catch {}
  }

  async function locate(): Promise<LatLng> {
    setLocating(true);
    setError(null);
    try {
      const pos = await currentPosition();
      const next = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      setOrigin(next);
      setLabel(null);
      setSource('browser');
      try {
        localStorage.setItem(ORIGIN_KEY, JSON.stringify(next));
        localStorage.removeItem(ORIGIN_LABEL_KEY);
      } catch {}
      return next;
    } catch (err) {
      setError(
        err instanceof GeolocationPositionError && err.code === err.PERMISSION_DENIED
          ? 'Location permission denied — using London instead.'
          : err instanceof Error
            ? err.message
            : 'Could not read location — using London instead.',
      );
      return origin;
    } finally {
      setLocating(false);
    }
  }

  return (
    <SearchLocationContext.Provider value={{ origin, label, source, locating, error, locate, pick }}>
      {children}
    </SearchLocationContext.Provider>
  );
}

export function useSearchLocation(): SearchLocation {
  const value = useContext(SearchLocationContext);
  if (!value) throw new Error('useSearchLocation must be used inside <SearchLocationProvider>');
  return value;
}
