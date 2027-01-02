import { useMemo } from 'react';
import { effortsFromLog, useRunEfforts } from '../lib/efforts';
import { buildHighlights, buildPlayerRuns } from '../lib/route-video';
import { areaMap, type Show } from '../lib/show/scene';
import type { ActivityLite, SportRoute, TrackedEvent } from '../types';

interface Options {
  year: number;
  /** Set for a lifetime poster. */
  span?: string;
  label: string;
  log: ActivityLite[];
  previousLog: ActivityLite[] | null;
  events: TrackedEvent[];
  routes: Array<SportRoute & { bucketId: string }>;
  pics: HTMLImageElement[];
}
/** Everything the fireworks and the other shows are drawn from. */
export function useShow({ year, span, label, log, previousLog, events, routes, pics }: Options): Show {
  const { data: effortFile } = useRunEfforts();
  const runs = useMemo(() => buildPlayerRuns(routes, log), [routes, log]);
  const highlights = useMemo(
    () => buildHighlights(span ? null : year, log, events, effortFile ?? effortsFromLog([...(previousLog ?? []), ...log])),
    [year, span, log, events, effortFile, previousLog],
  );
  const area = useMemo(() => areaMap(routes, new Map(log.map((a) => [a.id, a.date]))), [routes, log]);
  return useMemo(
    () => ({ year, span, label: label.toUpperCase(), runs, log: [...log].sort((a, b) => a.date.localeCompare(b.date)), highlights, pics, area }),
    [year, span, label, runs, log, highlights, pics, area],
  );
}
