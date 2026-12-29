import { layoutCells, stripPolygons, type PhotoArtOptions } from '../photo-art';

/** Draw `img` to fill the box like CSS object-fit: cover. */
export function drawCover(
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
const FONT_PX = 230;
const FONT = `900 ${FONT_PX}px system-ui, "Segoe UI", Arial, sans-serif`;

/**
 * Letters cut out of the photos. The photos are shared out by `layoutCells`, so a photo's edge only falls between
 * letters (or, with more photos than letters, inside a letter's own tree of cells).
 */
function renderLetters(images: HTMLImageElement[], o: PhotoArtOptions): HTMLCanvasElement {
  const chars = [...o.text.replace(/\s+/g, '')];
  const t = Math.max(0, o.weight);
  const pad = 14;
  const measure = document.createElement('canvas').getContext('2d')!;
  measure.font = FONT;
  measure.textBaseline = 'alphabetic';
  const boxes = chars.map((ch) => measure.measureText(ch));
  // The photo area is exactly the letters' own box: their real top, bottom, left and right, plus the thickening.
  const asc = Math.max(1, ...boxes.map((m) => m.actualBoundingBoxAscent));
  const desc = Math.max(0, ...boxes.map((m) => m.actualBoundingBoxDescent));
  const boxH = Math.ceil(asc + desc + t);
  const gap = 10;
  const inks = boxes.map((m) => m.actualBoundingBoxLeft + m.actualBoundingBoxRight);
  const widths = inks.map((w) => w + t + gap);
  const w = Math.max(widths.reduce((a, b) => a + b, 0), 1);
  const baseline = t / 2 + asc;
  const c = document.createElement('canvas');
  c.width = Math.ceil(w) + pad * 2;
  c.height = boxH + pad * 2;
  const ctx = c.getContext('2d')!;

  const fill = document.createElement('canvas');
  fill.width = Math.ceil(w);
  fill.height = boxH;
  const f = fill.getContext('2d')!;
  f.fillStyle = FALLBACK;
  f.fillRect(0, 0, fill.width, boxH);
  for (const cell of layoutCells(widths, boxH, images.length)) {
    f.save();
    f.beginPath();
    f.rect(cell.x, cell.y, cell.w, cell.h);
    f.clip();
    drawCover(f, images[cell.photo], cell.x, cell.y, cell.w, cell.h, 0.35);
    f.restore();
  }

  const drawText = (g: CanvasRenderingContext2D, stroke: number, fillToo: boolean) => {
    g.font = FONT;
    g.textBaseline = 'alphabetic';
    g.lineJoin = 'round';
    g.lineWidth = stroke;
    let x = 0;
    chars.forEach((ch, i) => {
      const origin = x + (t + gap) / 2 + boxes[i].actualBoundingBoxLeft;
      if (fillToo) g.fillText(ch, origin, baseline);
      if (stroke > 0) g.strokeText(ch, origin, baseline);
      x += widths[i];
    });
  };

  const mask = document.createElement('canvas');
  mask.width = fill.width;
  mask.height = boxH;
  const m = mask.getContext('2d')!;
  m.fillStyle = '#000';
  m.strokeStyle = '#000';
  drawText(m, t, true);
  f.globalCompositeOperation = 'destination-in';
  f.drawImage(mask, 0, 0);

  if (o.outline) {
    const edge = document.createElement('canvas');
    edge.width = c.width;
    edge.height = c.height;
    const e = edge.getContext('2d')!;
    e.strokeStyle = '#ffffff';
    e.translate(pad, pad);
    drawText(e, t + 16, false);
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
