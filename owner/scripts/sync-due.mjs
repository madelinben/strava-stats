// Is the live data older than the last time a sync was due? Prints run=true or run=false for the workflow.
import { pathToFileURL } from 'node:url';

const LIVE = process.env.LIVE_DATA_BASE ?? 'https://madelinben.github.io/strava-stats/data/';

/** UK wall-clock time written as if it were UTC, so summer time needs no special case. */
function ukClock(date) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Europe/London', hourCycle: 'h23',
      year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
    }).formatToParts(date).map((x) => [x.type, x.value]),
  );
  return new Date(`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}Z`);
}

/** Hours (UK) a sync is due: 9am, and after the finish on Saturdays, Christmas Day and New Year's Day. */
function dueHours(uk) {
  const parkrunDay = uk.getUTCDay() === 6 || ['12-25', '01-01'].includes(uk.toISOString().slice(5, 10));
  return parkrunDay ? [9, 10, 11] : [9];
}

export function syncDue(now, lastSynced) {
  if (!lastSynced || Number.isNaN(lastSynced.getTime())) return true;
  const uk = ukClock(now);
  const hour = dueHours(uk).findLast((h) => h <= uk.getUTCHours());
  if (hour === undefined) return false;
  return ukClock(lastSynced).getTime() < Date.UTC(uk.getUTCFullYear(), uk.getUTCMonth(), uk.getUTCDate(), hour);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const now = new Date();
  const last = await fetch(`${LIVE}version.json?v=${now.getTime()}`)
    .then((r) => (r.ok ? r.json() : null))
    .then((v) => (v?.generatedAt ? new Date(v.generatedAt) : null))
    .catch(() => null);
  const run = syncDue(now, last);
  console.error(`Now ${now.toISOString()}, last synced ${last?.toISOString() ?? 'unknown'}: ${run ? 'sync is due' : 'nothing to do'}`);
  console.log(`run=${run}`);
}
