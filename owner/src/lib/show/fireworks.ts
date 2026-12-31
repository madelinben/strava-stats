import { alpha, clamp01, cover, dot, ease, lerp, out, type Box, type Ctx, type Drawable, type Pts } from './kit';

/** The same number between 0 and 1 for the same seed, so a frame always looks the same. */
export const chance = (seed: number) => {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
/** A colour bright enough to be a light in the dark, with its hue kept. */
export function bright(hex: string, light = 0.68): string {
  const n = parseInt(hex.slice(1), 16);
  const rgb = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((x) => x / 255);
  const [hi, lo] = [Math.max(...rgb), Math.min(...rgb)];
  if (hi - lo < 0.06) return '#ffe2a8';
  // Stretch the colour to full strength, then add white until it is light enough.
  const full = rgb.map((x) => (x - lo) / (hi - lo));
  return `#${full.map((x) => Math.round(255 * lerp(x, 1, light * 0.62)).toString(16).padStart(2, '0')).join('')}`;
}

export interface Shell {
  /** Where it bursts, and how wide. */
  x: number;
  y: number;
  r: number;
  colour: string;
  seed: number;
  /** What it bursts into: a route in a -1..1 box, or a photo. */
  pts?: Pts;
  pic?: Drawable;
}
/** Share of a shell's life spent climbing. */
export const CLIMB = 0.3;

function trail(ctx: Ctx, s: Shell, ground: number, p: number, strength: number) {
  const lean = (chance(s.seed) - 0.5) * 130;
  const at = (k: number): [number, number] => [s.x + lean * (1 - k) * (1 - k), lerp(ground, s.y, out(k))];
  for (let i = 0; i < 14; i++) {
    const k = p - i * 0.035;
    if (k <= 0 || k > 1) continue;
    dot(ctx, at(k), Math.max(1, 6 - i * 0.36), alpha(s.colour, strength * (1 - i / 14)));
  }
}

/** Straight sparks thrown out all round, falling a little as they die. */
function sparks(ctx: Ctx, s: Shell, from: number, to: number, n: number, fall: number, strength: number) {
  ctx.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const a = ((i + chance(s.seed + i) * 0.7) / n) * Math.PI * 2;
    const reach = s.r * lerp(from, to, 0.55 + 0.45 * chance(s.seed * 3 + i));
    const start = s.r * from;
    const [cx, cy] = [Math.cos(a), Math.sin(a)];
    const tip: [number, number] = [s.x + cx * reach, s.y + cy * reach + fall];
    const g = ctx.createLinearGradient(s.x + cx * start, s.y + cy * start + fall * 0.5, ...tip);
    g.addColorStop(0, alpha(s.colour, 0));
    g.addColorStop(1, alpha(s.colour, strength));
    ctx.strokeStyle = g;
    ctx.lineWidth = Math.max(1.5, s.r * 0.012);
    ctx.beginPath();
    ctx.moveTo(s.x + cx * start, s.y + cy * start + fall * 0.5);
    ctx.lineTo(...tip);
    ctx.stroke();
    dot(ctx, tip, Math.max(1.6, s.r * 0.016), alpha('#fff6df', strength));
  }
}

/** The route drawn in light: a wide soft line, its colour, and a white-hot middle. */
function glowing(ctx: Ctx, s: Shell, pts: Pts, size: number, fall: number, strength: number) {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (const [x, y] of pts) ctx.lineTo(s.x + x * size, s.y + y * size + fall);
  const w = Math.max(2.4, s.r * 0.03);
  for (const [k, a, c] of [[5, 0.14, s.colour], [2.4, 0.3, s.colour], [1, 0.95, s.colour], [0.36, 0.9, '#ffffff']] as const) {
    ctx.lineWidth = w * k;
    ctx.strokeStyle = alpha(c, a * strength);
    ctx.stroke();
  }
}

