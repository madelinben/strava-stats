import { chance } from './fireworks';
import type { Box, Drawable } from './kit';

/** Where each photo of a pile lands. Each keeps its own shape. The pile covers the box from the outside in, so the newest are in the middle. */
export function pileOf(pics: Array<Pick<Drawable, 'width' | 'height'>>, b: Box): Box[] {
  const n = pics.length;
  const area = b.w * b.h * (n < 4 ? 0.34 : n < 9 ? 0.2 : 0.14);
  return pics.map((p, i) => {
    const shape = Math.min(1.7, Math.max(0.62, p.width / Math.max(p.height, 1)));
    const w = Math.min(b.w * 0.92, Math.sqrt(area * shape) * (0.9 + 0.25 * chance(i * 3 + 2)));
    const h = w / shape;
    const a = i * 2.39996 + 0.7;
    const out = n === 1 ? 0 : Math.sqrt(1 - i / n);
    // The furthest a photo can be from the middle and still be inside.
    const [rx, ry] = [Math.max(0, (b.w - w) / 2), Math.max(0, (b.h - h) / 2)];
    const push = (v: number) => Math.sign(v) * Math.min(1, Math.abs(v) * 1.25);
    return { x: b.x + b.w / 2 + push(Math.cos(a)) * rx * out - w / 2, y: b.y + b.h / 2 + push(Math.sin(a)) * ry * out - h / 2, w, h };
  });
}
