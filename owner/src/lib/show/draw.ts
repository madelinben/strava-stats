import { FONT, MONTH_CAPS, PALETTES, clamp01, ease, formatHm, out, text, type Colours, type Palette } from '../draw-kit';
import type { PlayerRun } from '../route-video';
import { CLIMB, bright, chance, dotsOf, firework, hills, sparkWord, starfield, type Shell } from './fireworks';
import { globe, ringOf, type Patch } from './globe';
import { areaOf, sizeWords } from './ground';
import { alpha, cover, dot, lerp, route, type Box, type Ctx } from './kit';
import { pileOf } from './pile';
import { displayOf, hasBurst, reasonOf, sumOf, type Display, type Lit, type Show, type ShowId, type ShowTotals } from './scene';

export const SHOW_POSTER = { w: 1080, h: 1350 };
const [W, H] = [1080, 1920];
const n0 = (n: number) => Math.round(n).toLocaleString('en-GB');
const PARTY = ['#ffc857', '#ff7a90', '#7ad7ff', '#9ff29a', '#d9a6ff'];
/** Fireworks need the dark whichever style is chosen. */
const SKIES: Record<Palette, string> = { cream: '#24123f', night: '#0a1030' };
const skyOf = (p: Palette): Colours => ({ ...PALETTES.night, bg: SKIES[p], ink: '#fff8ea', muted: '#cdd3ea', accent: '#ffc857' });

function fill(ctx: Ctx, colour: string, w: number, h: number) {
  ctx.fillStyle = colour;
  ctx.fillRect(0, 0, w, h);
}
/** One line that shrinks to fit. */
function fit(ctx: Ctx, s: string, x: number, y: number, size: number, max: number, colour: string, align: CanvasTextAlign = 'center', weight = 900) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  text(ctx, s, x, y, Math.floor(size * Math.min(1, max / Math.max(ctx.measureText(s).width, 1))), colour, align, weight);
}
function footer(ctx: Ctx, c: Colours, t: ShowTotals) {
  const km = n0(t.km);
  ctx.font = `900 180px ${FONT}`;
  const wide = ctx.measureText(km).width;
  text(ctx, km, W / 2 - wide / 2 - 45, 1640, 180, c.ink, 'left', 900);
  text(ctx, 'km', W / 2 + wide / 2 - 25, 1640, 64, c.accent, 'left', 900);
  ([[n0(t.n), 'ACTIVITIES'], [formatHm(t.sec), 'MOVING TIME'], [`${n0(t.elevM)} m`, 'CLIMBED']] as const).forEach(([v, l], i) => {
    text(ctx, v, 180 + i * 360, 1740, 66, c.ink, 'center', 900);
    text(ctx, l, 180 + i * 360, 1790, 28, c.muted, 'center', 700, 4);
  });
}
const line = (t: ShowTotals) => `${n0(t.km)} km   ·   ${n0(t.n)} activities   ·   ${formatHm(t.sec)}`;

// ---------------------------------------------------------------- fireworks