/** One firework, `p` of the way through its life. `ground` is where it was lit; leave it out for a still with no climb. */
export function firework(ctx: Ctx, s: Shell, p: number, ground?: number) {
  if (p <= 0 || p >= 1) return;
  if (ground !== undefined && p < CLIMB) {
    trail(ctx, s, ground, p / CLIMB, 0.95);
    return;
  }
  const k = ground === undefined ? p : (p - CLIMB) / (1 - CLIMB);
  const grow = out(k * 2.4);
  const strength = 1 - ease(clamp01((k - 0.55) / 0.45));
  const fall = k * k * s.r * 0.3;
  const wide = s.pic ? 0.72 : 0.8;
  sparks(ctx, s, wide * grow * 0.9, (wide + 0.42) * grow, s.r > 110 ? 44 : 22, fall, strength * 0.9);
  if (s.pic) {
    const r = s.r * 0.72 * grow;
    if (r < 2) return;
    const b: Box = { x: s.x - r, y: s.y - r + fall * 0.4, w: r * 2, h: r * 2 };
    ctx.save();
    ctx.globalAlpha *= strength;
    ctx.beginPath();
    ctx.arc(s.x, s.y + fall * 0.4, r, 0, Math.PI * 2);
    ctx.lineWidth = Math.max(4, s.r * 0.05);
    ctx.strokeStyle = s.colour;
    ctx.stroke();
    ctx.clip();
    cover(ctx, s.pic, b);
    ctx.restore();
    return;
  }
  if (!s.pts?.length) return;
  glowing(ctx, s, s.pts, s.r * 0.72 * grow, fall, strength);
  // Every so often along the route a spark flies off it.
  const each = Math.max(1, Math.floor(s.pts.length / 30));
  s.pts.forEach(([x, y], i) => {
    if (i % each) return;
    const far = 0.72 * grow * (1.06 + 0.24 * k * chance(s.seed + i * 5));
    dot(ctx, [s.x + x * s.r * far, s.y + y * s.r * far + fall * 1.3], Math.max(1.4, s.r * 0.013), alpha(i % 2 ? '#fff6df' : s.colour, strength * 0.9));
  });
}

/** A made-up night sky. */
export function starfield(ctx: Ctx, w: number, h: number, colour: string, t = 0) {
  for (let i = 0; i < 150; i++) {
    const twinkle = 0.75 + 0.25 * Math.sin(t * 1.3 + i);
    dot(ctx, [chance(i + 1) * w, chance(i * 7 + 3) * h], 1 + chance(i * 3) * 1.8, alpha(colour, (0.12 + 0.35 * chance(i * 11)) * twinkle));
  }
}
/** Two lines of dark hills for the fireworks to be lit from. */
export function hills(ctx: Ctx, w: number, h: number, top: number, colour: string) {
  for (const [k, a] of [[0, 0.55], [1, 1]] as const) {
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 12) ctx.lineTo(x, top + k * 46 + Math.sin(x / (170 - k * 40) + k * 2.4) * 26 + Math.sin(x / 61 + k) * 8);
    ctx.lineTo(w, h);
    ctx.fillStyle = alpha(colour, a);
    ctx.fill();
  }
}

const shapes = new Map<string, Pts>();
/** Dots that spell a word, each in a -1..1 box across. Kept, because finding them is slow. */
export function dotsOf(word: string, font: string): Pts {
  const key = `${font}|${word}`;
  const known = shapes.get(key);
  if (known) return known;
  const c = document.createElement('canvas');
  [c.width, c.height] = [Math.max(200, word.length * 76), 130];
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.font = font;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(word, c.width / 2, 68);
  const { data } = g.getImageData(0, 0, c.width, c.height);
  const pts: Pts = [];
  for (let y = 2; y < c.height; y += 5) for (let x = 2; x < c.width; x += 5) if (data[(y * c.width + x) * 4 + 3] > 130) pts.push([(x / c.width) * 2 - 1, ((y - 65) / c.width) * 2]);
  c.width = 0;
  if (shapes.size > 40) shapes.clear();
  // Trimmed to the letters themselves, so every word fills its width.
  const half = Math.max(0.01, ...pts.map(([x]) => Math.abs(x)));
  const trimmed = pts.map(([x, y]): [number, number] => [x / half, y / half]);
  shapes.set(key, trimmed);
  return trimmed;
}
/** A word written in sparks that burst from its middle. `p` goes from 0 to 1 and stays there. */
export function sparkWord(ctx: Ctx, pts: Pts, x: number, y: number, half: number, colour: string, p: number, t = 0) {
  const grow = out(p * 1.3);
  pts.forEach(([px, py], i) => {
    const late = clamp01(grow * (1.15 - 0.15 * chance(i)));
    const shine = 0.72 + 0.28 * Math.sin(t * 5 + i * 2.1);
    const at: [number, number] = [x + px * half * late, y + py * half * late];
    dot(ctx, at, half * 0.018, alpha(colour, 0.2));
    dot(ctx, at, half * 0.0096, alpha(i % 5 ? colour : '#ffffff', shine));
  });
}
