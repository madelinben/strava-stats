import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useArtImages } from '../hooks/useArtImages';
import { MONTH_ABBR, type Palette } from '../lib/draw-kit';
import { MEDIA_POSTER, drawEventWall, drawMonthPoster, drawYearPoster, type MediaScene } from '../lib/media-draw';
import { dayCells, mediaDays, totalsTo } from '../lib/media-year';
import { usePhotos } from '../lib/photos';
import type { ActivityLite, SportRoute, TrackedEvent } from '../types';
import { MediaPlayer } from './MediaPlayer';
import { RoutePlayer } from './RoutePlayer';

type Kind = 'routes' | 'year' | 'month' | 'events';
const KINDS: Array<[Kind, string]> = [
  ['routes', 'Routes'],
  ['year', 'Photo year'],
  ['month', 'Photo month'],
  ['events', 'Big events'],
];
const PICKS_KEY = 'strava-highlight-photos';
/** Posters are saved at twice their drawn size, so the small pictures stay sharp. */
const SAVE_SCALE = 2;

function loadPicks(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(PICKS_KEY) ?? '{}') as Record<string, string>;
  } catch {
    return {};
  }
}

interface Props {
  year: number;
  /** Activities of the selected type. */
  log: ActivityLite[];
  /** Every activity of the year, to match events. */
  fullLog: ActivityLite[];
  previousLog: ActivityLite[] | null;
  events: TrackedEvent[];
  routes: Array<SportRoute & { bucketId: string }>;
  /** Months of the year so far, 0-11. */
  months: number[];
  label: string;
  /** The routes poster and its download. */
  routesPoster: ReactNode;
  onDownloadRoutes: () => Promise<void>;
  hasRoutes: boolean;
}

function savePng(canvas: HTMLCanvasElement, filename: string): Promise<void> {
  return new Promise((resolve) =>
    canvas.toBlob((blob) => {
      if (blob) {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = filename;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      }
      resolve();
    }, 'image/png'),
  );
}

