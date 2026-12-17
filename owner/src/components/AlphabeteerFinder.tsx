import { useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useQuery } from '@tanstack/react-query';
import { MdAcUnit, MdCelebration } from 'react-icons/md';
import type { IconType } from 'react-icons';
import type { MapPoint } from '../types';
import { PlaceSearch } from './PlaceSearch';
import { toLatLng, type PlaceResult } from '../lib/place-search';
import {
  DEFAULT_LOCATION,
  FESTIVE_DAYS,
  LETTERS,
  festiveVisits,
  formatDistance,
  letterStatuses,
  matchParkrunVisits,
  nearestFestive,
  nearestForLetter,
  nearestNewLetter,
  visitsForLetter,
  type FestiveData,
  type FestiveKey,
  type LatLng,
  type LetterStatus,
  type ParkrunsData,
} from '../lib/parkrun';

async function fetchParkruns(): Promise<ParkrunsData> {
  const url = `${import.meta.env.BASE_URL}data/parkrun-locations.json`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Could not load parkrun list (${res.status})`);
  return res.json() as Promise<ParkrunsData>;
}

/** Missing file (older deploys) reads as "no list yet" rather than an error. */
async function fetchFestive(): Promise<FestiveData | null> {
  const url = `${import.meta.env.BASE_URL}data/parkrun-special-events.json`;
  const res = await fetch(url);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Could not load festive parkrun list (${res.status})`);
  return res.json() as Promise<FestiveData>;
}

const FESTIVE_ICONS: Record<FestiveKey, IconType> = {
  christmas: MdAcUnit,
  newYear: MdCelebration,
};

type LocationSource = 'default' | 'browser' | 'place';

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

function currentPosition(): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('Geolocation is not supported in this browser.'));
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: false,
      timeout: 10000,
      maximumAge: 300000,
    });
  });
}

function statusClass(status: LetterStatus): string {
  switch (status) {
    case 'done':
      return 'letter-done';
    case 'todo':
      return 'letter-todo';
    case 'abroad':
      return 'letter-abroad';
    default: {
      const _exhaustive: never = status;
      return _exhaustive;
    }
  }
}

