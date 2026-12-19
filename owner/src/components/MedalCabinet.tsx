import { lazy, Suspense, useMemo, useState } from 'react';
import type { TrackedEvent } from '../types';
import { useMedals } from '../lib/medals';

const MedalScanner = lazy(() => import('./MedalScanner').then((m) => ({ default: m.MedalScanner })));

type CabinetView = 'wall' | 'carousel' | 'timeline';
const VIEWS: Array<[CabinetView, string]> = [
  ['wall', 'Wall'],
  ['carousel', 'Carousel'],
  ['timeline', 'Timeline'],
];
const VIEW_KEY = 'strava-medal-view';

function readView(): CabinetView {
  try {
    const v = localStorage.getItem(VIEW_KEY);
    return v === 'carousel' || v === 'timeline' ? v : 'wall';
  } catch {
    return 'wall';
  }
}

function shortDate(iso: string): string {
  return new Date(iso + 'T00:00:00').toLocaleDateString('en-GB', { month: 'short', year: 'numeric' });
}

function longDate(iso: string): string {
  return new Date(iso + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
}

/** The medal cabinet: a honeycomb wall of hexagonal frames, a left-to-right carousel, or a vertical
 * timeline trail. Newest first in every view. An empty frame invites a scan. */
export function MedalCabinet({ events }: { events: TrackedEvent[] }) {
  const scanned = useMedals();
  const [scanning, setScanning] = useState<TrackedEvent | null>(null);
  const [view, setViewState] = useState<CabinetView>(readView);
  const newestFirst = useMemo(() => [...events].sort((a, b) => b.date.localeCompare(a.date)), [events]);
  if (!events.length) return null;

  const setView = (v: CabinetView) => {
    setViewState(v);
    try {
      localStorage.setItem(VIEW_KEY, v);
    } catch {
      /* the choice still applies for this visit */
    }
  };
  const medalFor = (e: TrackedEvent) => scanned[e.id] ?? (e.medalUrl ? `${import.meta.env.BASE_URL}${e.medalUrl}` : null);
  const count = events.filter(medalFor).length;

  const hex = (e: TrackedEvent, className = '') => {
    const src = medalFor(e);
    return (
      <button
        key={e.id}
        type="button"
        className={`hex-frame${src ? ' has-medal' : ''} ${className}`}
        onClick={() => setScanning(e)}
        aria-label={src ? `${e.title} medal: change it` : `Add the ${e.title} medal`}
      >
        <span className="hex-inner">
          {src ? <img src={src} alt="" /> : <span className="hex-add" aria-hidden="true">+</span>}
        </span>
        <span className="hex-caption">
          <b>{e.title}</b>
          <small>{shortDate(e.date)}</small>
        </span>
      </button>
    );
  };

  return (
    <section id="medal-cabinet">
      <h2>Medal cabinet</h2>
      <div className="medal-head">
        <p className="muted">
          {count} of {events.length} medal{events.length === 1 ? '' : 's'} on the wall. Tap a frame to scan a medal in.
        </p>
        <div className="export-seg" role="group" aria-label="Medal cabinet view">
          {VIEWS.map(([id, label]) => (
            <button key={id} type="button" className={view === id ? 'is-active' : ''} aria-pressed={view === id} onClick={() => setView(id)}>
              {label}
            </button>
          ))}
        </div>
      </div>

      {view === 'wall' ? <div className="honeycomb">{newestFirst.map((e) => hex(e))}</div> : null}

      {view === 'carousel' ? (
        <div className="medal-carousel" aria-label="Medals, newest first">
          {newestFirst.map((e) => hex(e, 'carousel-frame'))}
        </div>
      ) : null}

      {view === 'timeline' ? (
        <ol className="medal-timeline" aria-label="Medal timeline, newest first">
          {newestFirst.map((e) => {
            const src = medalFor(e);
            return (
              <li key={e.id} className={`timeline-item${src ? ' has-medal' : ''}`}>
                <span className="timeline-dot" aria-hidden="true" />
                <button
                  type="button"
                  className="timeline-card"
                  onClick={() => setScanning(e)}
                  aria-label={src ? `${e.title} medal: change it` : `Add the ${e.title} medal`}
                >
                  <span className="timeline-hex hex-inner">
                    {src ? <img src={src} alt="" /> : <span className="hex-add" aria-hidden="true">+</span>}
                  </span>
                  <span className="timeline-text">
                    <small>{longDate(e.date)}</small>
                    <b>{e.title}</b>
                    <small>
                      {e.distanceKm} km {e.activityType}
                      {src ? '' : ' · no medal yet'}
                    </small>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      ) : null}

      {scanning ? (
        <Suspense fallback={null}>
          <MedalScanner event={scanning} hasMedal={Boolean(scanned[scanning.id])} onClose={() => setScanning(null)} />
        </Suspense>
      ) : null}
    </section>
  );
}