const SPOTS: Array<[number, number, number]> = [
  [0.5, 0.4, 0.27], [0.19, 0.2, 0.17], [0.82, 0.2, 0.17], [0.17, 0.66, 0.16], [0.84, 0.66, 0.16],
  [0.5, 0.08, 0.11], [0.5, 0.79, 0.12], [0.33, 0.93, 0.085], [0.7, 0.93, 0.085], [0.08, 0.44, 0.08], [0.93, 0.44, 0.08],
];
function fireworksPoster(ctx: Ctx, s: Show, p: Palette) {
  const { w, h } = SHOW_POSTER;
  const c = skyOf(p);
  const sky = { y: 30, h: 900 };
  // Events and personal bests first, then the longest.
  const runs = [...s.runs].sort((a, b) => Number(s.highlights.has(b.id)) - Number(s.highlights.has(a.id)) || b.km - a.km);
  const pics = s.pics.slice(0, runs.length ? 5 : 11);
  fill(ctx, c.bg, w, h);
  starfield(ctx, w, h * 0.8, c.ink);
  let [r, k] = [0, 0];
  const shells = SPOTS.flatMap(([x, y, size], i): Shell[] => {
    const at = { x: x * w, y: sky.y + y * sky.h, r: size * w, seed: i + 1 };
    if (k < pics.length && (i % 2 === 1 || r >= runs.length)) return [{ ...at, r: at.r * 1.05, pic: pics[k++], colour: PARTY[i % PARTY.length] }];
    const run = runs[r++];
    return run ? [{ ...at, pts: run.pts, colour: s.highlights.has(run.id) ? c.accent : bright(run.colour) }] : [];
  });
  runs.slice(r, r + 46).forEach((run, i) => {
    const spot = { x: chance(i + 40) * w, y: sky.y + chance(i * 5 + 9) * sky.h * 1.02, r: 26 + 22 * chance(i * 2) };
    if (!shells.some((q) => Math.hypot(q.x - spot.x, q.y - spot.y) < q.r + spot.r)) firework(ctx, { ...spot, seed: i + 60, pts: run.pts, colour: bright(run.colour) }, 0.4);
  });
  shells.forEach((q) => firework(ctx, q, 0.36));
  hills(ctx, w, h, sky.y + sky.h + 30, '#04060f');
  text(ctx, String(s.year), w / 2, 1165, 190, c.ink, 'center', 900);
  text(ctx, 'HAPPY NEW YEAR', w / 2, 1240, 60, c.accent, 'center', 900, 4);
  fit(ctx, line(sumOf(s.log)), w / 2, 1305, 40, 960, c.muted, 'center', 700);
}

const displays = new WeakMap<Show, Display>();
function displayFor(s: Show): Display {
  const known = displays.get(s) ?? displayOf(s);
  displays.set(s, known);
  return known;
}
const GROUND = 1440;
function fireworksFrame(ctx: Ctx, s: Show, t: number, p: Palette) {
  const c = skyOf(p);
  const show = displayFor(s);
  const since = t - show.end;
  const live = show.lit.filter((l) => t > l.at && t < l.at + l.life);
  const shell = (l: Lit): Shell => {
    const i = show.lit.indexOf(l);
    return { x: l.x, y: l.y, r: l.r, seed: i + 1, colour: l.run ? (l.best ? c.accent : bright(l.run.colour)) : PARTY[i % PARTY.length], pts: l.run?.pts, pic: l.photo === undefined ? undefined : s.pics[l.photo] };
  };
  fill(ctx, c.bg, W, H);
  starfield(ctx, W, 1400, c.ink, t);
  live.forEach((l) => firework(ctx, shell(l), (t - l.at) / l.life, GROUND));
  for (let i = 0; since > 0 && i < 26 && s.runs.length; i++) {
    const run = s.runs[Math.floor(chance(i * 17) * s.runs.length)];
    // Above and below the words, so they can be read.
    const y = i % 2 ? 300 + 190 * chance(i * 5) : 1110 + 170 * chance(i * 5);
    firework(ctx, { x: 140 + 800 * ((i * 0.618) % 1), y, r: 120 + 80 * chance(i), seed: i + 90, colour: PARTY[i % PARTY.length], pts: run.pts }, (since - i * 0.2) / 2.4, GROUND);
  }
  hills(ctx, W, H, GROUND - 20, '#04060f');
  const title = String(s.year);
  if (since > 0) sparkWord(ctx, dotsOf(title, `900 100px ${FONT}`), W / 2, 740, 460, c.accent, clamp01(since / 1.4), t);
  else if (t < 1.5) {
    ctx.save();
    ctx.globalAlpha = 1 - out((t - 0.9) / 0.6);
    text(ctx, title, W / 2, 800, 260, c.accent, 'center', 900);
    ctx.restore();
  }
  if (since > 1) {
    ctx.save();
    ctx.globalAlpha = out((since - 1) / 0.8);
    text(ctx, 'HAPPY NEW YEAR', W / 2, 1010, 96, c.ink, 'center', 900, 4);
    ctx.restore();
  }
  const named = live.filter((l) => l.best && hasBurst(l, t)).at(-1);
  const why = named?.run && since <= 0 ? reasonOf(s, named.run) : null;
  if (named && why) {
    const age = t - named.at - named.life * CLIMB;
    ctx.save();
    ctx.globalAlpha = out(age / 0.3) * clamp01((named.life * (1 - CLIMB) - age) / 0.5);
    fit(ctx, why[0], W / 2, 1290, 88, 960, c.ink);
    fit(ctx, why[1], W / 2, 1350, 46, 960, c.muted, 'center', 700);
    ctx.restore();
  }
  text(ctx, `${s.year}  ·  ${s.label}`, W / 2, 200, 44, c.accent, 'center', 800, 8);
  const last = show.lit.filter((l) => l.run && hasBurst(l, t)).at(-1)?.run;
  footer(ctx, c, sumOf(since > 0 ? s.log : last ? s.log.filter((a) => a.date <= last.date) : []));
}

