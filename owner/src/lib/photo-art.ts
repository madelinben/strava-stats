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

export interface Cell {
  x: number;
  y: number;
  w: number;
  h: number;
  /** Index into the photo list. */
  photo: number;
}

/** Split a rectangle into `m` equal-area cells by halving the longer side again and again (a binary tree). */
function subdivide(r: { x: number; y: number; w: number; h: number }, m: number, out: Array<{ x: number; y: number; w: number; h: number }>) {
  if (m <= 1) {
    out.push(r);
    return;
  }
  const a = Math.ceil(m / 2);
  const share = a / m;
  if (r.h >= r.w) {
    subdivide({ x: r.x, y: r.y, w: r.w, h: r.h * share }, a, out);
    subdivide({ x: r.x, y: r.y + r.h * share, w: r.w, h: r.h * (1 - share) }, m - a, out);
  } else {
    subdivide({ x: r.x, y: r.y, w: r.w * share, h: r.h }, a, out);
    subdivide({ x: r.x + r.w * share, y: r.y, w: r.w * (1 - share), h: r.h }, m - a, out);
  }
}

/**
 * Where each photo goes behind a row of letters (`widths` are the letter boxes). A photo edge never falls inside a letter
 * unless there are more photos than letters:
 * - 1 photo covers every letter; 2 photos take half the letters each; with fewer photos than letters the letters are
 *   shared out as evenly as possible (4 letters, 3 photos: 1 + 2 + 1).
 * - With at least one photo per letter, each letter gets its share and splits it into a binary tree of equal cells.
 */
export function layoutCells(widths: number[], h: number, photos: number): Cell[] {
  const n = widths.length;
  if (n === 0 || photos <= 0) return [];
  const left = [0];
  for (const w of widths) left.push(left[left.length - 1] + w);
  const cells: Cell[] = [];
  if (photos <= n) {
    for (let i = 0; i < photos; i++) {
      const a = Math.round((i * n) / photos);
      const b = Math.round(((i + 1) * n) / photos);
      cells.push({ x: left[a], y: 0, w: left[b] - left[a], h, photo: i });
    }
    return cells;
  }
  let next = 0;
  for (let j = 0; j < n; j++) {
    const count = Math.round(((j + 1) * photos) / n) - Math.round((j * photos) / n);
    const rects: Array<{ x: number; y: number; w: number; h: number }> = [];
    subdivide({ x: left[j], y: 0, w: widths[j], h }, count, rects);
    for (const r of rects) cells.push({ ...r, photo: next++ });
  }
  return cells;
}