/** Every poster and video of a year: pick a design, change its options, save it or play it. */
export function YearGraphics(props: Props) {
  const { year, log, fullLog, previousLog, events, routes, months, label, routesPoster, onDownloadRoutes, hasRoutes } = props;
  const { data: photoFile } = usePhotos();
  const [kind, setKind] = useState<Kind>('routes');
  const [palette, setPalette] = useState<Palette>('cream');
  const [eventsOnly, setEventsOnly] = useState(false);
  const [chosenMonth, setChosenMonth] = useState<number | null>(null);
  const [picks, setPicks] = useState(loadPicks);
  const [saving, setSaving] = useState(false);
  const [video, setVideo] = useState<'routes' | 'photos' | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const days = useMemo(
    () => mediaDays({ log, fullLog, events, photos: photoFile?.byActivity ?? {}, eventsOnly, picks }),
    [log, fullLog, events, photoFile, eventsOnly, picks],
  );
  const wanted = useMemo(
    // The video shows up to four pictures a day, the posters only the highlight.
    () => (kind === 'routes' && !video ? [] : [...new Set(days.flatMap((d) => d.photos.slice(0, video === 'photos' ? 4 : 1)))]),
    [days, kind, video],
  );
  const { images, loading } = useArtImages(wanted);
  // Newest month with a big event, else with a photo, else the newest month.
  const month =
    chosenMonth !== null && months.includes(chosenMonth)
      ? chosenMonth
      : (days.filter((d) => d.isEvent).at(-1)?.month ?? days.at(-1)?.month ?? months.at(-1) ?? 0);

  const cells = useMemo(() => dayCells(log, routes), [log, routes]);
  const scene = useMemo<MediaScene>(
    () => ({ year, label: label.toUpperCase(), days, cells, images, palette }),
    [year, label, days, cells, images, palette],
  );
  const draw = useMemo(
    () => (ctx: CanvasRenderingContext2D) => {
      if (kind === 'year') drawYearPoster(ctx, scene, totalsTo(log, days, `${year}-12-31`));
      else if (kind === 'month') drawMonthPoster(ctx, scene, month);
      else if (kind === 'events') drawEventWall(ctx, scene);
    },
    [kind, scene, log, days, year, month],
  );
  const nothing = kind === 'events' ? !days.some((d) => d.isEvent) : kind === 'year' && !log.length;

  useEffect(() => {
    const ctx = canvasRef.current?.getContext('2d');
    if (ctx && !loading) draw(ctx);
  }, [draw, loading, nothing]);

  const download = async () => {
    setSaving(true);
    try {
      if (kind === 'routes') return await onDownloadRoutes();
      const c = document.createElement('canvas');
      c.width = MEDIA_POSTER.w * SAVE_SCALE;
      c.height = MEDIA_POSTER.h * SAVE_SCALE;
      const ctx = c.getContext('2d')!;
      ctx.scale(SAVE_SCALE, SAVE_SCALE);
      draw(ctx);
      const name = { year: `photo-year-${year}`, month: `photo-month-${year}-${String(month + 1).padStart(2, '0')}`, events: `big-events-${year}` }[kind];
      await savePng(c, `${name}.png`);
    } finally {
      setSaving(false);
    }
  };

  const pick = (date: string, url: string) => {
    const next = { ...picks, [date]: url };
    setPicks(next);
    try {
      localStorage.setItem(PICKS_KEY, JSON.stringify(next));
    } catch {
      // Storage blocked: the choice lasts until the page closes.
    }
  };

  // Listed in calendar order with their photos in a fixed order, so choosing one does not move the others.
  const choices = useMemo(
    () =>
      mediaDays({ log, fullLog, events, photos: photoFile?.byActivity ?? {}, eventsOnly }).filter(
        (d) => d.photos.length > 1 && (kind === 'month' ? d.month === month : kind === 'events' ? d.isEvent : true),
      ),
    [log, fullLog, events, photoFile, eventsOnly, kind, month],
  );
  const videoReady = video === 'photos' && !loading;

  return (
    <>
      <div className="yr-card yr-poster-card">
        <div className="yr-pills" role="group" aria-label="Poster design">
          {KINDS.map(([id, text]) => (
            <button key={id} type="button" aria-pressed={kind === id} onClick={() => setKind(id)}>
              {text}
            </button>
          ))}
        </div>

        {kind === 'routes' ? (
          routesPoster
        ) : nothing ? (
          <p className="yr-unit yr-nothing">
            {kind === 'events'
              ? `No completed events in ${year} yet. They appear here once you finish one.`
              : `No photos or completed events in ${year} yet. Photos you add on Strava appear after the next sync.`}
          </p>
        ) : (
          <div className="yr-poster">
            <canvas
              ref={canvasRef}
              width={MEDIA_POSTER.w}
              height={MEDIA_POSTER.h}
              role="img"
              aria-label={`${KINDS.find(([id]) => id === kind)![1]} poster, ${kind === 'month' ? `${MONTH_ABBR[month]} ` : ''}${year}`}
              data-ready={!loading}
            />
          </div>
        )}

        {kind === 'month' ? (
          <div className="yr-pills" role="group" aria-label="Month">
            {months.map((m) => (
              <button key={m} type="button" aria-pressed={m === month} onClick={() => setChosenMonth(m)}>
                {MONTH_ABBR[m]}
              </button>
            ))}
          </div>
        ) : null}

        {kind !== 'routes' ? (
          <div className="yr-pills" role="group" aria-label="Poster options">
            <button type="button" aria-pressed={palette === 'cream'} onClick={() => setPalette('cream')}>
              Cream
            </button>
            <button type="button" aria-pressed={palette === 'night'} onClick={() => setPalette('night')}>
              Night
            </button>
            {kind !== 'events' ? (
              <button type="button" aria-pressed={eventsOnly} onClick={() => setEventsOnly((v) => !v)}>
                Events only
              </button>
            ) : null}
          </div>
        ) : null}

        {kind !== 'routes' && choices.length ? (
          <details className="yr-picks">
            <summary>Choose highlight photos</summary>
            {choices.map((d) => (
              <div key={d.date} role="group" aria-label={`Highlight for ${d.title}`}>
                <p>
                  {d.day} {MONTH_ABBR[d.month]} · {d.title}
                </p>
                <div className="yr-thumbs">
                  {d.photos.map((url, i) => (
                    <button
                      key={url}
                      type="button"
                      aria-pressed={url === (picks[d.date] && d.photos.includes(picks[d.date]) ? picks[d.date] : d.photos[0])}
                      aria-label={`Photo ${i + 1}`}
                      onClick={() => pick(d.date, url)}
                    >
                      <img src={url} alt="" loading="lazy" />
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </details>
        ) : null}

        <div className="yr-actions">
          <button
            type="button"
            className="export-trigger"
            disabled={saving || (kind === 'routes' ? !hasRoutes : nothing || loading)}
            onClick={() => void download()}
          >
            {saving ? 'Making image…' : 'Download poster'}
          </button>
          <button type="button" className="export-trigger" disabled={!hasRoutes} onClick={() => setVideo('routes')}>
            ▶ Play route video
          </button>
          <button type="button" className="export-trigger" disabled={!log.length} onClick={() => setVideo('photos')}>
            {video === 'photos' && loading ? 'Loading photos…' : '▶ Play photo video'}
          </button>
        </div>
      </div>
      {video === 'routes' ? (
        <RoutePlayer year={year} label={label} routes={routes} log={log} previousLog={previousLog} events={events} onClose={() => setVideo(null)} />
      ) : null}
      {videoReady ? (
        <MediaPlayer year={year} label={label} log={log} cells={cells} days={days} months={months} images={images} onClose={() => setVideo(null)} />
      ) : null}
    </>
  );
}
