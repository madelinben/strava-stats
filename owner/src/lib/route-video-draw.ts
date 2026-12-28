import { VIDEO_H, VIDEO_W, stateAt, type Highlight, type PlayerRun, type Timeline } from './route-video';

export type Palette = 'cream' | 'night';

interface Colours {
  bg: string;
  ink: string;
  muted: string;
  accent: string;
  /** Route colour; null = use each sport's own colour. */
  route: string | null;
  card: string;
  cardInk: string;
}
const PALETTES: Record<Palette, Colours> = {
  cream: { bg: '#f6f0e4', ink: '#17120f', muted: 'rgba(23,18,15,0.55)', accent: '#d7263d', route: '#d7263d', card: '#d7263d', cardInk: '#ffffff' },
  night: { bg: '#090d12', ink: '#f4f6f8', muted: 'rgba(244,246,248,0.6)', accent: '#fc5200', route: null, card: '#fc5200', cardInk: '#ffffff' },
};

const FONT = '"Arial Narrow", "Roboto Condensed", "Helvetica Neue", system-ui, sans-serif';
const CX = VIDEO_W / 2;
const CY = 905;
const HALF = 395;
/** Each layer of the tunnel is this much smaller than the one in front of it. */
const DEPTH = 0.6;
const GHOST = [0.3, 0.2, 0.12, 0.07];

