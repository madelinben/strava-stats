import { lazy, Suspense, useState } from 'react';
import type { TrackedEvent } from '../types';
import { useMedals } from '../lib/medals';

const MedalScanner = lazy(() => import('./MedalScanner').then((m) => ({ default: m.MedalScanner })));

function shortDate(iso: string): string {
  return new Date(iso + 'T00:00:00').toLocaleDateString('en-GB', { month: 'short', year: 'numeric' });
}

/** The honeycomb medal wall: each completed event gets a hexagonal frame, like the modular
 * honeycomb hangers people use to display finisher medals. An empty frame invites a scan. */
export function MedalCabinet({ events }: { events: TrackedEvent[] }) {
  const scanned = useMedals();
  const [scanning, setScanning] = useState<TrackedEvent | null>(null);
  if (!events.length) return null;
  const medalFor = (e: TrackedEvent) => scanned[e.id] ?? (e.medalUrl ? `${import.meta.env.BASE_URL}${e.medalUrl}` : null);
  const count = events.filter(medalFor).length;

  return (
    <section id="medal-cabinet">
      <h2>Medal cabinet</h2>
      <p className="muted">
        {count} of {events.length} medal{events.length === 1 ? '' : 's'} on the wall. Tap a frame to scan a medal in.
      </p>
      <div className="honeycomb">
        {events.map((e) => {
          const src = medalFor(e);
          return (
            <button
              key={e.id}
              type="button"
              className={`hex-frame${src ? ' has-medal' : ''}`}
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
        })}
      </div>
      {scanning ? (
        <Suspense fallback={null}>
          <MedalScanner event={scanning} hasMedal={Boolean(scanned[scanning.id])} onClose={() => setScanning(null)} />
        </Suspense>
      ) : null}
    </section>
  );
}
