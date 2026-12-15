/** Shared output framing: size presets, background fill, and fitting a
 * rendered graphic into a preset frame. Kinds render natural-size content on a
 * transparent canvas; `composeOnFrame` handles preset + background. */

export type Preset = 'fit' | 'square' | 'portrait' | 'story';
export type Background = 'transparent' | 'light' | 'dark' | 'gradient' | 'photo';

/** Backgrounds that are dark enough for white text by default (gradient/photo get a scrim). */
export const isDarkBackground = (bg: Background): boolean => bg === 'dark' || bg === 'gradient' || bg === 'photo';

export const PRESETS: Record<Preset, { label: string; size: [number, number] | null }> = {
  fit: { label: 'Fit to content', size: null },
  square: { label: 'Square 1080×1080', size: [1080, 1080] },
  portrait: { label: 'Post 4:5 1080×1350', size: [1080, 1350] },
  story: { label: 'Story 1080×1920', size: [1080, 1920] },
};

export const BG_COLORS: Record<'light' | 'dark', string> = {
  light: '#ffffff',
  dark: '#14140f',
};

/** Mobile Safari fails canvases beyond ~16M px; stay well under it. */
const MAX_PIXELS = 16_000_000;

export function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}

/** Source rectangle that makes an image of `sw`x`sh` fill a `dw`x`dh` frame like CSS object-fit: cover. */
export function coverRect(sw: number, sh: number, dw: number, dh: number): { sx: number; sy: number; sw: number; sh: number } {
  const k = Math.max(dw / sw, dh / sh);
  const w = dw / k;
  const h = dh / k;
  return { sx: (sw - w) / 2, sy: (sh - h) / 2, sw: w, sh: h };
}

export const DEFAULT_ACCENT: [string, string] = ['#c2410c', '#fc5200'];

export function clampScale(w: number, h: number, scale: number): number {
  const max = Math.sqrt(MAX_PIXELS / (w * h));
  return Math.min(scale, max);
}

/** Fills a canvas with the chosen background (nothing for transparent). */
export function paintBackground(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  opts: { bg: Background; photo?: HTMLImageElement | null; accent?: [string, string] },
): void {
  if (opts.bg === 'light' || opts.bg === 'dark') {
    ctx.fillStyle = BG_COLORS[opts.bg];
    ctx.fillRect(0, 0, w, h);
  } else if (opts.bg === 'gradient') {
    const [a, b] = opts.accent ?? DEFAULT_ACCENT;
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, a);
    g.addColorStop(1, b);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  } else if (opts.bg === 'photo') {
    ctx.fillStyle = BG_COLORS.dark;
    ctx.fillRect(0, 0, w, h);
    const img = opts.photo;
    if (img && img.naturalWidth > 0) {
      const r = coverRect(img.naturalWidth, img.naturalHeight, w, h);
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, r.sx, r.sy, r.sw, r.sh, 0, 0, w, h);
    }
    // Scrim: darker towards the bottom so white stats stay readable on any photo.
    const scrim = ctx.createLinearGradient(0, 0, 0, h);
    scrim.addColorStop(0, 'rgba(0,0,0,0.35)');
    scrim.addColorStop(1, 'rgba(0,0,0,0.65)');
    ctx.fillStyle = scrim;
    ctx.fillRect(0, 0, w, h);
  }
}

/** Fit `content` (any size) centred inside the preset frame (or its own size
 * for 'fit') with padding, over the chosen background. Output is `scale`x. */
export function composeOnFrame(
  content: HTMLCanvasElement,
  opts: {
    preset: Preset;
    bg: Background;
    scale: number;
    padding?: number;
    /** Decoded photo for the 'photo' background (runtime only, never persisted). */
    photo?: HTMLImageElement | null;
    /** Two colours for the 'gradient' background (the sport accent). */
    accent?: [string, string];
  },
): HTMLCanvasElement {
  const pad = opts.padding ?? 24;
  const frame = PRESETS[opts.preset].size ?? [content.width + pad * 2, content.height + pad * 2];
  const [fw, fh] = frame;
  const scale = clampScale(fw, fh, opts.scale);
  const out = makeCanvas(fw * scale, fh * scale);
  const ctx = out.getContext('2d')!;
  paintBackground(ctx, out.width, out.height, opts);
  const fit = Math.min((fw - pad * 2) / content.width, (fh - pad * 2) / content.height);
  const dw = content.width * fit * scale;
  const dh = content.height * fit * scale;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(content, (out.width - dw) / 2, (out.height - dh) / 2, dw, dh);
  return out;
}
