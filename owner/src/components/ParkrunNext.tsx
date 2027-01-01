import { useMemo, useState } from 'react';
import type { MapPoint } from '../types';
import { PlaceSearch } from './PlaceSearch';
import { useComparePlaces } from '../hooks/useComparePlaces';
import { useParkrunLocations } from '../hooks/useParkrunData';
import { useSearchLocation } from '../hooks/useSearchLocation';
import { formatMiles, matchParkrunVisits } from '../lib/parkrun';
import { openGoals, suggestNext } from '../lib/parkrun-challenges';

const OFF_PLACES = 'parkrun-next-places-off';
const OFF_GOALS = 'parkrun-next-goals-off';

/** What has been switched off, remembered on this device. Anything new starts switched on. */
function useSwitchedOff(key: string) {
  const [off, setOff] = useState<string[]>(() => {
    try {
      const raw: string[] = JSON.parse(localStorage.getItem(key) ?? '[]');
      return Array.isArray(raw) ? raw : [];
    } catch {
      return [];
    }
  });

  function toggle(id: string) {
    const next = off.includes(id) ? off.filter((x) => x !== id) : [...off, id];
    setOff(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {}
  }

  return { isOn: (id: string) => !off.includes(id), toggle };
}

/** The best parkrun to run next, for the chosen places and challenges. */
export function ParkrunNext({ runPoints }: { runPoints: MapPoint[] }) {
  const { data, isPending, isError } = useParkrunLocations();
  const { origin } = useSearchLocation();
  const { places, add } = useComparePlaces();
  const placeSwitch = useSwitchedOff(OFF_PLACES);
  const goalSwitch = useSwitchedOff(OFF_GOALS);

  const visits = useMemo(() => (data ? matchParkrunVisits(runPoints, data.locations) : []), [data, runPoints]);
  const goals = useMemo(() => (data ? openGoals(data.locations, visits) : []), [data, visits]);

  const chosen = places.filter((p) => placeSwitch.isOn(p.label));
  const from = chosen.length ? chosen : [{ label: 'your location', ...origin }];
  const wanted = goals.filter((g) => goalSwitch.isOn(g.id));
  const [best, ...rest] = data ? suggestNext(data.locations, visits, wanted, from) : [];

  return (
    <div className="card">
      {isPending ? <p className="muted">Loading parkrun list…</p> : null}
      {isError ? <p className="alphabeteer-warn">Could not load parkrun locations.</p> : null}

      {data ? <PlaceSearch locations={data.locations} onPick={add} clearOnPick /> : null}
      {places.length > 0 ? (
        <ul className="pc-places" aria-label="Places to start from">
          {places.map((p) => (
            <li key={p.label}>
              <button type="button" aria-pressed={placeSwitch.isOn(p.label)} onClick={() => placeSwitch.toggle(p.label)}>
                {p.label}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {chosen.length === 0 ? <p className="muted">Using your location. Add or switch on places to use them instead.</p> : null}

      <ul className="pc-places" aria-label="Challenges to count">
        {goals.map((g) => (
          <li key={g.id}>
            <button type="button" aria-pressed={goalSwitch.isOn(g.id)} onClick={() => goalSwitch.toggle(g.id)}>
              {g.title}
            </button>
          </li>
        ))}
      </ul>

      <div role="status">
        {best ? (
          <>
            <p className="pk-next-pick">
              <a href={best.location.url} target="_blank" rel="noreferrer">
                {best.location.name}
              </a>
            </p>
            <p style={{ margin: 0 }}>
              {formatMiles(best.location.distanceKm)} from {best.from.label}. Counts for {best.covers.length}:{' '}
              {best.covers.join(', ')}.
            </p>
          </>
        ) : data ? (
          <p className="muted">Switch on a challenge to get a suggestion.</p>
        ) : null}
      </div>

      {rest.length > 0 ? (
        <>
          <h3>Also good</h3>
          <ul className="alphabeteer-list">
            {rest.map(({ location, from: place, covers }) => (
              <li key={location.slug}>
                <div className="alphabeteer-rank">{covers.length}</div>
                <div className="alphabeteer-meta">
                  <a href={location.url} target="_blank" rel="noreferrer">
                    {location.name}
                  </a>
                  <div className="muted">
                    From {place.label}: {covers.join(', ')}
                  </div>
                </div>
                <div className="alphabeteer-dist">{formatMiles(location.distanceKm)}</div>
              </li>
            ))}
          </ul>
        </>
      ) : null}
      <p className="muted">
        Picks the most challenges for the distance, in a straight line. With Alphabeteer on, every pick is a new letter.
      </p>
    </div>
  );
}