export function AlphabeteerFinder({ runPoints }: { runPoints: MapPoint[] }) {
  // A letter A–Z, or a festive cell key ('christmas' / 'newYear')
  const [letter, setLetter] = useState('C');
  // Location hierarchy: saved > browser (on click only) > London
  const [saved] = useState(loadOrigin);
  const [origin, setOrigin] = useState<LatLng>(saved ?? DEFAULT_LOCATION);
  const [originLabel, setOriginLabel] = useState<string | null>(loadLabel);
  const [locationSource, setLocationSource] = useState<LocationSource>(
    saved ? (loadLabel() ? 'place' : 'browser') : 'default',
  );
  const heading = useRef<HTMLHeadingElement>(null);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);

  const { data, isPending, isError } = useQuery({
    queryKey: ['parkruns'],
    queryFn: fetchParkruns,
  });

  const festiveQuery = useQuery({
    queryKey: ['parkruns-festive'],
    queryFn: fetchFestive,
  });

  const visits = useMemo(() => {
    if (!data) return [];
    return matchParkrunVisits(runPoints, data.events);
  }, [data, runPoints]);

  const statuses = useMemo(() => {
    if (!data) return {} as Record<string, LetterStatus>;
    return letterStatuses(data.events, visits);
  }, [data, visits]);

  const doneCount = useMemo(
    () => Object.values(statuses).filter((s) => s === 'done').length,
    [statuses],
  );

  const festive = FESTIVE_DAYS.find((d) => d.key === letter);

  const festiveDone = useMemo(() => {
    const out = {} as Record<FestiveKey, boolean>;
    for (const d of FESTIVE_DAYS) out[d.key] = festiveVisits(visits, d.monthDay).length > 0;
    return out;
  }, [visits]);

  const nearest = useMemo(() => {
    if (!data || festive) return [];
    return nearestForLetter(data.events, letter, origin, 3);
  }, [data, festive, letter, origin]);

  const nearestFestiveEvents = useMemo(() => {
    if (!data || !festive || !festiveQuery.data) return [];
    return nearestFestive(data.events, festiveQuery.data[festive.key], origin, 3);
  }, [data, festive, festiveQuery.data, origin]);

  const festiveCompleted = useMemo(
    () => (festive ? festiveVisits(visits, festive.monthDay) : []),
    [festive, visits],
  );

  const completedHere = useMemo(
    () => visitsForLetter(visits, letter),
    [visits, letter],
  );

  /** A town or course typed and picked by the user: saved like "Use my location". */
  function pickPlace(place: PlaceResult) {
    const next = toLatLng(place);
    setOrigin(next);
    setOriginLabel(place.label);
    setLocationSource('place');
    setLocationError(null);
    try {
      localStorage.setItem(ORIGIN_KEY, JSON.stringify(next));
      localStorage.setItem(ORIGIN_LABEL_KEY, place.label);
    } catch {}
  }

  /** Asks the browser and saves the result; resolves the current origin on failure. */
  async function locate(): Promise<LatLng> {
    setLocating(true);
    setLocationError(null);
    try {
      const pos = await currentPosition();
      const next = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      setOrigin(next);
      setOriginLabel(null);
      setLocationSource('browser');
      try {
        localStorage.setItem(ORIGIN_KEY, JSON.stringify(next));
        localStorage.removeItem(ORIGIN_LABEL_KEY);
      } catch {}
      return next;
    } catch (err) {
      setLocationError(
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

  async function findNearest() {
    if (!data) return;
    const from = locationSource === 'default' ? await locate() : origin;
    const next = nearestNewLetter(data.events, statuses, from);
    if (!next) return;
    // flushSync so focus lands on the heading after it shows the new letter
    flushSync(() => setLetter(next.letter));
    heading.current?.focus();
  }

  const allDone = !!data && !nearestNewLetter(data.events, statuses, origin);

  return (
    <div className="card alphabeteer">
      <div className="alphabeteer-header">
        <div>
          <h3 style={{ marginBottom: 4 }}>Parkrun Alphabeteer finder</h3>
          <p className="muted" style={{ margin: 0 }}>
            A–Z challenge progress from Strava runs with &quot;Parkrun&quot; in the
            title (matched to courses by start location — titles like &quot;Parkrun
            19&quot; still work). Tap a letter for the nearest remaining options.
            {data ? ` · ${data.region}` : ''}
          </p>
        </div>
        <div className="alphabeteer-actions">
          <button
            type="button"
            className="btn-location"
            onClick={findNearest}
            disabled={!data || locating || allDone}
          >
            {allDone ? 'Every letter done' : 'Nearest new letter'}
          </button>
          <button type="button" className="btn-location" onClick={locate} disabled={locating}>
            {locating ? 'Locating…' : 'Use my location'}
          </button>
        </div>
      </div>

      {data ? <PlaceSearch events={data.events} onPick={pickPlace} /> : null}

      <p className="alphabeteer-origin">
        {locationSource === 'place'
          ? `Searching from ${originLabel ?? 'chosen place'}`
          : locationSource === 'browser'
            ? 'Your location'
            : 'Fallback · London'}{' '}
        ·{' '}
        {origin.lat.toFixed(4)}, {origin.lng.toFixed(4)}
        {' · '}
        <strong>{doneCount}/26</strong> letters done
        {locationError ? (
          <>
            <br />
            <span className="alphabeteer-warn">{locationError}</span>
          </>
        ) : null}
      </p>

      <div className="letter-legend">
        <span>
          <i className="legend-swatch letter-done" /> Done
        </span>
        <span>
          <i className="legend-swatch letter-todo" /> Not yet
        </span>
        <span>
          <i className="legend-swatch letter-abroad" /> Abroad / unavailable
        </span>
      </div>

      <div className="letter-grid" role="group" aria-label="Alphabet letters">
        {LETTERS.map((l) => {
          const status = statuses[l] ?? 'todo';
          return (
            <button
              key={l}
              type="button"
              className={`letter-btn ${statusClass(status)}${letter === l ? ' is-active' : ''}`}
              onClick={() => setLetter(l)}
              aria-pressed={letter === l}
              title={
                status === 'done'
                  ? `${l} done`
                  : status === 'abroad'
                    ? `${l} — no UK/Ireland event (or none at all)`
                    : `${l} — not done yet`
              }
            >
              {l}
            </button>
          );
        })}
        {FESTIVE_DAYS.map((d) => {
          const Icon = FESTIVE_ICONS[d.key];
          const done = festiveDone[d.key];
          return (
            <button
              key={d.key}
              type="button"
              className={`letter-btn festive-btn ${done ? 'letter-done' : 'letter-todo'}${letter === d.key ? ' is-active' : ''}`}
              onClick={() => setLetter(d.key)}
              aria-pressed={letter === d.key}
              aria-label={`${d.label} parkrun — ${done ? 'done' : 'not done yet'}`}
              title={`${d.label} parkrun — ${done ? 'done' : 'not done yet'}`}
            >
              <Icon aria-hidden="true" />
            </button>
          );
        })}
      </div>

      {festive ? (
        <div className="alphabeteer-results">
          <h3 className="alphabeteer-letter-heading" ref={heading} tabIndex={-1}>
            <span>{festive.label}</span>
            {festiveDone[festive.key] ? (
              <span className="status-pill status-met" style={{ marginLeft: 8 }}>
                done
              </span>
            ) : null}
          </h3>

          {festiveCompleted.length > 0 ? (
            <div className="alphabeteer-done-box">
              <strong>Completed:</strong>{' '}
              {festiveCompleted.map((v) => `${v.event.name} (${v.date})`).join(' · ')}
            </div>
          ) : null}

          {isPending || festiveQuery.isPending ? (
            <p className="muted">Loading {festive.label} events…</p>
          ) : null}
          {isError || festiveQuery.isError ? (
            <p className="alphabeteer-warn">Could not load {festive.label} events.</p>
          ) : null}

          {data && festiveQuery.isSuccess && nearestFestiveEvents.length === 0 ? (
            <p className="muted">
              No {festive.label} parkruns listed yet. parkrun publishes them on its
              special events page in late autumn.
            </p>
          ) : null}

          {nearestFestiveEvents.length > 0 ? (
            <>
              <p className="muted" style={{ marginBottom: 8 }}>
                Nearest events running on {festive.label}
                {festiveQuery.data?.season ? ` ${festiveQuery.data.season}` : ''}
                {festiveQuery.data?.updatedAt
                  ? ` (list from ${new Date(festiveQuery.data.updatedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })})`
                  : ''}
                . Usually a 9am start — check the event page before you go.
              </p>
              <ul className="alphabeteer-list">
                {nearestFestiveEvents.map((event, i) => (
                  <li key={event.slug}>
                    <div className="alphabeteer-rank">{i + 1}</div>
                    <div className="alphabeteer-meta">
                      <a href={event.url} target="_blank" rel="noreferrer">
                        {event.name}
                      </a>
                      <div className="muted">
                        {event.time} start · {event.location || event.country}
                      </div>
                    </div>
                    <div className="alphabeteer-dist">{formatDistance(event.distanceKm)}</div>
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </div>
      ) : (
        <div className="alphabeteer-results">
          <h3 className="alphabeteer-letter-heading" ref={heading} tabIndex={-1}>
            Letter <span>{letter}</span>
            {statuses[letter] === 'done' ? (
              <span className="status-pill status-met" style={{ marginLeft: 8 }}>
                done
              </span>
            ) : null}
          </h3>

          {completedHere.length > 0 ? (
            <div className="alphabeteer-done-box">
              <strong>Completed:</strong>{' '}
              {completedHere
                .map((v) => `${v.event.name} (${v.date})`)
                .join(' · ')}
            </div>
          ) : null}

          {isPending ? <p className="muted">Loading parkrun list…</p> : null}
          {isError ? (
            <p className="alphabeteer-warn">Could not load parkrun locations.</p>
          ) : null}

          {!isPending && !isError && nearest.length === 0 ? (
            <p className="muted">
              No parkrun events currently start with <strong>{letter}</strong>
              {letter === 'X'
                ? ' — X is the classic Alphabeteer gap worldwide right now.'
                : '.'}
            </p>
          ) : null}

          {nearest.length > 0 ? (
            <>
              <p className="muted" style={{ marginBottom: 8 }}>
                Nearest options from your location
              </p>
              <ul className="alphabeteer-list">
                {nearest.map((event, i) => (
                  <li key={event.slug}>
                    <div className="alphabeteer-rank">{i + 1}</div>
                    <div className="alphabeteer-meta">
                      <a href={event.url} target="_blank" rel="noreferrer">
                        {event.name}
                      </a>
                      <div className="muted">
                        {event.location || event.country}
                        {event.country === 'INT' ? ' · abroad' : ` · ${event.country}`}
                      </div>
                    </div>
                    <div className="alphabeteer-dist">
                      {formatDistance(event.distanceKm)}
                    </div>
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </div>
      )}
    </div>
  );
}
