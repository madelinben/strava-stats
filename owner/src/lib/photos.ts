import { useQuery } from '@tanstack/react-query';
import type { PhotosFile } from '../types';

/** Photos copied onto the site are listed relative to data/; others are full https links. */
export function resolvePhotoUrl(url: string): string {
  return /^(https?:|data:|blob:|\/)/.test(url) ? url : `${import.meta.env.BASE_URL}data/${url}`;
}

export async function fetchPhotos(): Promise<PhotosFile | null> {
  const res = await fetch(`${import.meta.env.BASE_URL}data/photos.json`);
  if (!res.ok) return null;
  const file = (await res.json()) as PhotosFile;
  const byActivity: PhotosFile['byActivity'] = {};
  for (const [id, list] of Object.entries(file.byActivity ?? {})) {
    byActivity[id] = list.map((p) => ({ ...p, url: resolvePhotoUrl(p.url) }));
  }
  return { ...file, byActivity };
}

/** The synced Strava photos, shared by the gallery and the event cards. */
export function usePhotos() {
  return useQuery({ queryKey: ['photos'], queryFn: fetchPhotos });
}
