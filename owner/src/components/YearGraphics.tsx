import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useArtImages } from '../hooks/useArtImages';
import { useShow } from '../hooks/useShow';
import { MONTH_ABBR, type Palette } from '../lib/draw-kit';
import { MEDIA_POSTER, drawEventWall, drawMonthPoster, drawYearPoster, type MediaScene } from '../lib/media-draw';
import { dayCells, mediaDays, totalsTo } from '../lib/media-year';
import { pickEvenly } from '../lib/photo-art';
import { usePhotos } from '../lib/photos';
import { canShow, drawShowPoster } from '../lib/show/draw';
import { SHOWS, type ShowId } from '../lib/show/scene';
import type { ActivityLite, SportRoute, TrackedEvent } from '../types';
import { MediaPlayer } from './MediaPlayer';
import { RoutePlayer } from './RoutePlayer';
import { ShowPlayer } from './ShowPlayer';

type Kind = 'routes' | 'year' | 'month' | 'events' | ShowId;
const KINDS: Array<[Kind, string]> = [
  ['routes', 'Routes'],
  ...SHOWS,
  ['year', 'Photo year'],
  ['month', 'Photo month'],
  ['events', 'Big events'],
];
const isShow = (kind: Kind): kind is ShowId => SHOWS.some(([id]) => id === kind);
/** The most photos a show loads: enough for a pile, few enough for a phone. */
const SHOW_PHOTOS = 30;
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
  /** Set for every year together, e.g. "2024–27": calendar designs are left out. */
  span?: string;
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
  const { year, span, log, fullLog, previousLog, events, routes, months, label, routesPoster, onDownloadRoutes, hasRoutes } = props;
  const { data: photoFile } = usePhotos();
  const [kind, setKind] = useState<Kind>('routes');
  const [palette, setPalette] = useState<Palette>('cream');
  const [eventsOnly, setEventsOnly] = useState(false);
  const [chosenMonth, setChosenMonth] = useState<number | null>(null);
  const [picks, setPicks] = useState(loadPicks);
  const [saving, setSaving] = useState(false);
  const [video, setVideo] = useState<'routes' | 'photos' | 'show' | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const when = span ?? String(year);
  const fileTag = span ? 'lifetime' : String(year);
  const kinds = span ? KINDS.filter(([id]) => id !== 'year' && id !== 'month') : KINDS;

  const days = useMemo(
    () => mediaDays({ log, fullLog, events, photos: photoFile?.byActivity ?? {}, eventsOnly, picks }),
    [log, fullLog, events, photoFile, eventsOnly, picks],
  );
  const wanted = useMemo(
    // The video shows up to four pictures a day, the posters only the highlight.
    () => {
      if (video !== 'photos' && isShow(kind)) return pickEvenly([...new Set(days.flatMap((d) => d.photos.slice(0, 2)))], SHOW_PHOTOS);
      return kind === 'routes' && !video ? [] : [...new Set(days.flatMap((d) => d.photos.slice(0, video === 'photos' ? 4 : 1)))];
    },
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
    () => ({ year, span, label: label.toUpperCase(), days, cells, images, palette }),
    [year, span, label, days, cells, images, palette],
  );
  const pics = useMemo(() => wanted.flatMap((url) => images.get(url) ?? []), [wanted, images]);
  const show = useShow({ year, span, label, log, previousLog, events, routes, pics });
  const draw = useMemo(
    () => (ctx: CanvasRenderingContext2D) => {
      if (isShow(kind)) drawShowPoster(ctx, kind, show, palette);
      else if (kind === 'year') drawYearPoster(ctx, scene, totalsTo(log, days, `${year}-12-31`));
      else if (kind === 'month') drawMonthPoster(ctx, scene, month);
      else if (kind === 'events') drawEventWall(ctx, scene);
    },
    [kind, scene, show, palette, log, days, year, month],
  );
  const nothing = isShow(kind) ? !loading && !canShow(kind, show) : kind === 'events' ? !days.some((d) => d.isEvent) : kind === 'year' && !log.length;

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
      if (isShow(kind)) return await savePng(c, `${kind}-${fileTag}.png`);
      const name = { year: `photo-year-${year}`, month: `photo-month-${year}-${String(month + 1).padStart(2, '0')}`, events: `big-events-${fileTag}` }[kind];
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
          {kinds.map(([id, text]) => (
            <button key={id} type="button" aria-pressed={kind === id} onClick={() => setKind(id)}>
              {text}
            </button>
          ))}
        </div>

        {kind === 'routes' ? (
          routesPoster
        ) : nothing ? (
          <p className="yr-unit yr-nothing">
            {kind === 'fireworks' || kind === 'globe' || kind === 'ground'
              ? `No routes with GPS in ${when} for this selection yet.`
              : kind === 'events'
              ? `No completed events in ${when} yet. They appear here once you finish one.`
              : `No photos or completed events in ${when} yet. Photos you add on Strava appear after the next sync.`}
          </p>
        ) : (
          <div className="yr-poster">
            <canvas
              ref={canvasRef}
              width={MEDIA_POSTER.w}
              height={MEDIA_POSTER.h}
              role="img"
              aria-label={`${KINDS.find(([id]) => id === kind)![1]} poster, ${kind === 'month' ? `${MONTH_ABBR[month]} ` : ''}${when}`}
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

        {kind !== 'routes' && kind !== 'pile' ? (
          <div className="yr-pills" role="group" aria-label="Poster options">
            <button type="button" aria-pressed={palette === 'cream'} onClick={() => setPalette('cream')}>
              Cream
            </button>
            <button type="button" aria-pressed={palette === 'night'} onClick={() => setPalette('night')}>
              Night
            </button>
            {kind !== 'events' && !isShow(kind) ? (
              <button type="button" aria-pressed={eventsOnly} onClick={() => setEventsOnly((v) => !v)}>
                Events only
              </button>
            ) : null}
          </div>
        ) : null}

        {kind !== 'routes' && !isShow(kind) && choices.length ? (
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
          {isShow(kind) ? (
            <button type="button" className="export-trigger" disabled={nothing || loading} onClick={() => setVideo('show')}>
              ▶ Play {KINDS.find(([id]) => id === kind)![1].toLowerCase()} video
            </button>
          ) : null}
          <button type="button" className="export-trigger" disabled={!hasRoutes} onClick={() => setVideo('routes')}>
            ▶ Play route video
          </button>
          {span ? null : (
            <button type="button" className="export-trigger" disabled={!log.length} onClick={() => setVideo('photos')}>
              {video === 'photos' && loading ? 'Loading photos…' : '▶ Play photo video'}
            </button>
          )}
        </div>
      </div>
      {video === 'routes' ? (
        <RoutePlayer year={year} span={span} label={label} routes={routes} log={log} previousLog={previousLog} events={events} onClose={() => setVideo(null)} />
      ) : null}
      {video === 'show' && isShow(kind) ? <ShowPlayer id={kind} show={show} onClose={() => setVideo(null)} /> : null}
      {videoReady ? (
        <MediaPlayer year={year} label={label} log={log} cells={cells} days={days} months={months} images={images} onClose={() => setVideo(null)} />
      ) : null}
    </>
  );
}
