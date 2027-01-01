import { useMemo, useState } from 'react';
import type { MapPoint } from '../types';
import { PlaceSearch } from './PlaceSearch';
import { useComparePlaces } from '../hooks/useComparePlaces';
import { useParkrunLocations } from '../hooks/useParkrunData';
import { currentPosition } from '../hooks/useSearchLocation';
import {
  MAX_COMPARE_PLACES,
  compareLetters,
  formatMiles,
  letterStatuses,
  matchParkrunVisits,
  type LetterComparison,
} from '../lib/parkrun';

function CompareRow({ row: { letter, best, others } }: { row: LetterComparison }) {
  return (
    <li>
      <div className="alphabeteer-rank">{letter}</div>
      <div className="alphabeteer-meta">
        <a href={best.location.url} target="_blank" rel="noreferrer">
          {best.location.name}
        </a>
        {others.map(({ place, location }) => (
          <div key={place.label} className="muted">
            From {place.label}: {location.name}, {formatMiles(location.distanceKm)}
          </div>
        ))}
      </div>
      <div className="alphabeteer-dist">{formatMiles(best.location.distanceKm)}</div>
    </li>
  );
}

/** Pick two or more places and see which one is nearest for each letter still to do. */
export function ParkrunCompare({ runPoints }: { runPoints: MapPoint[] }) {
  const { data, isPending, isError } = useParkrunLocations();
  const { places, add, remove } = useComparePlaces();
  const [error, setError] = useState(false);
  const full = places.length >= MAX_COMPARE_PLACES;

  const rows = useMemo(() => {
    if (!data || places.length < 2) return [];
    return compareLetters(data.locations, letterStatuses(data.locations, matchParkrunVisits(runPoints, data.locations)), places);
  }, [data, places, runPoints]);

  async function addCurrent() {
    try {
      const { coords } = await currentPosition();
      setError(false);
      add({ label: 'My location', lat: coords.latitude, lng: coords.longitude });
    } catch {
      setError(true);
    }
  }

  return (
    <div className="card">
      <p className="muted" style={{ margin: '0 0 12px' }}>
        Add the places you run from, such as home and family. See which is nearer for each letter you still need.
        Places stay on this device.
      </p>

      {data && !full ? (
        <>
          <PlaceSearch locations={data.locations} onPick={add} clearOnPick />
          <button type="button" className="btn-location" onClick={() => void addCurrent()}>
            Add my location
          </button>
        </>
      ) : null}
      {full ? <p className="muted">You can compare {MAX_COMPARE_PLACES} places. Remove one to add another.</p> : null}
      {error ? (
        <p className="alphabeteer-warn" role="alert">
          We could not find your location. Search for a town instead.
        </p>
      ) : null}
      {isPending ? <p className="muted">Loading parkrun list…</p> : null}
      {isError ? <p className="alphabeteer-warn">Could not load parkrun locations.</p> : null}

      {places.length > 0 ? (
        <ul className="pc-places" aria-label="Places to compare">
          {places.map((p) => (
            <li key={p.label}>
              <button type="button" onClick={() => remove(p.label)} aria-label={`${p.label}, remove`}>
                {p.label} <span aria-hidden="true">✕</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      <p className="muted" role="status">
        {places.length < 2
          ? `Add ${places.length === 0 ? 'two places' : 'one more place'} to compare.`
          : data
            ? places.map((p) => `${p.label} is nearest for ${rows.filter((r) => r.best.place.label === p.label).length}`).join(', ')
            : ''}
      </p>

      {places.map((p) => {
        const nearest = rows.filter((r) => r.best.place.label === p.label);
        return nearest.length > 0 ? (
          <div key={p.label} className="pc-group">
            <h3>Nearer to {p.label}</h3>
            <ul className="alphabeteer-list">
              {nearest.map((row) => (
                <CompareRow key={row.letter} row={row} />
              ))}
            </ul>
          </div>
        ) : null;
      })}
      {rows.length > 0 ? <p className="muted">Distances are straight lines, so check the journey before you choose.</p> : null}
    </div>
  );
}
