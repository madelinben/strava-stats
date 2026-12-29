import { useCallback, useMemo } from 'react';
import type { Palette } from '../lib/draw-kit';
import { renderPhotoArt } from '../lib/export/photoArt';
import { drawMediaFrame, type Images } from '../lib/media-draw';
import { buildMediaTimeline, totalsTo, type DayCell, type MediaDay, type MediaTotals } from '../lib/media-year';
import { PHOTO_ART_DEFAULTS, pickEvenly } from '../lib/photo-art';
import type { ActivityLite } from '../types';
import { VideoPlayer } from './VideoPlayer';

interface Props {
  year: number;
  label: string;
  log: ActivityLite[];
  cells: Map<string, DayCell>;
  days: MediaDay[];
  /** Months to turn through, 0-11. */
  months: number[];
  images: Images;
  onClose: () => void;
}

/** The year as a calendar: days light up, and each big event or photo day grows out of its cell to fill the screen. */
export function MediaPlayer({ year, label, log, cells, days, months, images, onClose }: Props) {
  const timeline = useMemo(() => buildMediaTimeline(year, months, days), [year, months, days]);
  const title = useMemo(() => {
    const covers = days.map((d) => images.get(d.photos[0] ?? '')).filter((i): i is HTMLImageElement => !!i);
    if (!covers.length) return null;
    return renderPhotoArt(pickEvenly(covers, 4), { ...PHOTO_ART_DEFAULTS, text: String(year), outline: false });
  }, [days, images, year]);
  const totals = useMemo(() => {
    const seen = new Map<string, MediaTotals>();
    return (date: string) => {
      const known = seen.get(date);
      if (known) return known;
      const t = totalsTo(log, days, date);
      seen.set(date, t);
      return t;
    };
  }, [log, days]);

  const paint = useCallback(
    (ctx: CanvasRenderingContext2D, t: number, palette: Palette) =>
      drawMediaFrame(ctx, { year, label: label.toUpperCase(), days, cells, images, palette, timeline, totals, title }, t),
    [year, label, days, cells, images, timeline, totals, title],
  );
  const eventCount = days.filter((d) => d.isEvent).length;

  return (
    <VideoPlayer
      name="Photo video"
      title={`Photo video · ${year}`}
      subtitle={`${eventCount} event${eventCount === 1 ? '' : 's'} · ${days.length} days with pictures`}
      total={timeline.total}
      empty={log.length ? null : 'No activities for this selection yet.'}
      filename={`year-in-photos-${year}`}
      paint={paint}
      onClose={onClose}
    />
  );
}
