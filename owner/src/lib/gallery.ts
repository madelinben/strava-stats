export interface GalleryPhoto {
  key: string;
  activityId: number;
  activityName: string;
  /** yyyy-mm-dd */
  date: string;
  /** Group label such as "Parkrun", "Events" or "Other". */
  group: string;
  url: string;
  caption?: string;
}

export type GalleryMode = 'all' | 'activity' | 'month' | 'group';

export interface PhotoSection {
  key: string;
  title: string;
  photos: GalleryPhoto[];
}

const monthTitle = (ym: string) =>
  new Date(`${ym}-01T00:00:00`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });

/** Groups photos (already newest first) into sections; order of first appearance is kept. */
export function groupPhotos(photos: GalleryPhoto[], mode: GalleryMode): PhotoSection[] {
  if (mode === 'all') return photos.length ? [{ key: 'all', title: '', photos }] : [];
  const sections = new Map<string, PhotoSection>();
  for (const p of photos) {
    const [key, title] =
      mode === 'activity'
        ? [String(p.activityId), `${p.activityName} · ${p.date}`]
        : mode === 'month'
          ? [p.date.slice(0, 7), monthTitle(p.date.slice(0, 7))]
          : [p.group, p.group];
    const s = sections.get(key) ?? { key, title, photos: [] };
    s.photos.push(p);
    sections.set(key, s);
  }
  return [...sections.values()];
}

export const MIN_SCALE = 1;
export const MAX_SCALE = 4;

export const clampScale = (s: number): number => Math.min(MAX_SCALE, Math.max(MIN_SCALE, s));

/** Keeps a zoomed image from being dragged out of its frame: at scale s the image may move (s-1)/2 of each side. */
export function clampPan(
  pan: { x: number; y: number },
  scale: number,
  box: { w: number; h: number },
): { x: number; y: number } {
  const maxX = (box.w * (scale - 1)) / 2;
  const maxY = (box.h * (scale - 1)) / 2;
  return {
    x: Math.min(maxX, Math.max(-maxX, pan.x)) || 0, // `|| 0` turns -0 into 0
    y: Math.min(maxY, Math.max(-maxY, pan.y)) || 0,
  };
}

/** New scale after a two-finger pinch: the ratio of finger distances now vs at the start. */
export const pinchScale = (startScale: number, startDist: number, nowDist: number): number =>
  startDist > 0 ? clampScale(startScale * (nowDist / startDist)) : startScale;

/** Index of the neighbouring photo with wrap-around. */
export const stepIndex = (i: number, step: 1 | -1, length: number): number =>
  length === 0 ? 0 : (i + step + length) % length;

/** A horizontal swipe of at least `min` px (and mostly horizontal) moves to the next or previous photo. */
export function swipeStep(dx: number, dy: number, min = 50): 1 | -1 | 0 {
  if (Math.abs(dx) < min || Math.abs(dx) < Math.abs(dy) * 1.2) return 0;
  return dx < 0 ? 1 : -1;
}
