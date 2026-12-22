import type { GalleryPhoto } from './gallery';

export const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** `count` items spread evenly through the list (first and last included), or all of them if there are fewer. */
export function pickEvenly<T>(items: T[], count: number): T[] {
  if (count <= 0 || items.length === 0) return [];
  if (items.length <= count) return items.slice();
  if (count === 1) return [items[Math.floor(items.length / 2)]];
  return Array.from({ length: count }, (_, i) => items[Math.round((i * (items.length - 1)) / (count - 1))]);
}

export interface StripPanel {
  /** CSS `left` / `width` as calc() strings, so the strip stays fluid. */
  left: string;
  width: string;
  /** CSS clip-path polygon: parallelogram leaning like "/", straight on the outer edges. */
  clip: string;
}

/**
 * Panels for a row of `n` photos split by diagonal "//" dividers. Each panel overlaps its neighbour by one slant,
 * and `gap` px is cut from every divider so the card's own colour shows as the separator.
 */
export function stripPanels(n: number, slant = 28, gap = 4): StripPanel[] {
  if (n <= 1) return n === 1 ? [{ left: '0px', width: '100%', clip: 'none' }] : [];
  const g = gap / 2;
  return Array.from({ length: n }, (_, i) => {
    const first = i === 0;
    const last = i === n - 1;
    const left = first ? '0px' : `calc(${(i * 100) / n}% - ${slant / 2}px)`;
    const extra = (first ? 0 : slant / 2) + (last ? 0 : slant / 2);
    const width = `calc(${100 / n}% + ${extra}px)`;
    const topL = first ? '0px' : `${slant + g}px`;
    const botL = first ? '0px' : `${g}px`;
    const topR = last ? '100%' : `calc(100% - ${g}px)`;
    const botR = last ? '100%' : `calc(100% - ${slant + g}px)`;
    return { left, width, clip: `polygon(${topL} 0, ${topR} 0, ${botR} 100%, ${botL} 100%)` };
  });
}

export interface RecapMonth {
  /** 0-11 */
  month: number;
  label: string;
  photos: GalleryPhoto[];
}
export interface RecapYear {
  year: number;
  photos: GalleryPhoto[];
  months: RecapMonth[];
}

/** Photos (any order) grouped by year then month, newest first. Photos keep their incoming order inside a month. */
export function recapByYear(photos: GalleryPhoto[]): RecapYear[] {
  const years = new Map<number, RecapYear>();
  for (const p of photos) {
    const year = Number(p.date.slice(0, 4));
    const month = Number(p.date.slice(5, 7)) - 1;
    if (!Number.isFinite(year) || month < 0 || month > 11) continue;
    const y = years.get(year) ?? { year, photos: [], months: [] };
    y.photos.push(p);
    let m = y.months.find((x) => x.month === month);
    if (!m) {
      m = { month, label: MONTH_SHORT[month], photos: [] };
      y.months.push(m);
    }
    m.photos.push(p);
    years.set(year, y);
  }
  return [...years.values()]
    .sort((a, b) => b.year - a.year)
    .map((y) => ({ ...y, months: y.months.sort((a, b) => b.month - a.month) }));
}

/** One photo per character of `text`, cycling when there are fewer photos than letters. */
export function tileUrls(urls: string[], text: string): string[] {
  if (urls.length === 0) return [];
  return Array.from({ length: text.length }, (_, i) => urls[i % urls.length]);
}

export interface Pt {
  x: number;
  y: number;
}

/** The same diagonal panels as `stripPanels`, as pixel polygons for a canvas of `w` x `h`. */
export function stripPolygons(n: number, w: number, h: number, slant = 28, gap = 4): Pt[][] {
  const g = gap / 2;
  return Array.from({ length: n }, (_, i) => {
    const first = i === 0;
    const last = i === n - 1;
    const b0 = (i * w) / n;
    const b1 = ((i + 1) * w) / n;
    const lt = first ? 0 : b0 + slant / 2 + g;
    const lb = first ? 0 : b0 - slant / 2 + g;
    const rt = last ? w : b1 + slant / 2 - g;
    const rb = last ? w : b1 - slant / 2 - g;
    return [
      { x: lt, y: 0 },
      { x: rt, y: 0 },
      { x: rb, y: h },
      { x: lb, y: h },
    ];
  });
}

export interface PhotoArtOptions {
  style: 'letters' | 'strip';
  text: string;
  slant: number;
  gap: number;
  outline: boolean;
  /** Extra letter thickness, so more of each photo shows inside the letters. */
  weight: number;
}

export const PHOTO_ART_DEFAULTS: PhotoArtOptions = { style: 'letters', text: '2026', slant: 56, gap: 8, outline: true, weight: 28 };