// ---------------------------------------------------------------- the globe

/** Deep colours on cream, light ones at night. */
const DEEP: Record<string, string> = {};
const toneOf = (run: PlayerRun, p: Palette) => (p === 'night' ? run.colour : (DEEP[run.colour] ??= deepen(run.colour)));
function deepen(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  return `#${[16, 8, 0].map((by) => Math.round(((n >> by) & 255) * 0.55).toString(16).padStart(2, '0')).join('')}`;
}
const ENOUGH = 40;
function patches(s: Show, p: Palette): Patch[] {
  const list = s.runs.slice(-400);
  const longest = Math.max(...list.map((r) => r.km), 0.1);
  const each = list.length > 150 ? 4 : 2;
  const once = list.map((r) => ({ pts: r.pts.length > 1 ? r.pts.filter((_, i) => i % each === 0 || i === r.pts.length - 1) : ringOf(), colour: toneOf(r, p), size: Math.sqrt(r.km / longest) }));
  return Array.from({ length: Math.ceil(ENOUGH / Math.max(once.length, 1)) }, () => once).flat();
}
function globePoster(ctx: Ctx, s: Show, p: Palette) {
  const c = PALETTES[p];
  fill(ctx, c.bg, SHOW_POSTER.w, SHOW_POSTER.h);
  text(ctx, String(s.year), 60, 150, 140, c.ink, 'left', 900);
  text(ctx, `MY WORLD  ·  ${s.label}`, 1020, 150, 34, c.accent, 'right', 800, 4);
  globe(ctx, patches(s, p), 540, 680, 440, 0.6, { ground: c.bg });
  fit(ctx, line(sumOf(s.log)), 540, 1260, 52, 960, c.ink, 'center', 800);
}
const COUNT = 5;
const EACH = 2.7;
const REST = 3.5;
/** The highlights worth a stop: at most 4, spread over the year. */
function stopsOf(s: Show): PlayerRun[] {
  const all = s.runs.filter((r) => s.highlights.has(r.id));
  return all.length <= 4 ? all : [0, 1, 2, 3].map((i) => all[Math.round((i * (all.length - 1)) / 3)]);
}
function globeFrame(ctx: Ctx, s: Show, t: number, p: Palette) {
  const c = PALETTES[p];
  const list = patches(s, p);
  const stops = stopsOf(s);
  const k = ease(clamp01(t / COUNT));
  const i = Math.floor((t - COUNT) / EACH);
  const run = t >= COUNT ? stops[i] : undefined;
  const into = t - COUNT - i * EACH;
  const near = run ? out(into / 0.5) * clamp01((EACH - into) / 0.4) : 0;
  fill(ctx, c.bg, W, H);
  text(ctx, `MY WORLD  ·  ${s.label}`, W / 2, 215, 40, c.accent, 'center', 800, 8);
  text(ctx, String(s.year), W / 2, 350, 150, c.ink, 'center', 900);
  globe(ctx, list, W / 2, 890, 440, t * 0.42, { shown: k * list.length, ground: c.bg, strength: 1 - 0.82 * near });
  const why = run && reasonOf(s, run);
  if (run && why) {
    ctx.save();
    ctx.globalAlpha = near;
    const head = route(ctx, run.pts, { x: 200, y: 580, w: 680, h: 680 }, c.accent, 18, ease(clamp01(into / 1.4)));
    if (head) dot(ctx, head, 20, c.ink);
    fit(ctx, why[0], W / 2, 450, 72, 940, c.accent);
    fit(ctx, why[1], W / 2, 1400, 48, 940, c.ink, 'center', 800);
    ctx.restore();
  }
  footer(ctx, c, sumOf(s.log.slice(0, Math.round(k * s.log.length))));
}

