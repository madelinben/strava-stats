import type { ActivityLite, RunEffort, SportRoute } from '../types';
import { GROUPS, groupOf, type GroupId } from './groups';

/** The activities of one recurring group, or all of them when no group is chosen. */
export function inGroup(log: ActivityLite[], group: GroupId | null): ActivityLite[] {
  return group ? log.filter((a) => groupOf(a.name) === group) : log;
}

/** The groups that have at least one activity in the log. */
export function groupsIn(log: ActivityLite[]) {
  return GROUPS.filter((g) => log.some((a) => groupOf(a.name) === g.id));
}

/** Only the routes of the given activities, still keyed by sport bucket. */
export function routesOf(
  routesByBucket: Record<string, SportRoute[]>,
  log: ActivityLite[],
): Record<string, SportRoute[]> {
  const ids = new Set(log.map((a) => a.id));
  return Object.fromEntries(
    Object.entries(routesByBucket).map(([bucket, routes]) => [bucket, routes.filter((r) => ids.has(r.id))]),
  );
}

/** Quickest time in seconds at a distance among the given activities, with the run that set it. */
export function quickest(
  records: RunEffort[],
  log: ActivityLite[],
  distanceId: string,
): { seconds: number; name: string; date: string } | null {
  const ids = new Set(log.map((a) => a.id));
  let best: { seconds: number; name: string; date: string } | null = null;
  for (const r of records) {
    const seconds = r.efforts[distanceId];
    if (!ids.has(r.id) || !seconds || (best && seconds >= best.seconds)) continue;
    best = { seconds, name: r.name, date: r.date };
  }
  return best;
}

export interface GroupTotals {
  count: number;
  km: number;
  seconds: number;
  elevationM: number;
  /** Seconds per kilometre, over activities that have both a distance and a time. */
  avgPace: number | null;
  fastestPace: number | null;
  furthest: ActivityLite | null;
  last: ActivityLite | null;
}

export function groupTotals(log: ActivityLite[]): GroupTotals {
  const timed = log.filter((a) => a.distanceKm > 0 && a.movingTimeSec > 0);
  const timedKm = timed.reduce((s, a) => s + a.distanceKm, 0);
  return {
    count: log.length,
    km: log.reduce((s, a) => s + a.distanceKm, 0),
    seconds: log.reduce((s, a) => s + a.movingTimeSec, 0),
    elevationM: log.reduce((s, a) => s + (a.elevationM ?? 0), 0),
    avgPace: timedKm ? timed.reduce((s, a) => s + a.movingTimeSec, 0) / timedKm : null,
    fastestPace: timed.length ? Math.min(...timed.map((a) => a.movingTimeSec / a.distanceKm)) : null,
    furthest: log.reduce<ActivityLite | null>((best, a) => (!best || a.distanceKm > best.distanceKm ? a : best), null),
    last: log.reduce<ActivityLite | null>((best, a) => (!best || a.date > best.date ? a : best), null),
  };
}
