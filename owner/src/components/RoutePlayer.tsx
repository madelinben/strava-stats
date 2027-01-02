import { useCallback, useMemo } from 'react';
import { effortsFromLog, useRunEfforts } from '../lib/efforts';
import { buildHighlights, buildPlayerRuns, buildTimeline } from '../lib/route-video';
import { drawFrame } from '../lib/route-video-draw';
import type { Palette } from '../lib/draw-kit';
import type { ActivityLite, SportRoute, TrackedEvent } from '../types';
import { VideoPlayer } from './VideoPlayer';

interface Props {
  year: number;
  span?: string;
  /** "Running", "All sports"… */
  label: string;
  routes: Array<SportRoute & { bucketId: string }>;
  log: ActivityLite[];
  previousLog: ActivityLite[] | null;
  events: TrackedEvent[];
  onClose: () => void;
}

/** Every route drawn start to finish and flown through into the next, with stats building up. */
export function RoutePlayer({ year, span, label, routes, log, previousLog, events, onClose }: Props) {
  const { data: effortFile } = useRunEfforts();
  const runs = useMemo(() => buildPlayerRuns(routes, log), [routes, log]);
  const efforts = useMemo(() => effortFile ?? effortsFromLog([...(previousLog ?? []), ...log]), [effortFile, previousLog, log]);
  const highlights = useMemo(() => buildHighlights(span ? null : year, log, events, efforts), [year, span, log, events, efforts]);
  const timeline = useMemo(() => buildTimeline(runs, highlights), [runs, highlights]);
  const count = (tag: string) => runs.filter((r) => highlights.get(r.id)?.tags.includes(tag)).length;
  const eventCount = count('EVENT');
  const pbCount = count('NEW PB');

  const paint = useCallback(
    (ctx: CanvasRenderingContext2D, t: number, palette: Palette) => drawFrame(ctx, timeline, t, { year, span, label: label.toUpperCase(), palette }),
    [timeline, year, span, label],
  );

  return (
    <VideoPlayer
      name="Route video"
      title={`Route video · ${span ?? year}`}
      subtitle={`${runs.length} routes · ${eventCount} event${eventCount === 1 ? '' : 's'} · ${pbCount} run${pbCount === 1 ? '' : 's'} with new PBs${!effortFile && pbCount ? ' (estimated)' : ''}`}
      total={timeline.total}
      empty={runs.length ? null : 'No routes with GPS for this selection yet.'}
      filename={`routes-${span ? 'lifetime' : year}`}
      paint={paint}
      onClose={onClose}
    />
  );
}
