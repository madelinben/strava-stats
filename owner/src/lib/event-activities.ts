import type { Sport, TrackedEvent } from '../types';
import { bucketForSport } from './sports';

export interface DatedActivity {
  id: number;
  /** YYYY-MM-DD in the activity's local time. */
  date: string;
  type: string;
}

/**
 * Every Strava activity that belongs to a tracked event: logged on the event's date, with the same
 * kind of activity (a run for a running event). If nothing that day is the same kind, every activity
 * that day counts — a triathlon is logged as separate hike, ride and canoe activities.
 */
export function eventActivityIds(events: TrackedEvent[], activities: DatedActivity[]): Set<number> {
  const ids = new Set<number>();
  for (const e of events) {
    const sameDay = activities.filter((a) => a.date === e.date);
    const bucket = bucketForSport(e.activityType).id;
    const sameKind = sameDay.filter((a) => bucketForSport(a.type as Sport).id === bucket);
    for (const a of sameKind.length ? sameKind : sameDay) ids.add(a.id);
  }
  return ids;
}
