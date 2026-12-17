import type { DistanceEffort } from '../types.ts';

/** Distances the home-screen widget shows, in order, with their short labels. */
export const WIDGET_PBS = [
  { id: '5k', label: '5k' },
  { id: '10k', label: '10k' },
  { id: 'half', label: '21.1k' },
] as const;

export interface RunningPbsFile {
  /** When the dashboard these came from was generated (ISO). */
  updatedAt: string;
  pbs: { id: string; label: string; value: string; pace: string; sub: string }[];
}

interface DashboardLike {
  generatedAt?: string;
  years?: Record<string, { running?: { distancePbs?: DistanceEffort[] } } | undefined>;
}

/** Tiny, widget-sized copy of the all-time 5k / 10k / half best efforts already in dashboard.json. */
export function runningPbs(dashboard: DashboardLike): RunningPbsFile | null {
  const efforts = dashboard.years?.all?.running?.distancePbs;
  if (!efforts?.length) return null;
  const pbs = WIDGET_PBS.flatMap(({ id, label }) => {
    const e = efforts.find((x) => x.id === id);
    return e ? [{ id, label, value: e.value, pace: e.pace, sub: e.sub }] : [];
  });
  return pbs.length ? { updatedAt: dashboard.generatedAt ?? '', pbs } : null;
}
