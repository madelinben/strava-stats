import { useMemo } from 'react';
import type { GalleryPhoto } from '../lib/gallery';
import { pickEvenly, recapByYear } from '../lib/photo-art';
import { PhotoStrip } from './PhotoStrip';
import { PhotoWord } from './PhotoWord';

/** A year headline and one card per month, each titled in letters made of that period's photos. */
export function PhotoRecap({ photos, onOpen }: { photos: GalleryPhoto[]; onOpen: (key: string) => void }) {
  const years = useMemo(() => recapByYear(photos), [photos]);
  return (
    <div className="photo-recap">
      {years.map((y) => (
        <section key={y.year} className="photo-recap-year" aria-label={`${y.year} photo recap`}>
          <div className="photo-recap-head">
            <PhotoWord text={String(y.year)} urls={pickEvenly(y.photos, 4).map((p) => p.url)} height={96} />
            <p className="muted">
              {y.photos.length} photo{y.photos.length === 1 ? '' : 's'} · {y.months.length} month
              {y.months.length === 1 ? '' : 's'}
            </p>
          </div>
          <ul className="photo-recap-months">
            {y.months.map((m) => (
              <li key={m.month}>
                <button
                  type="button"
                  className="photo-recap-month"
                  onClick={() => onOpen(m.photos[0].key)}
                  aria-label={`${m.label} ${y.year}, ${m.photos.length} photo${m.photos.length === 1 ? '' : 's'}, open`}
                >
                  <PhotoWord text={m.label} urls={pickEvenly(m.photos, 3).map((p) => p.url)} height={56} />
                  <PhotoStrip urls={pickEvenly(m.photos, 3).map((p) => p.url)} className="photo-recap-strip" />
                  <span className="photo-recap-count">
                    {m.photos.length} photo{m.photos.length === 1 ? '' : 's'}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
