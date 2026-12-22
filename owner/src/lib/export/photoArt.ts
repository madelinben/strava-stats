import { stripPolygons, tileUrls, type PhotoArtOptions } from '../photo-art';

/** Draw `img` to fill the box like CSS object-fit: cover. */
function drawCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  focusY = 0.5,
) {
  const sw = img.naturalWidth || img.width;
  const sh = img.naturalHeight || img.height;
  if (!sw || !sh) return;
  const r = Math.max(w / sw, h / sh);
  const dw = sw * r;
  const dh = sh * r;
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) * focusY, dw, dh);
}

const FALLBACK = '#fc5200';
const LETTER_W = 150;
const LETTER_H = 220;

/** Letters cut out of the photos: one photo per letter in list order, repeating if there are fewer photos than letters. */
function renderLetters(images: HTMLImageElement[], o: PhotoArtOptions): HTMLCanvasElement {
  const text = o.text.trim() || ' ';
  const pad = 14;
  const w = text.length * LETTER_W;
  const c = document.createElement('canvas');
  c.width = w + pad * 2;
  c.height = LETTER_H + pad * 2;
  const ctx = c.getContext('2d')!;
  const fill = document.createElement('canvas');
  fill.width = w;
  fill.height = LETTER_H;
  const f = fill.getContext('2d')!;
  f.fillStyle = FALLBACK;
  f.fillRect(0, 0, w, LETTER_H);
  const order = tileUrls(images.map((_, i) => String(i)), text).map(Number);
  order.forEach((idx, i) => drawCover(f, images[idx], i * LETTER_W, 0, LETTER_W, LETTER_H, 0.3));

  const mask = document.createElement('canvas');
  mask.width = w;
  mask.height = LETTER_H;
  const m = mask.getContext('2d')!;
  m.font = `900 ${LETTER_H * 0.95}px system-ui, "Segoe UI", Arial, sans-serif`;
  m.textBaseline = 'alphabetic';
  const measured = Math.max(m.measureText(text).width, 1);
  const t = Math.max(0, o.weight);
  // The stroke thickens every letter outwards; the text is squeezed in so the thick letters still fit the photo area.
  const fit = Math.max(w - t, 1) / measured;
  m.lineWidth = t;
  m.lineJoin = 'round';
  m.strokeStyle = '#000';
  m.save();
  m.translate(t / 2, 0);
  m.scale(fit, 1);
  m.fillText(text, 0, LETTER_H * 0.8);
  if (t > 0) m.strokeText(text, 0, LETTER_H * 0.8);
  m.restore();
  f.globalCompositeOperation = 'destination-in';
  f.drawImage(mask, 0, 0);

  if (o.outline) {
    const edge = document.createElement('canvas');
    edge.width = c.width;
    edge.height = c.height;
    const e = edge.getContext('2d')!;
    e.font = m.font;
    e.lineWidth = t + 16;
    e.lineJoin = 'round';
    e.strokeStyle = '#ffffff';
    e.save();
    e.translate(pad + t / 2, pad);
    e.scale(fit, 1);
    e.strokeText(text, 0, LETTER_H * 0.8);
    e.restore();
    ctx.drawImage(edge, 0, 0);
  }
  ctx.drawImage(fill, pad, pad);
  return c;
}

/** Up to three photos split by diagonal dividers. */
function renderStrip(images: HTMLImageElement[], o: PhotoArtOptions): HTMLCanvasElement {
  const used = images.slice(0, 3);
  const w = 900;
  const h = 300;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  if (used.length === 0) {
    ctx.fillStyle = FALLBACK;
    ctx.fillRect(0, 0, w, h);
    return c;
  }
  stripPolygons(used.length, w, h, o.slant, o.gap).forEach((poly, i) => {
    ctx.save();
    ctx.beginPath();
    poly.forEach((p, k) => (k ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.closePath();
    ctx.clip();
    const xs = poly.map((p) => p.x);
    const x0 = Math.min(...xs);
    drawCover(ctx, used[i], x0, 0, Math.max(...xs) - x0, h);
    ctx.restore();
  });
  return c;
}

export function renderPhotoArt(images: HTMLImageElement[], o: PhotoArtOptions): HTMLCanvasElement {
  return o.style === 'letters' ? renderLetters(images, o) : renderStrip(images, o);
}

/** Load an image for the canvas; null when it can't be used (blocked by CORS or broken). */
export function loadArtImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    if (!src.startsWith('blob:') && !src.startsWith('data:')) img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}