const ease = (x: number) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);
const out = (x: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const MONTH = ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'];
const SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatHm(sec: number): string {
  const m = Math.floor(sec / 60);
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`;
}

function withAlpha(hex: string, a: number): string {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.replace(/./g, (c) => c + c) : h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

interface RouteStyle {
  scale: number;
  alpha: number;
  width: number;
  colour: string;
  /** How much of the route is drawn, 0 to 1. */
  frac: number;
  /** Faint full route drawn underneath. */
  ghost?: number;
}

/** Draw a route at the map centre; returns where its head is. */
function drawRoute(ctx: CanvasRenderingContext2D, run: PlayerRun, st: RouteStyle): [number, number] | null {
  const n = run.pts.length;
  const at = (i: number): [number, number] => [CX + run.pts[i][0] * HALF * st.scale, CY + run.pts[i][1] * HALF * st.scale];
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (st.ghost) {
    ctx.beginPath();
    run.pts.forEach((_, i) => (i ? ctx.lineTo(...at(i)) : ctx.moveTo(...at(i))));
    ctx.strokeStyle = withAlpha(st.colour, st.ghost * st.alpha);
    ctx.lineWidth = Math.max(2, st.width * 0.5);
    ctx.stroke();
  }
  if (st.frac <= 0) return null;
  const upto = clamp01(st.frac) * (n - 1);
  const whole = Math.floor(upto);
  ctx.beginPath();
  ctx.moveTo(...at(0));
  for (let i = 1; i <= whole; i++) ctx.lineTo(...at(i));
  let head = at(Math.min(whole, n - 1));
  if (whole < n - 1) {
    const a = at(whole);
    const b = at(whole + 1);
    const f = upto - whole;
    head = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
    ctx.lineTo(...head);
  }
  ctx.strokeStyle = withAlpha(st.colour, st.alpha);
  ctx.lineWidth = st.width;
  ctx.stroke();
  return head;
}

function text(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, colour: string, align: CanvasTextAlign = 'center', weight = 800, spacing = 0) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = colour;
  (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${spacing}px`;
  ctx.fillText(s, x, y);
  (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = '0px';
}

function drawFlag(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, colour: string) {
  ctx.fillStyle = colour;
  ctx.fillRect(x, y, size * 0.1, size);
  ctx.beginPath();
  ctx.moveTo(x + size * 0.1, y);
  ctx.lineTo(x + size * 0.85, y + size * 0.25);
  ctx.lineTo(x + size * 0.1, y + size * 0.5);
  ctx.closePath();
  ctx.fill();
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawHighlight(ctx: CanvasRenderingContext2D, h: Highlight, elapsed: number, hold: number, c: Colours, id: number) {
  const inT = out(elapsed / 0.4);
  const outT = clamp01((hold - elapsed) / 0.35);
  const a = Math.min(inT, outT);
  if (a <= 0) return;
  const w = 900;
  const rowH = 78;
  const hgt = 74 + h.lines.length * rowH;
  const x = (VIDEO_W - w) / 2;
  const y = 1325;
  const s = 0.82 + 0.18 * inT;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.translate(CX, y + hgt / 2);
  ctx.scale(s, s);
  ctx.translate(-CX, -(y + hgt / 2));
  ctx.shadowColor = 'rgba(0,0,0,0.25)';
  ctx.shadowBlur = 30;
  ctx.fillStyle = c.card;
  roundRect(ctx, x, y, w, hgt, 28);
  ctx.fill();
  ctx.shadowBlur = 0;
  drawFlag(ctx, x + 36, y + 22, 44, c.cardInk);
  text(ctx, h.tags.join('  +  '), x + 100, y + 56, 40, c.cardInk, 'left', 900, 4);
  h.lines.forEach((l, i) => {
    const ly = y + 74 + i * rowH;
    text(ctx, l.big, x + 36, ly + 40, 46, c.cardInk, 'left', 800);
    text(ctx, l.small, x + w - 36, ly + 38, 30, withAlpha(c.cardInk, 0.85), 'right', 700);
  });
  ctx.restore();
  // a short burst of confetti from the card
  const t = elapsed;
  for (let i = 0; i < 26; i++) {
    const r1 = Math.sin((id + i) * 12.9898) * 43758.5453;
    const r2 = Math.sin((id + i) * 78.233) * 12345.6789;
    const fx = r1 - Math.floor(r1);
    const fy = r2 - Math.floor(r2);
    const px = x + fx * w + (fx - 0.5) * 260 * t;
    const py = y + 10 - (240 + fy * 260) * t + 520 * t * t;
    ctx.globalAlpha = clamp01(1 - t / 1.4) * a;
    ctx.fillStyle = i % 3 === 0 ? c.card : i % 3 === 1 ? c.ink : c.accent;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(t * (2 + fy * 6));
    ctx.fillRect(-7, -4, 14, 8);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

export interface DrawOptions {
  year: number;
  /** e.g. "RUNNING" */
  label: string;
  palette: Palette;
}

/** Draw one frame of the route video at time `t` (seconds), in a 1080 x 1920 space. */
export function drawFrame(ctx: CanvasRenderingContext2D, tl: Timeline, t: number, o: DrawOptions): void {
  const c = PALETTES[o.palette];
  const st = stateAt(tl, t);
  const segs = tl.segments;
  const colourOf = (r: PlayerRun) => c.route ?? r.colour;

  ctx.save();
  ctx.fillStyle = c.bg;
  ctx.fillRect(0, 0, VIDEO_W, VIDEO_H);
  // soft vignette to pull the eye into the tunnel
  const vg = ctx.createRadialGradient(CX, CY, 200, CX, CY, 1100);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, o.palette === 'cream' ? 'rgba(120,90,50,0.10)' : 'rgba(0,0,0,0.45)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, VIDEO_W, VIDEO_H);

  const seg = segs[Math.min(st.index, Math.max(segs.length - 1, 0))];
  const baseWidth = 16;

  // --- header
  const monthIdx = seg ? Number(seg.run.date.slice(5, 7)) - 1 : 0;
  const showYearOnly = st.phase === 'outro';
  text(ctx, `${o.year}  ·  ${o.label}`, CX, 330, 44, c.accent, 'center', 800, 10);
  text(ctx, showYearOnly || st.phase === 'intro' ? 'YEAR IN SPORT' : MONTH[monthIdx] ?? '', CX, 455, 132, c.ink, 'center', 900);

  // --- routes
  if (st.phase === 'intro') {
    const k = out(st.p);
    for (let d = 3; d >= 0; d--) {
      const r = segs[d]?.run;
      if (!r) continue;
      drawRoute(ctx, r, { scale: Math.pow(DEPTH, d) * (0.8 + 0.2 * k), alpha: 1, width: baseWidth * Math.pow(DEPTH, d * 0.5), colour: colourOf(r), frac: 0, ghost: GHOST[d] * k * 2 });
    }
  } else if (st.phase === 'outro') {
    const k = out(st.p * 3);
    ctx.globalCompositeOperation = o.palette === 'night' ? 'lighter' : 'source-over';
    segs.forEach((s) => drawRoute(ctx, s.run, { scale: 1, alpha: 0.2 * k, width: 7, colour: colourOf(s.run), frac: 1 }));
    ctx.globalCompositeOperation = 'source-over';
  } else if (seg) {
    const i = st.index;
    const u = st.phase === 'tunnel' ? ease(st.p) : 0;
    // upcoming runs fade in as rings further down the tunnel
    for (let d = 3; d >= 1; d--) {
      const r = segs[i + d]?.run;
      if (!r) continue;
      const depth = d - u;
      const ga = GHOST[d] + (GHOST[d - 1] - GHOST[d]) * u;
      drawRoute(ctx, r, { scale: Math.pow(DEPTH, depth), alpha: 1, width: baseWidth * Math.pow(DEPTH, depth * 0.5), colour: colourOf(r), frac: 0, ghost: ga * 2 });
    }
    // the current run, flown through when the tunnel starts
    const cur = seg.run;
    const scale = Math.pow(DEPTH, -u * 1.4);
    const alpha = st.phase === 'tunnel' ? 1 - ease(clamp01(st.p * 1.3)) : 1;
    const frac = st.phase === 'draw' ? ease(st.p) * 0.6 + st.p * 0.4 : 1;
    const dim = st.phase === 'hold' && seg.highlight ? 0.9 : 1;
    if (alpha > 0) {
      if (o.palette === 'night') {
        ctx.shadowColor = colourOf(cur);
        ctx.shadowBlur = 24;
      }
      const head = drawRoute(ctx, cur, { scale, alpha: alpha * dim, width: baseWidth * scale, colour: colourOf(cur), frac, ghost: st.phase === 'draw' ? GHOST[0] * 2 : 0 });
      ctx.shadowBlur = 0;
      if (head && st.phase === 'draw') {
        ctx.beginPath();
        ctx.arc(head[0], head[1], 26, 0, Math.PI * 2);
        ctx.fillStyle = withAlpha(colourOf(cur), 0.25);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(head[0], head[1], 13, 0, Math.PI * 2);
        ctx.fillStyle = colourOf(cur);
        ctx.fill();
      }
      if (st.phase !== 'draw' || st.p > 0.98) {
        // finish marker
        const e = cur.pts[cur.pts.length - 1];
        const ex = CX + e[0] * HALF * scale;
        const ey = CY + e[1] * HALF * scale;
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.arc(ex, ey, 15 * scale, 0, Math.PI * 2);
        ctx.fillStyle = c.ink;
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
  }

  // --- run caption
  if (seg && (st.phase === 'draw' || st.phase === 'tunnel' || (st.phase === 'hold' && !seg.highlight))) {
    const d = seg.run.date;
    text(ctx, `${Number(d.slice(8, 10))} ${SHORT[Number(d.slice(5, 7)) - 1]}  ·  ${seg.run.km.toFixed(1)} km`, CX, 1372, 46, c.muted, 'center', 700, 2);
  }
  if (seg?.highlight && st.phase === 'hold') drawHighlight(ctx, seg.highlight, st.elapsed, seg.hold, c, seg.run.id);

  // --- totals
  const T = st.totals;
  const kmText = T.km.toLocaleString('en-GB', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  ctx.font = `900 200px ${FONT}`;
  const kmW = ctx.measureText(kmText).width;
  ctx.font = `900 64px ${FONT}`;
  const unitW = ctx.measureText(' km').width;
  const startX = CX - (kmW + unitW) / 2;
  text(ctx, kmText, startX, 1700, 200, c.ink, 'left', 900);
  text(ctx, ' km', startX + kmW, 1700, 64, c.accent, 'left', 900);
  const cols: Array<[string, string]> = [
    [String(T.runs), 'ROUTES'],
    [formatHm(T.sec), 'MOVING TIME'],
    [`${Math.round(T.elev).toLocaleString('en-GB')} m`, 'ELEVATION'],
  ];
  cols.forEach(([v, l], i) => {
    const x = 180 + i * 360;
    text(ctx, v, x, 1810, 70, c.ink, 'center', 900);
    text(ctx, l, x, 1862, 30, c.muted, 'center', 700, 6);
  });

  // --- intro / outro captions
  if (st.phase === 'intro') {
    ctx.globalAlpha = out(st.p * 1.4);
    text(ctx, `${segs.length} ROUTES`, CX, 1290, 70, c.ink, 'center', 900, 8);
    ctx.globalAlpha = 1;
  }
  if (st.phase === 'outro') {
    ctx.globalAlpha = out(st.p * 2);
    text(ctx, 'THE SHAPE OF MY YEAR', CX, 1380, 60, c.ink, 'center', 900, 6);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}