// ---------------------------------------------------------------- the squares explored

function squares(ctx: Ctx, s: Show, b: Box, upto: number, c: Colours) {
  const { ground, routes } = s.area;
  const half = b.w / 2;
  const size = ground.step * half;
  for (const q of ground.squares) {
    const age = upto - q.first;
    if (age <= 0) continue;
    const gap = (1 - out(age)) * size * 0.5 + Math.max(1, size * 0.05);
    ctx.fillStyle = age < 2 && upto < 1e6 ? c.ink : c.accent;
    ctx.fillRect(b.x + half + q.col * size + gap, b.y + half + q.row * size + gap, size - 2 * gap, size - 2 * gap);
  }
  const faint = alpha(c.bg, Math.min(0.55, Math.max(0.14, 14 / routes.length)));
  routes.forEach(({ pts }, i) => i < upto && route(ctx, pts, b, faint, 2.4));
}
const km2 = (n: number) => (n < 10 ? n.toFixed(1) : n0(n));
function groundPoster(ctx: Ctx, s: Show, p: Palette) {
  const c = PALETTES[p];
  const { ground } = s.area;
  fill(ctx, c.bg, SHOW_POSTER.w, SHOW_POSTER.h);
  squares(ctx, s, { x: 70, y: 40, w: 940, h: 940 }, Infinity, c);
  text(ctx, String(s.year), 60, 1130, 130, c.ink, 'left', 900);
  text(ctx, s.label, 1020, 1130, 36, c.accent, 'right', 800, 4);
  text(ctx, `Every ${sizeWords(ground.size)} square I set foot in`, 62, 1192, 42, c.muted, 'left', 700);
  fit(ctx, `${n0(ground.squares.length)} squares   ·   ${km2(areaOf(ground))} km² explored`, 60, 1286, 58, 960, c.ink, 'left', 900);
}
const GROW = 11;
function groundFrame(ctx: Ctx, s: Show, t: number, p: Palette) {
  const c = PALETTES[p];
  const { ground, routes } = s.area;
  const over = t > GROW + 0.6;
  const upto = over ? Infinity : clamp01((t - 0.5) / (GROW - 0.5)) * (routes.length + 1);
  const n = ground.squares.filter((q) => q.first < upto).length;
  const now = routes[Math.min(routes.length - 1, Math.max(0, Math.floor(over ? routes.length - 1 : upto)))];
  fill(ctx, c.bg, W, H);
  text(ctx, over || !now ? String(s.year) : `${MONTH_CAPS[Number(now.date.slice(5, 7)) - 1]} ${s.year}`, W / 2, 215, 40, c.accent, 'center', 800, 8);
  text(ctx, 'NEW GROUND', W / 2, 350, 140, c.ink, 'center', 900);
  squares(ctx, s, { x: 60, y: 460, w: 960, h: 960 }, upto, c);
  text(ctx, n0(n), W / 2, 1640, 180, c.ink, 'center', 900);
  text(ctx, `SQUARES OF ${sizeWords(ground.size).toUpperCase()}`, W / 2, 1700, 36, c.accent, 'center', 800, 5);
  text(ctx, `${km2(areaOf(ground, n))} km² explored`, W / 2, 1780, 54, c.muted, 'center', 700);
}

// ---------------------------------------------------------------- the photo pile

