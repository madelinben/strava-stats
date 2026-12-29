import { useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import type { MapPoint } from '../types';
import { ParkrunNearby } from './ParkrunNearby';
import { useParkrunLocations } from '../hooks/useParkrunData';
import { useSearchLocation } from '../hooks/useSearchLocation';
import {
  LETTERS,
  withDistance,
  letterStatuses,
  matchParkrunVisits,
  nearestNewLetter,
  visitsForLetter,
  type LetterStatus,
} from '../lib/parkrun';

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
  const [letter, setLetter] = useState('C');
  const { origin, source, locate } = useSearchLocation();
  const heading = useRef<HTMLHeadingElement>(null);

  const { data, isPending, isError } = useParkrunLocations();

  const visits = useMemo(() => {
    if (!data) return [];
    return matchParkrunVisits(runPoints, data.locations);
  }, [data, runPoints]);

  const statuses = useMemo(() => {
    if (!data) return {} as Record<string, LetterStatus>;
    return letterStatuses(data.locations, visits);
  }, [data, visits]);

  const doneCount = useMemo(
    () => Object.values(statuses).filter((s) => s === 'done').length,
    [statuses],
  );

  const [scope, setScope] = useState<'letter' | 'new'>('letter');
  const candidates = useMemo(() => {
    if (!data) return [];
    const pool = scope === 'letter' ? data.locations.filter((l) => l.letter === letter) : data.locations.filter((l) => statuses[l.letter] === 'todo');
    return withDistance(pool, origin);
  }, [data, letter, origin, scope, statuses]);

  const completedHere = useMemo(
    () => visitsForLetter(visits, letter),
    [visits, letter],
  );

  async function findNearest() {
    if (!data) return;
    const from = source === 'default' ? await locate() : origin;
    const next = nearestNewLetter(data.locations, statuses, from);
    if (!next) return;
    // flushSync so focus lands on the heading after it shows the new letter
    flushSync(() => setLetter(next.letter));
    heading.current?.focus();
  }

  const allDone = !!data && !nearestNewLetter(data.locations, statuses, origin);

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
            disabled={!data || allDone}
          >
            {allDone ? 'Every letter done' : 'Nearest new letter'}
          </button>
        </div>
      </div>

      <p className="search-location-origin">
        <strong>{doneCount}/26</strong> letters done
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
      </div>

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
              .map((v) => `${v.location.name} (${v.date})`)
              .join(' · ')}
          </div>
        ) : null}

        {isPending ? <p className="muted">Loading parkrun list…</p> : null}
        {isError ? (
          <p className="alphabeteer-warn">Could not load parkrun locations.</p>
        ) : null}

        <div className="export-seg pk-scope" role="group" aria-label="Which letters to search">
          <button type="button" className={scope === 'letter' ? 'is-active' : ''} onClick={() => setScope('letter')}>
            Letter {letter}
          </button>
          <button type="button" className={scope === 'new' ? 'is-active' : ''} onClick={() => setScope('new')}>
            Every new letter
          </button>
        </div>

        {!isPending && !isError && data && data.locations.every((l) => l.letter !== letter) && scope === 'letter' ? (
          <p className="muted">
            No parkrun events currently start with <strong>{letter}</strong>
            {letter === 'X' ? ' — X is the classic Alphabeteer gap worldwide right now.' : '.'}
          </p>
        ) : null}

        {data ? (
          <ParkrunNearby
            items={candidates}
            origin={origin}
            allowLetterSort={scope === 'new'}
            note={(loc) => `${scope === 'new' ? `${loc.letter} · ` : ''}${loc.location || loc.country}${loc.country === 'INT' ? ' · abroad' : ` · ${loc.country}`}`}
            emptyHint={scope === 'letter' ? `No ${letter} parkrun in range.` : 'No new letters in range.'}
          />
        ) : null}
      </div>
    </div>
  );
}
