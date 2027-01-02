import { drawCover } from './export/photoArt';
import { FONT, MONTH_ABBR, MONTH_CAPS, PALETTES, clamp01, drawFlag, ease, formatHm, out, roundRect, text, withAlpha, type Colours, type Palette } from './draw-kit';
import { SPORT_BUCKETS } from './sports';
import { MONTH_TAIL, ZOOM_IN, ZOOM_OUT, beatAt, monthGrid, type DayCell, type MediaDay, type MediaTimeline, type MediaTotals } from './media-year';

export const MEDIA_POSTER = { w: 1080, h: 1350 };
export const MEDIA_VIDEO = { w: 1080, h: 1920 };

export type Images = Map<string, HTMLImageElement>;

export interface MediaScene {
  year: number;
  /** Set for a lifetime poster: replaces the year, and event dates show theirs. */
  span?: string;
  /** "ALL SPORTS", "RUNNING"… */
  label: string;
  days: MediaDay[];
  /** The main activity of every active date (yyyy-mm-dd). */
  cells: Map<string, DayCell>;
  images: Images;
  palette: Palette;
}

/** Cell colours by activity type, deep enough for a white route on both styles. */
const CELL_TONES: Record<string, string> = {
  run: '#b8493f',
  ride: '#2f6ea5',
  hike: '#43794f',
  walk: '#7d7a35',
  padel: '#7b559f',
  soccer: '#2c8078',
  rowing: '#3a6f8f',
  triathlon: '#a8662b',
  other: '#6b7280',
};
const toneOf = (bucketId: string) => CELL_TONES[bucketId] ?? CELL_TONES.other;

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** People stand a little above the middle of most photos. */
const FOCUS_Y = 0.42;
const iso = (y: number, m: number, d: number) => `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const mix = (a: Box, b: Box, t: number): Box => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), w: lerp(a.w, b.w, t), h: lerp(a.h, b.h, t) });

/** One line of text shrunk, then cut with an ellipsis, to stay inside `max` px. */
function fitText(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, max: number, colour: string, align: CanvasTextAlign = 'left', weight = 800) {
  const width = (str: string, px: number) => {
    ctx.font = `${weight} ${px}px ${FONT}`;
    return ctx.measureText(str).width;
  };
  let px = size;
  while (px > size * 0.7 && width(s, px) > max) px -= 1;
  let str = s;
  while (str.length > 1 && width(str === s ? s : `${str}…`, px) > max) str = str.slice(0, -1).trimEnd();
  text(ctx, str === s ? s : `${str}…`, x, y, px, colour, align, weight);
}

const imageOf = (scene: MediaScene, day: MediaDay, n = 0) => scene.images.get(day.photos[n] ?? '');

/** A route in white, centred in a box; `frac` draws only its first part. */
function drawCellRoute(ctx: CanvasRenderingContext2D, pts: Array<[number, number]>, b: Box, frac = 1) {
  const half = Math.min(b.w, b.h) / 2;
  const cx = b.x + b.w / 2;
  const cy = b.y + b.h / 2;
  const upto = clamp01(frac) * (pts.length - 1);
  if (upto <= 0) return;
  const at = (i: number): [number, number] => [cx + pts[i][0] * half, cy + pts[i][1] * half];
  ctx.beginPath();
  ctx.moveTo(...at(0));
  for (let i = 1; i <= Math.floor(upto); i++) ctx.lineTo(...at(i));
  const n = Math.floor(upto);
  if (n < pts.length - 1) {
    const [a, z] = [at(n), at(n + 1)];
    ctx.lineTo(a[0] + (z[0] - a[0]) * (upto - n), a[1] + (z[1] - a[1]) * (upto - n));
  }
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = Math.max(1.6, half * 0.085);
  ctx.stroke();
}

/** A name broken into at most `max` lines that fit `width`; the last one ends in "…" when words are left over. */
function wrapText(ctx: CanvasRenderingContext2D, s: string, size: number, width: number, max: number): string[] {
  ctx.font = `800 ${size}px ${FONT}`;
  const fits = (t: string) => ctx.measureText(t).width <= width;
  const cut = (t: string) => {
    if (fits(t)) return t;
    let k = t.length;
    while (k > 1 && !fits(`${t.slice(0, k)}…`)) k -= 1;
    return `${t.slice(0, k)}…`;
  };
  const lines: string[] = [];
  for (const word of s.split(/\s+/).filter(Boolean)) {
    const last = lines.at(-1);
    if (last !== undefined && fits(`${last} ${word}`)) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  if (lines.length > max) lines.splice(max - 1, lines.length, lines.slice(max - 1).join(' '));
  return lines.map(cut);
}

/** The activity types used on a page, with their cell colours. Nothing when there is only one. */
function drawToneKey(ctx: CanvasRenderingContext2D, used: string[], y: number, size: number, c: Colours) {
  const ids = [...new Set(used)];
  if (ids.length < 2) return;
  const labels = ids.map((id) => SPORT_BUCKETS.find((b) => b.id === id)?.label ?? 'Other');
  ctx.font = `700 ${size}px ${FONT}`;
  const widths = labels.map((l) => size * 1.4 + ctx.measureText(l).width + size * 1.3);
  let x = MEDIA_POSTER.w / 2 - (widths.reduce((a, b) => a + b, 0) - size * 1.3) / 2;
  ids.forEach((id, i) => {
    roundRect(ctx, x, y - size * 0.82, size, size, size * 0.28);
    ctx.fillStyle = toneOf(id);
    ctx.fill();
    text(ctx, labels[i], x + size * 1.4, y, size, c.muted, 'left', 700);
    x += widths[i];
  });
}

/** A photo cropped to a rounded box, or a solid card with the day's route (else a flag) when it has no usable photo. */
function drawPhoto(ctx: CanvasRenderingContext2D, img: HTMLImageElement | undefined, b: Box, r: number, c: Colours, zoom = 1, cell?: DayCell) {
  ctx.save();
  roundRect(ctx, b.x, b.y, b.w, b.h, Math.min(r, b.w / 2, b.h / 2));
  ctx.clip();
  if (img) {
    drawCover(ctx, img, b.x - (b.w * (zoom - 1)) / 2, b.y - (b.h * (zoom - 1)) / 2, b.w * zoom, b.h * zoom, FOCUS_Y);
  } else {
    ctx.fillStyle = c.accent;
    ctx.fillRect(b.x, b.y, b.w, b.h);
    const f = Math.min(b.w, b.h) * 0.42;
    const pad = Math.min(b.w, b.h) * 0.2;
    if (cell?.pts) drawCellRoute(ctx, cell.pts, inset(b, pad));
    else drawFlag(ctx, b.x + b.w / 2 - f * 0.4, b.y + b.h / 2 - f / 2, f, c.cardInk);
  }
  ctx.restore();
}

function ring(ctx: CanvasRenderingContext2D, b: Box, r: number, width: number, colour: string) {
  roundRect(ctx, b.x - width / 2, b.y - width / 2, b.w + width, b.h + width, r + width / 2);
  ctx.lineWidth = width;
  ctx.strokeStyle = colour;
  ctx.stroke();
}

function background(ctx: CanvasRenderingContext2D, w: number, h: number, c: Colours) {
  ctx.fillStyle = c.bg;
  ctx.fillRect(0, 0, w, h);
}

/** The square for a day on a month page with columns of `cell` px. */
function cellBox(year: number, month: number, day: number, x: number, y: number, cell: number, rowH = cell): Box {
  const { offset } = monthGrid(year, month);
  const i = offset + day - 1;
  return { x: x + (i % 7) * cell, y: y + Math.floor(i / 7) * rowH, w: cell, h: rowH };
}

const inset = (b: Box, by: number): Box => ({ x: b.x + by, y: b.y + by, w: b.w - 2 * by, h: b.h - 2 * by });

/** A big month page: photos in their cells, a tint on every active day, faint numbers elsewhere. `upto` hides later days. */
function drawMonthPage(ctx: CanvasRenderingContext2D, scene: MediaScene, month: number, x: number, y: number, cell: number, rowH: number, upto = 99, skip?: number) {
  const c = PALETTES[scene.palette];
  const { days } = monthGrid(scene.year, month);
  ['M', 'T', 'W', 'T', 'F', 'S', 'S'].forEach((d, i) => text(ctx, d, x + (i + 0.5) * cell, y - 20, 30, c.muted, 'center', 800));
  for (let d = 1; d <= days; d++) {
    const b = inset(cellBox(scene.year, month, d, x, y, cell, rowH), 5);
    const age = clamp01(upto - d + 1);
    const media = scene.days.find((m) => m.month === month && m.day === d);
    const act = age > 0 ? scene.cells.get(iso(scene.year, month, d)) : undefined;
    if (media && age >= 1 && d !== skip) {
      drawPhoto(ctx, imageOf(scene, media), b, 16, c, 1, scene.cells.get(media.date));
      if (media.isEvent) ring(ctx, inset(b, 3), 13, 6, c.accent);
      const s = 38;
      ctx.fillStyle = media.isEvent ? c.accent : 'rgba(0,0,0,0.6)';
      roundRect(ctx, b.x + 6, b.y + 6, s + 6, s, 10);
      ctx.fill();
      text(ctx, String(d), b.x + 6 + (s + 6) / 2, b.y + 6 + 28, 26, '#ffffff', 'center', 800);
      continue;
    }
    roundRect(ctx, b.x, b.y, b.w, b.h, 16);
    ctx.fillStyle = withAlpha(c.ink, 0.045);
    ctx.fill();
    if (!act) {
      text(ctx, String(d), b.x + b.w / 2, b.y + b.h / 2 + 13, 38, withAlpha(c.ink, 0.35), 'center', 600);
      continue;
    }
    ctx.save();
    ctx.globalAlpha *= age;
    ctx.fillStyle = toneOf(act.bucketId);
    ctx.fill();
    text(ctx, String(d), b.x + 13, b.y + 31, 25, '#ffffff', 'left', 900);
    if (act.more) text(ctx, `+${act.more}`, b.x + b.w - 11, b.y + 30, 20, 'rgba(255,255,255,0.85)', 'right', 800);
    const foot = act.km ? `${act.km.toFixed(1)} km` : '';
    if (foot) text(ctx, foot, b.x + b.w / 2, b.y + b.h - 11, 21, 'rgba(255,255,255,0.92)', 'center', 800);
    if (act.pts) {
      // The route draws itself over the next few days of the sweep.
      drawCellRoute(ctx, act.pts, { x: b.x + 14, y: b.y + 38, w: b.w - 28, h: b.h - 38 - 36 }, (upto - d + 1) / 4);
    } else {
      const lines = wrapText(ctx, act.name, 20, b.w - 16, 3);
      const top = b.y + (b.h + (foot ? 8 : 24)) / 2 - (lines.length - 1) * 11 + 6;
      lines.forEach((l, i) => text(ctx, l, b.x + b.w / 2, top + i * 22, 20, '#ffffff', 'center', 800));
    }
    ctx.restore();
  }
}

function posterFrame(ctx: CanvasRenderingContext2D, scene: MediaScene, title: string, right: string) {
  const c = PALETTES[scene.palette];
  const { w, h } = MEDIA_POSTER;
  background(ctx, w, h, c);
  text(ctx, right, w - 60, 82, 28, c.accent, 'right', 800, 5);
  // Long headings shrink so they never reach the label on the right.
  const room = w - 120 - (ctx.measureText(right).width + right.length * 5) - 36;
  ctx.font = `900 104px ${FONT}`;
  text(ctx, title, 60, 132, Math.floor(104 * Math.min(1, room / ctx.measureText(title).width)), c.ink, 'left', 900);
  return c;
}

/** The whole year on one page. Photo days are enlarged pins, so the pictures can be read at this size. */
export function drawYearPoster(ctx: CanvasRenderingContext2D, scene: MediaScene, totals: MediaTotals, reveal = 1) {
  const c = posterFrame(ctx, scene, String(scene.year), scene.label);
  text(ctx, 'IN PHOTOS', MEDIA_POSTER.w - 60, 130, 44, c.ink, 'right', 900, 3);
  const cell = 40;
  const colW = 7 * cell;
  const gapX = (MEDIA_POSTER.w - 120 - 3 * colW) / 2;
  const rowH = 270;
  const at = (m: number) => ({ x: 60 + (m % 3) * (colW + gapX), y: 225 + Math.floor(m / 3) * rowH });
  for (let m = 0; m < 12; m++) {
    const { x, y } = at(m);
    text(ctx, MONTH_CAPS[m], x + 4, y - 14, 25, c.ink, 'left', 900, 2);
    const { days } = monthGrid(scene.year, m);
    for (let d = 1; d <= days; d++) {
      const b = inset(cellBox(scene.year, m, d, x, y, cell, 37), 2.5);
      const day = scene.cells.get(iso(scene.year, m, d));
      roundRect(ctx, b.x, b.y, b.w, b.h, 8);
      ctx.fillStyle = day ? toneOf(day.bucketId) : withAlpha(c.ink, 0.06);
      ctx.fill();
      if (day?.pts) drawCellRoute(ctx, day.pts, inset(b, 5));
    }
  }
  // Pins on top, ordinary photo days first so big events are never covered.
  const pins = [...scene.days].sort((a, b) => Number(a.isEvent) - Number(b.isEvent));
  pins.forEach((day, i) => {
    const pop = out(clamp01(reveal * (pins.length + 4) - i) );
    if (pop <= 0) return;
    const { x, y } = at(day.month);
    const b = cellBox(scene.year, day.month, day.day, x, y, cell, 37);
    const size = (day.isEvent ? 92 : 56) * pop;
    const half = size / 2;
    const cx = Math.min(Math.max(b.x + b.w / 2, 34 + half), MEDIA_POSTER.w - 34 - half);
    const box = { x: cx - half, y: b.y + b.h / 2 - half, w: size, h: size };
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.35)';
    ctx.shadowBlur = 12;
    ring(ctx, box, 14 * pop, day.isEvent ? 6 : 4, day.isEvent ? c.accent : '#ffffff');
    ctx.restore();
    drawPhoto(ctx, imageOf(scene, day), box, 14 * pop, c, 1, scene.cells.get(day.date));
  });
  drawToneKey(ctx, [...scene.cells.values()].map((d) => d.bucketId), 1280, 20, c);
  const parts = [`${Math.round(totals.km).toLocaleString('en-GB')} KM`, `${totals.activities} ACTIVITIES`, `${formatHm(totals.sec).toUpperCase()}`, `${totals.photos} PHOTOS`];
  text(ctx, parts.join('   ·   '), MEDIA_POSTER.w / 2, 1316, 28, c.ink, 'center', 800, 2);
}

/** One month, with the photo of each day in its cell and the big events named underneath. */
export function drawMonthPoster(ctx: CanvasRenderingContext2D, scene: MediaScene, month: number) {
  const c = posterFrame(ctx, scene, MONTH_CAPS[month], `${scene.year}  ·  ${scene.label}`);
  const { rows } = monthGrid(scene.year, month);
  const named = scene.days.filter((d) => d.month === month).sort((a, b) => Number(b.isEvent) - Number(a.isEvent)).slice(0, 3);
  const cell = 960 / 7;
  const used = [...scene.cells].filter(([date]) => Number(date.slice(5, 7)) - 1 === month).map(([, d]) => d.bucketId);
  const bottom = 1290 - named.length * 58 - (new Set(used).size > 1 ? 40 : 0);
  const rowH = Math.min(cell * 1.25, (bottom - 235) / rows);
  drawMonthPage(ctx, scene, month, 60, 225, cell, rowH);
  drawToneKey(ctx, used, 225 + rows * rowH + 42, 24, c);
  named.sort((a, b) => a.day - b.day).forEach((d, i) => {
    const y = 1310 - (named.length - 1 - i) * 58;
    text(ctx, String(d.day), 60, y, 40, d.isEvent ? c.accent : c.muted, 'left', 900);
    fitText(ctx, d.title, 132, y, 36, 600, c.ink);
    text(ctx, d.detail, 1020, y, 32, c.muted, 'right', 700);
  });
}

/** Column spans per row for a wall of `n` tiles (rows fill the width). */
export function wallRows(n: number): number[] {
  if (n <= 0) return [];
  if (n <= 3) return Array.from({ length: n }, () => 1);
  if (n <= 8) return [...(n % 2 ? [1] : []), ...Array.from({ length: Math.floor(n / 2) }, () => 2)];
  const rows: number[] = [];
  let left = n;
  while (left > 0) {
    const take = left === 4 || left === 2 ? 2 : Math.min(3, left);
    rows.push(take);
    left -= take;
  }
  return rows.sort((a, b) => a - b);
}

/** Every big event as a photo tile with its name, date and time. */
export function drawEventWall(ctx: CanvasRenderingContext2D, scene: MediaScene) {
  const c = posterFrame(ctx, scene, 'BIG EVENTS', `${scene.span ?? scene.year}  ·  ${scene.label}`);
  const events = scene.days.filter((d) => d.isEvent).slice(-12);
  const rows = wallRows(events.length);
  const top = 180;
  const gap = 16;
  const rowH = (MEDIA_POSTER.h - 50 - top - gap * (rows.length - 1)) / Math.max(rows.length, 1);
  // Wide rows go to the events that have photos.
  const queue = [...events].sort((a, b) => Number(b.photos.length > 0) - Number(a.photos.length > 0) || a.date.localeCompare(b.date));
  let i = 0;
  rows.forEach((n, r) => {
    const w = (960 - gap * (n - 1)) / n;
    for (let k = 0; k < n; k++) {
      const d = queue[i++];
      const b = { x: 60 + k * (w + gap), y: top + r * (rowH + gap), w, h: rowH };
      drawPhoto(ctx, imageOf(scene, d), b, 24, c, 1, scene.cells.get(d.date));
      drawCaption(ctx, d, b, 24, Math.min(44, w / 13), 1, Boolean(scene.span));
    }
  });
}

/** Title, date and time over a dark fade at the bottom of a photo. */
function drawCaption(ctx: CanvasRenderingContext2D, d: MediaDay, b: Box, r: number, size: number, alpha: number, withYear = false) {
  const h = Math.min(b.h, size * 4.6);
  ctx.save();
  ctx.globalAlpha *= alpha;
  roundRect(ctx, b.x, b.y, b.w, b.h, r);
  ctx.clip();
  const g = ctx.createLinearGradient(0, b.y + b.h - h, 0, b.y + b.h);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(0.6, 'rgba(0,0,0,0.62)');
  g.addColorStop(1, 'rgba(0,0,0,0.82)');
  ctx.fillStyle = g;
  ctx.fillRect(b.x, b.y + b.h - h, b.w, h);
  const pad = size * 0.7;
  fitText(ctx, d.title, b.x + pad, b.y + b.h - pad - size * 1.05, size, b.w - 2 * pad, '#ffffff', 'left', 900);
  const when = `${d.day} ${MONTH_ABBR[d.month]}${withYear ? ` ${d.date.slice(0, 4)}` : ''}`;
  fitText(ctx, [when, d.detail].filter(Boolean).join('  ·  '), b.x + pad, b.y + b.h - pad, size * 0.72, b.w - 2 * pad, 'rgba(255,255,255,0.88)', 'left', 700);
  ctx.restore();
}

const GRID = { x: 60, y: 470, cell: 960 / 7 };
const STAGE: Box = { x: 60, y: 400, w: 960, h: 1080 };

export interface MediaVideo extends MediaScene {
  timeline: MediaTimeline;
  /** Totals up to the end of a date. */
  totals: (date: string) => MediaTotals;
  /** The year cut out of photos, for the opening; null when there are none. */
  title: HTMLCanvasElement | null;
}

function footer(ctx: CanvasRenderingContext2D, c: Colours, t: MediaTotals) {
  const km = Math.round(t.km).toLocaleString('en-GB');
  ctx.font = `900 180px ${FONT}`;
  const kmW = ctx.measureText(km).width;
  ctx.font = `900 60px ${FONT}`;
  const start = MEDIA_VIDEO.w / 2 - (kmW + ctx.measureText(' km').width) / 2;
  text(ctx, km, start, 1690, 180, c.ink, 'left', 900);
  text(ctx, ' km', start + kmW, 1690, 60, c.accent, 'left', 900);
  (
    [
      [String(t.activities), 'ACTIVITIES'],
      [formatHm(t.sec), 'MOVING TIME'],
      [String(t.photos), 'PHOTOS'],
    ] as const
  ).forEach(([v, l], i) => {
    text(ctx, v, 180 + i * 360, 1800, 66, c.ink, 'center', 900);
    text(ctx, l, 180 + i * 360, 1850, 28, c.muted, 'center', 700, 5);
  });
}

/** The day a sweep has reached. On the last one of a month it runs on past the end, so the last routes finish drawing. */
function sweepDay(b: { from: number; to: number; dur: number }, elapsed: number, last: number): number {
  const moving = b.to === last ? b.dur - MONTH_TAIL : b.dur;
  if (elapsed < moving) return lerp(b.from, b.to, elapsed / moving);
  return b.to + ((elapsed - moving) / MONTH_TAIL) * 8;
}

/** One frame of the photo calendar video at `t` seconds, in a 1080 x 1920 space. */
export function drawMediaFrame(ctx: CanvasRenderingContext2D, v: MediaVideo, t: number) {
  const c = PALETTES[v.palette];
  const { w, h } = MEDIA_VIDEO;
  const { beat, p, elapsed } = beatAt(v.timeline, t);
  ctx.save();
  background(ctx, w, h, c);

  if (beat.kind === 'intro') {
    const k = out(p * 1.8);
    text(ctx, v.label, w / 2, 560, 48, c.accent, 'center', 800, 12);
    if (v.title) {
      const tw = 940 * (0.92 + 0.08 * ease(p));
      const th = (v.title.height / v.title.width) * tw;
      ctx.globalAlpha = k;
      ctx.drawImage(v.title, w / 2 - tw / 2, 960 - th / 2, tw, th);
    } else text(ctx, String(v.year), w / 2, 1060, 400, c.ink, 'center', 900);
    ctx.globalAlpha = out((p - 0.25) * 2);
    text(ctx, 'MY YEAR IN PHOTOS', w / 2, 1330, 72, c.ink, 'center', 900, 6);
    ctx.restore();
    return;
  }

  if (beat.kind === 'outro') {
    const all = v.totals(`${v.year}-12-31`);
    ctx.save();
    ctx.translate(0, 140);
    drawYearPoster(ctx, v, all, clamp01(p * 2.2));
    ctx.restore();
    ctx.fillStyle = c.bg;
    ctx.fillRect(0, 1435, w, 200);
    footer(ctx, c, all);
    ctx.restore();
    return;
  }

  const month = beat.month;
  const dayNow = beat.kind === 'photo' ? beat.day.day : sweepDay(beat, elapsed, monthGrid(v.year, month).days);
  const enter = beat.kind === 'sweep' && beat.from === 0 ? out(elapsed / 0.3) : 1;
  ctx.save();
  ctx.globalAlpha = enter;
  ctx.translate(0, (1 - enter) * 60);
  text(ctx, `${v.year}  ·  ${v.label}`, w / 2, 215, 40, c.accent, 'center', 800, 9);
  text(ctx, MONTH_CAPS[month], w / 2, 345, 128, c.ink, 'center', 900);
  drawMonthPage(ctx, v, month, GRID.x, GRID.y, GRID.cell, GRID.cell, dayNow, beat.kind === 'photo' ? beat.day.day : undefined);
  ctx.restore();

  if (beat.kind === 'photo') {
    const cellNow = v.cells.get(beat.day.date);
    const hold = beat.dur - ZOOM_IN - ZOOM_OUT;
    const grow = elapsed < ZOOM_IN ? ease(elapsed / ZOOM_IN) : elapsed > ZOOM_IN + hold ? 1 - ease((elapsed - ZOOM_IN - hold) / ZOOM_OUT) : 1;
    const cell = inset(cellBox(v.year, month, beat.day.day, GRID.x, GRID.y, GRID.cell), 5);
    const b = mix(cell, STAGE, grow);
    const r = lerp(16, 36, grow);
    ctx.fillStyle = withAlpha(c.bg, 0.75 * grow);
    ctx.fillRect(0, 380, w, 1140);
    const each = hold / beat.shots;
    const q = clamp01((elapsed - ZOOM_IN) / hold) * beat.shots;
    const n = Math.min(Math.floor(q), beat.shots - 1);
    // On the way back the cell shows the highlight again.
    const leaving = elapsed > ZOOM_IN + hold;
    const zoom = (i: number) => 1 + 0.05 * clamp01((elapsed - ZOOM_IN - i * each) / Math.max(each, 0.01));
    ctx.save();
    ctx.shadowColor = `rgba(0,0,0,${0.35 * grow})`;
    ctx.shadowBlur = 40;
    ctx.fillStyle = c.bg;
    roundRect(ctx, b.x, b.y, b.w, b.h, r);
    ctx.fill();
    ctx.restore();
    if (leaving) {
      drawPhoto(ctx, imageOf(v, beat.day, beat.shots - 1), b, r, c, 1, cellNow);
      ctx.globalAlpha = 1 - grow;
      drawPhoto(ctx, imageOf(v, beat.day), b, r, c, 1, cellNow);
      ctx.globalAlpha = 1;
    } else {
      if (n > 0) drawPhoto(ctx, imageOf(v, beat.day, n - 1), b, r, c, zoom(n - 1), cellNow);
      ctx.globalAlpha = n > 0 ? clamp01(((q - n) * each) / 0.25) : 1;
      drawPhoto(ctx, imageOf(v, beat.day, n), b, r, c, zoom(n), cellNow);
      ctx.globalAlpha = 1;
    }
    drawCaption(ctx, beat.day, b, r, 60, clamp01(grow * 3 - 2));
    if (beat.day.isEvent && grow > 0.9) {
      const a = (grow - 0.9) * 10;
      ctx.globalAlpha = a;
      ctx.fillStyle = c.card;
      roundRect(ctx, STAGE.x + 28, STAGE.y + 28, 250, 68, 18);
      ctx.fill();
      drawFlag(ctx, STAGE.x + 50, STAGE.y + 42, 40, c.cardInk);
      text(ctx, 'EVENT', STAGE.x + 104, STAGE.y + 77, 40, c.cardInk, 'left', 900, 4);
      ctx.globalAlpha = 1;
    }
    if (beat.shots > 1 && grow > 0.95 && !leaving) {
      for (let i = 0; i < beat.shots; i++) {
        ctx.fillStyle = i === n ? '#ffffff' : 'rgba(255,255,255,0.4)';
        roundRect(ctx, STAGE.x + STAGE.w - 34 - (beat.shots - i) * 44, STAGE.y + 40, 36, 8, 4);
        ctx.fill();
      }
    }
  }
  footer(ctx, c, v.totals(iso(v.year, month, Math.min(Math.max(1, Math.floor(dayNow)), monthGrid(v.year, month).days))));
  ctx.restore();
}
