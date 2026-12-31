import type { Pts } from './kit';

export interface Square {
  /** Counted from the middle of the map. */
  col: number;
  row: number;
  /** Which route reached it first. */
  first: number;
}
export interface Ground {
  squares: Square[];
  /** How wide one is, in km. */
  size: number;
  /** How wide one is on the map, where the map goes from -1 to 1. */
  step: number;
}
const SIZES = [0.1, 0.2, 0.25, 0.5, 1, 2, 5, 10];
const ACROSS = 46;

/** The squares of a map that these routes went through, in the order they were reached. `half` is the km from the middle of the map to its edge. */
export function groundOf(routes: Pts[], half: number): Ground {
  const size = SIZES.find((s) => (2 * half) / s <= ACROSS) ?? SIZES[SIZES.length - 1];
  const step = size / half;
  const seen = new Map<string, Square>();
  const visit = (x: number, y: number, first: number) => {
    if (Math.abs(x) > 1 || Math.abs(y) > 1) return;
    const [col, row] = [Math.floor(x / step), Math.floor(y / step)];
    const key = `${col},${row}`;
    if (!seen.has(key)) seen.set(key, { col, row, first });
  };
  routes.forEach((pts, i) =>
    pts.forEach(([x, y], k) => {
      const [px, py] = pts[Math.max(0, k - 1)];
      // Small steps between two points, so no square on the way is missed.
      const n = Math.max(1, Math.ceil(Math.max(Math.abs(x - px), Math.abs(y - py)) / (step * 0.4)));
      for (let s = 1; s <= n; s++) visit(px + ((x - px) * s) / n, py + ((y - py) * s) / n, i);
    }),
  );
  return { squares: [...seen.values()], size, step };
}
export const sizeWords = (km: number) => (km < 1 ? `${Math.round(km * 1000)} m` : `${km} km`);
export const areaOf = (g: Ground, n = g.squares.length) => n * g.size * g.size;
