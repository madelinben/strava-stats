import { useQuery } from '@tanstack/react-query';
import type { ActivityLite, RunEffort } from '../types';
import { bucketForSport } from './sports';

export const EFFORT_DISTANCES = [
  { id: '5k', label: '5K', km: 5 },
  { id: '10k', label: '10K', km: 10 },
  { id: '10mile', label: '10 mile', km: 16.09344 },
  { id: 'half', label: 'Half marathon', km: 21.0975 },
  { id: 'marathon', label: 'Marathon', km: 42.195 },
] as const;

export function formatEffortTime(seconds: number): string {
  const s = Math.round(seconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}` : `${m}:${String(sec).padStart(2, '0')}`;
}

export interface PbLine {
  id: string;
  label: string;
  seconds: number;
  /** The best before this run, or null when this is the first effort recorded at that distance. */
  previous: number | null;
}

/**
 * Which runs of `year` set a new best at a standard distance, looking at every effort in date order
 * (so an earlier year's best counts as the time to beat).
 */
export function pbsByActivity(records: RunEffort[], year: number | null): Map<number, PbLine[]> {
  const best = new Map<string, number>();
  const out = new Map<number, PbLine[]>();
  const sorted = [...records].sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id);
  for (const r of sorted) {
    for (const d of EFFORT_DISTANCES) {
      const sec = r.efforts[d.id];
      if (!sec || sec <= 0) continue;
      const prev = best.get(d.id) ?? null;
      if (prev !== null && sec >= prev) continue;
      best.set(d.id, sec);
      if (year !== null && Number(r.date.slice(0, 4)) !== year) continue;
      const list = out.get(r.id) ?? [];
      list.push({ id: d.id, label: d.label, seconds: sec, previous: prev });
      out.set(r.id, list);
    }
  }
  return out;
}

/**
 * Stand-in when the sync has not written best efforts yet: a run slightly longer than a standard distance
 * is assumed to be run at an even pace, so its time at that distance is scaled from the whole run.
 */
export function effortsFromLog(log: ActivityLite[]): RunEffort[] {
  const out: RunEffort[] = [];
  for (const a of log) {
    if (bucketForSport(a.type).id !== 'run' || a.movingTimeSec <= 0) continue;
    const efforts: Record<string, number> = {};
    for (const d of EFFORT_DISTANCES) {
      if (a.distanceKm >= d.km && a.distanceKm <= d.km * 1.08) efforts[d.id] = (a.movingTimeSec * d.km) / a.distanceKm;
    }
    if (Object.keys(efforts).length) out.push({ id: a.id, date: a.date, name: a.name, efforts, estimated: true });
  }
  return out;
}

async function fetchRunEfforts(): Promise<RunEffort[] | null> {
  const res = await fetch(`${import.meta.env.BASE_URL}data/run-efforts.json`);
  return res.ok ? ((await res.json()) as RunEffort[]) : null;
}

export function useRunEfforts() {
  return useQuery({ queryKey: ['run-efforts'], queryFn: fetchRunEfforts });
}
