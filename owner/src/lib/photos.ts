import { useQuery } from '@tanstack/react-query';
import type { PhotosFile } from '../types';

export async function fetchPhotos(): Promise<PhotosFile | null> {
  const res = await fetch(`${import.meta.env.BASE_URL}data/photos.json`);
  return res.ok ? ((await res.json()) as PhotosFile) : null;
}

/** The synced Strava photos, shared by the gallery and the event cards. */
export function usePhotos() {
  return useQuery({ queryKey: ['photos'], queryFn: fetchPhotos });
}
