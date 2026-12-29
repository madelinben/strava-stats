/** Colours, type and small shapes shared by the posters and videos. */
export type Palette = 'cream' | 'night';

export interface Colours {
  bg: string;
  ink: string;
  muted: string;
  accent: string;
  /** Route colour; null = use each sport's own colour. */
  route: string | null;
  card: string;
  cardInk: string;
}
export const PALETTES: Record<Palette, Colours> = {
  cream: { bg: '#f6f0e4', ink: '#17120f', muted: 'rgba(23,18,15,0.55)', accent: '#d7263d', route: '#d7263d', card: '#d7263d', cardInk: '#ffffff' },
  night: { bg: '#090d12', ink: '#f4f6f8', muted: 'rgba(244,246,248,0.6)', accent: '#fc5200', route: null, card: '#fc5200', cardInk: '#ffffff' },
};

export const FONT = '"Arial Narrow", "Roboto Condensed", "Helvetica Neue", system-ui, sans-serif';
export const ease = (x: number) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);
export const out = (x: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
export const MONTH_CAPS = ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'];
export const MONTH_ABBR = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatHm(sec: number): string {
  const m = Math.floor(sec / 60);
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`;
}

export function withAlpha(hex: string, a: number): string {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.replace(/./g, (c) => c + c) : h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

export function text(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, colour: string, align: CanvasTextAlign = 'center', weight = 800, spacing = 0) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = colour;
  (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${spacing}px`;
  ctx.fillText(s, x, y);
  (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = '0px';
}

export function drawFlag(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, colour: string) {
  ctx.fillStyle = colour;
  ctx.fillRect(x, y, size * 0.1, size);
  ctx.beginPath();
  ctx.moveTo(x + size * 0.1, y);
  ctx.lineTo(x + size * 0.85, y + size * 0.25);
  ctx.lineTo(x + size * 0.1, y + size * 0.5);
  ctx.closePath();
  ctx.fill();
}

export function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