function drop(ctx: Ctx, s: Show, i: number, b: Box, k: number) {
  if (k <= 0) return;
  ctx.save();
  ctx.globalAlpha = clamp01(k * 3);
  const size = lerp(1.35, 1, out(k));
  ctx.translate(b.x + b.w / 2, b.y + b.h / 2);
  ctx.scale(size, size);
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.fillRect(-b.w / 2 - 5, -b.h / 2 - 3, b.w + 10, b.h + 12);
  cover(ctx, s.pics[i], { x: -b.w / 2, y: -b.h / 2, w: b.w, h: b.h });
  ctx.restore();
}
function shade(ctx: Ctx, w: number, h: number, from: number, k: number) {
  const g = ctx.createLinearGradient(0, h * from, 0, h);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(0.55, `rgba(0,0,0,${0.66 * k})`);
  g.addColorStop(1, `rgba(0,0,0,${0.92 * k})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, h * from, w, h * (1 - from));
}
function behind(ctx: Ctx, s: Show, w: number, h: number) {
  fill(ctx, '#0c0d12', w, h);
  if (!s.pics[0]) return;
  ctx.save();
  ctx.globalAlpha = 0.4;
  cover(ctx, s.pics[0], { x: 0, y: 0, w, h });
  ctx.restore();
}
function pilePoster(ctx: Ctx, s: Show) {
  const { w, h } = SHOW_POSTER;
  behind(ctx, s, w, h);
  // The newest are kept when there are too many to see.
  const some = { ...s, pics: s.pics.slice(-18) };
  pileOf(some.pics, { x: 40, y: 40, w: 1000, h: 1040 }).forEach((b, i) => drop(ctx, some, i, b, 1));
  shade(ctx, w, h, 0.6, 1);
  text(ctx, String(s.year), w / 2, 1210, 190, '#ffffff', 'center', 900);
  fit(ctx, line(sumOf(s.log)), w / 2, 1290, 46, 960, '#ffffff', 'center', 700);
}
const LEAD = 0.6;
const HOLD = 3;
const gapOf = (n: number) => Math.min(0.75, Math.max(0.25, 12 / Math.max(n, 1)));
function pileFrame(ctx: Ctx, s: Show, t: number) {
  const gap = gapOf(s.pics.length);
  const end = LEAD + s.pics.length * gap;
  behind(ctx, s, W, H);
  pileOf(s.pics, { x: 50, y: 230, w: 980, h: 1330 }).forEach((b, i) => drop(ctx, s, i, b, clamp01((t - LEAD - i * gap) / 0.45)));
  shade(ctx, W, H, 0.35, clamp01((t - end) / 0.6));
  const [early, late] = [1 - clamp01((t - 0.9) / 0.4), out((t - end) / 0.6)];
  if (early <= 0 && late <= 0) return;
  ctx.save();
  ctx.globalAlpha = Math.max(early, late);
  text(ctx, String(s.year), W / 2, late > 0 ? 1500 : 960, 260, '#ffffff', 'center', 900);
  if (late > 0) fit(ctx, line(sumOf(s.log)), W / 2, 1600, 54, 960, '#ffffff', 'center', 800);
  ctx.restore();
}

// ---------------------------------------------------------------- choosing one

export function drawShowPoster(ctx: Ctx, id: ShowId, s: Show, p: Palette): void {
  switch (id) {
    case 'fireworks':
      return fireworksPoster(ctx, s, p);
    case 'globe':
      return globePoster(ctx, s, p);
    case 'ground':
      return groundPoster(ctx, s, p);
    case 'pile':
      return pilePoster(ctx, s);
    default: {
      const never: never = id;
      return never;
    }
  }
}
export function drawShowFrame(ctx: Ctx, id: ShowId, s: Show, t: number, p: Palette): void {
  switch (id) {
    case 'fireworks':
      return fireworksFrame(ctx, s, t, p);
    case 'globe':
      return globeFrame(ctx, s, t, p);
    case 'ground':
      return groundFrame(ctx, s, t, p);
    case 'pile':
      return pileFrame(ctx, s, t);
    default: {
      const never: never = id;
      return never;
    }
  }
}
export function showSeconds(id: ShowId, s: Show): number {
  switch (id) {
    case 'fireworks':
      return displayFor(s).total;
    case 'globe':
      return COUNT + stopsOf(s).length * EACH + REST;
    case 'ground':
      return GROW + 3.6;
    case 'pile':
      return LEAD + s.pics.length * gapOf(s.pics.length) + HOLD;
    default: {
      const never: never = id;
      return never;
    }
  }
}
/** Whether there is anything to draw. */
export const canShow = (id: ShowId, s: Show) => (id === 'pile' ? s.pics.length > 0 : id === 'ground' ? s.area.routes.length > 0 : s.runs.length > 0);
