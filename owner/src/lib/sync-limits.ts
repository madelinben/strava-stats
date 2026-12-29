const QUARTER_MS = 15 * 60_000;

/** Strava's short-term limit resets on the quarter hour (:00, :15, :30, :45). Milliseconds until just after the next one. */
export function msUntilLimitReset(now: number): number {
  return QUARTER_MS - (now % QUARTER_MS) + 5_000;
}

/** True when a "15-minute,daily" usage header has reached its daily limit, which no short wait will clear. */
export function dailyLimitReached(usage: string | null, limit: string | null): boolean {
  const used = Number(usage?.split(',')[1]);
  const max = Number(limit?.split(',')[1]);
  return Number.isFinite(used) && Number.isFinite(max) && max > 0 && used >= max;
}

/** Runs whose best efforts must be asked for again: never fetched, or from the last `freshDays` days (they may be edited). */
export function needsEfforts(run: { id: number; start_date: string }, cachedIds: Set<string>, now: number, freshDays = 7): boolean {
  return !cachedIds.has(String(run.id)) || now - Date.parse(run.start_date) < freshDays * 86_400_000;
}
