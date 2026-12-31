import { drawCover } from '../export/photoArt';
import { clamp01, ease, out, withAlpha } from '../draw-kit';

/** The few drawing helpers the shows need, over this site's own. The shows are shared with get-out-there-app. */
export { clamp01, ease, out };
export type Ctx = CanvasRenderingContext2D;
export type Pts = Array<[number, number]>;
export type Drawable = HTMLImageElement;
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const alpha = withAlpha;
export function dot(ctx: Ctx, at: [number, number], r: number, colour: string) {
  ctx.beginPath();
  ctx.arc(at[0], at[1], r, 0, Math.PI * 2);
  ctx.fillStyle = colour;
  ctx.fill();
}
/** People stand a little above the middle of most photos. */
export const cover = (ctx: Ctx, img: Drawable, b: Box) => drawCover(ctx, img, b.x, b.y, b.w, b.h, 0.42);

/** A route centred in a box, or its first part. Returns where it has got to. */
export function route(ctx: Ctx, pts: Pts, b: Box, colour: string, width: number, frac = 1): [number, number] | null {
  if (pts.length < 2 || frac <= 0) return null;
  const half = Math.min(b.w, b.h) / 2;
  const at = (i: number): [number, number] => [b.x + b.w / 2 + pts[i][0] * half, b.y + b.h / 2 + pts[i][1] * half];
  const n = Math.max(1, Math.round(clamp01(frac) * (pts.length - 1)));
  ctx.beginPath();
  for (let i = 0; i <= n; i++) ctx.lineTo(...at(i));
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = colour;
  ctx.lineWidth = width;
  ctx.stroke();
  return at(n);
}
