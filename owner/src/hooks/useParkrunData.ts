import { useQuery } from '@tanstack/react-query';
import type { ParkrunLocationsData, ParkrunSpecialEventsData } from '../lib/parkrun';

async function fetchParkrunLocations(): Promise<ParkrunLocationsData> {
  const res = await fetch(`${import.meta.env.BASE_URL}data/parkrun-locations.json`);
  if (!res.ok) throw new Error(`Could not load parkrun locations (${res.status})`);
  return res.json() as Promise<ParkrunLocationsData>;
}

/** Missing file (older deploys) reads as "no list yet" rather than an error. */
async function fetchParkrunSpecialEvents(): Promise<ParkrunSpecialEventsData | null> {
  const res = await fetch(`${import.meta.env.BASE_URL}data/parkrun-special-events.json`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Could not load parkrun special events (${res.status})`);
  return res.json() as Promise<ParkrunSpecialEventsData>;
}

export function useParkrunLocations() {
  return useQuery({ queryKey: ['parkrun-locations'], queryFn: fetchParkrunLocations });
}

export function useParkrunSpecialEvents() {
  return useQuery({ queryKey: ['parkrun-special-events'], queryFn: fetchParkrunSpecialEvents });
}
