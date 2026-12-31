import { alpha, type Ctx, type Pts } from './kit';

export interface Patch {
  pts: Pts;
  colour: string;
  /** How large it is against the others, 0 to 1. */
  size: number;
}
const RING: Pts = Array.from({ length: 13 }, (_, i) => [Math.cos((i / 12) * Math.PI * 2) * 0.4, Math.sin((i / 12) * Math.PI * 2) * 0.4]);
/** Something with no route is a small ring. */
export const ringOf = (): Pts => RING;

/** Two steps that never fall into line with each other, so the ball fills evenly however many routes there are. */
const [DOWN, ROUND] = [0.7548776662, 0.5698402910];
/**
 * Routes spread evenly over a ball that turns. Those at the back show faintly through it.
 * `turn` is in radians; `shown` is how many are there yet.
 */
export function globe(ctx: Ctx, list: Patch[], x: number, y: number, r: number, turn: number, o: { shown?: number; ground: string; strength?: number }) {
  const n = list.length;
  if (!n) return;
  const shown = o.shown ?? n;
  const strength = o.strength ?? 1;
  const span = Math.min(0.95, 2.7 / Math.sqrt(Math.max(n, 6)));
  const tilt = 0.35;
  const [ct, st] = [Math.cos(tilt), Math.sin(tilt)];
  const place = (px: number, py: number, pz: number): [number, number, number] => [px, py * ct - pz * st, py * st + pz * ct];
  const drawn = list.slice(0, Math.ceil(shown)).map((p, i) => {
    const up = 1 - 2 * ((0.5 + i * DOWN) % 1);
    const round = Math.sqrt(Math.max(0, 1 - up * up));
    const a = i * ROUND * Math.PI * 2 + turn;
    const c = [Math.cos(a) * round, up, Math.sin(a) * round];
    const east = [-Math.sin(a), 0, Math.cos(a)];
    const south = [Math.cos(a) * up, -round, Math.sin(a) * up];
    const k = span * (0.55 + 0.45 * p.size) * Math.min(1, shown - i);
    const line = p.pts.map(([u, w]) => {
      const q = [0, 1, 2].map((d) => c[d] + (east[d] * u + south[d] * w) * k);
      const len = Math.hypot(q[0], q[1], q[2]);
      return place(q[0] / len, -q[1] / len, q[2] / len);
    });
    return { line, colour: p.colour, deep: place(c[0], -c[1], c[2])[2] };
  });
  const width = Math.max(2.2, Math.min(7, r * 0.09 / Math.sqrt(n) + 1.8));
  const stroke = (front: boolean) => {
    for (const d of drawn) {
      if (d.deep >= 0 !== front) continue;
      ctx.beginPath();
      for (const [px, py] of d.line) ctx.lineTo(x + px * r, y + py * r);
      ctx.strokeStyle = alpha(d.colour, (front ? 0.6 + 0.4 * d.deep : 0.16) * strength);
      ctx.lineWidth = front ? width : width * 0.7;
      ctx.stroke();
    }
  };
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  stroke(false);
  // A little of the paper over the back half, so the front stands out.
  const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y, r);
  g.addColorStop(0, alpha(o.ground, 0.55 * strength));
  g.addColorStop(1, alpha(o.ground, 0.1 * strength));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  stroke(true);
}
