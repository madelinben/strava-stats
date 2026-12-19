import { useSyncExternalStore } from 'react';

/** Medal cut-outs live in this browser's IndexedDB, keyed by event id. A medal committed to the repo
 * (an event's `medalUrl` in events.json) shows everywhere; a scanned one shows on the device that scanned it. */
const DB_NAME = 'strava-stats';
const STORE = 'medals';
export const MEDAL_SIZE = 512;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function tx<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb();
  return new Promise<T>((resolve, reject) => {
    const req = run(db.transaction(STORE, mode).objectStore(STORE));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

let urls: Record<string, string> = {};
let loaded = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

async function loadAll(): Promise<void> {
  if (loaded) return;
  loaded = true;
  try {
    const keys = (await tx('readonly', (s) => s.getAllKeys())) as string[];
    const next: Record<string, string> = {};
    for (const k of keys) {
      const blob = (await tx('readonly', (s) => s.get(k))) as Blob | undefined;
      if (blob) next[k] = URL.createObjectURL(blob);
    }
    urls = next;
    emit();
  } catch {
    /* IndexedDB blocked (private mode): scanned medals last for this visit only */
  }
}

export async function saveMedal(eventId: string, blob: Blob): Promise<void> {
  try {
    await tx('readwrite', (s) => s.put(blob, eventId));
  } catch {
    /* keep it in memory below */
  }
  if (urls[eventId]) URL.revokeObjectURL(urls[eventId]);
  urls = { ...urls, [eventId]: URL.createObjectURL(blob) };
  emit();
}

export async function removeMedal(eventId: string): Promise<void> {
  try {
    await tx('readwrite', (s) => s.delete(eventId));
  } catch {
    /* nothing stored */
  }
  if (urls[eventId]) URL.revokeObjectURL(urls[eventId]);
  const next = { ...urls };
  delete next[eventId];
  urls = next;
  emit();
}

/** Scanned medal URLs by event id. */
export function useMedals(): Record<string, string> {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      void loadAll();
      return () => listeners.delete(l);
    },
    () => urls,
    () => urls,
  );
}

export interface CutoutOptions {
  /** Medal centre, as a fraction of the image width and height. */
  cx: number;
  cy: number;
  /** Radius as a fraction of the shorter image side. */
  r: number;
  /** 0–100: how different from the background a pixel must be to be kept. */
  tolerance: number;
  removeBackground: boolean;
  /** Clip to a circle: tidy for round medals, off for shields and stars. */
  round: boolean;
}

export const DEFAULT_CUTOUT: CutoutOptions = {
  cx: 0.5,
  cy: 0.5,
  r: 0.42,
  tolerance: 30,
  removeBackground: true,
  round: false,
};

/** Crop the medal out of a photo and make its background transparent: a flood fill from the crop's
 * edges removes pixels close to the average edge colour, so a medal shot on a plain table or sheet
 * comes out clean. Runs on a 512 px square, well within a phone's budget. */
export function cutoutMedal(img: CanvasImageSource & { width: number; height: number }, o: CutoutOptions): HTMLCanvasElement {
  const out = document.createElement('canvas');
  out.width = MEDAL_SIZE;
  out.height = MEDAL_SIZE;
  const ctx = out.getContext('2d', { willReadFrequently: true })!;
  const side = Math.min(img.width, img.height) * o.r * 2;
  ctx.drawImage(img, o.cx * img.width - side / 2, o.cy * img.height - side / 2, side, side, 0, 0, MEDAL_SIZE, MEDAL_SIZE);
  const data = ctx.getImageData(0, 0, MEDAL_SIZE, MEDAL_SIZE);
  const px = data.data;
  const n = MEDAL_SIZE;

  if (o.removeBackground) {
    let r = 0;
    let g = 0;
    let b = 0;
    let c = 0;
    for (let i = 0; i < n; i++) {
      for (const [x, y] of [
        [i, 0],
        [i, n - 1],
        [0, i],
        [n - 1, i],
      ]) {
        const k = (y * n + x) * 4;
        r += px[k];
        g += px[k + 1];
        b += px[k + 2];
        c++;
      }
    }
    r /= c;
    g /= c;
    b /= c;
    const limit = (o.tolerance / 100) * 441; // 441 = the largest RGB distance
    const near = (k: number) => Math.hypot(px[k] - r, px[k + 1] - g, px[k + 2] - b) <= limit;
    const seen = new Uint8Array(n * n);
    const stack: number[] = [];
    for (let i = 0; i < n; i++) stack.push(i, (n - 1) * n + i, i * n, i * n + n - 1);
    while (stack.length) {
      const p = stack.pop()!;
      if (seen[p]) continue;
      seen[p] = 1;
      if (!near(p * 4)) continue;
      px[p * 4 + 3] = 0;
      const x = p % n;
      const y = (p / n) | 0;
      if (x > 0) stack.push(p - 1);
      if (x < n - 1) stack.push(p + 1);
      if (y > 0) stack.push(p - n);
      if (y < n - 1) stack.push(p + n);
    }
    // Soften the edge: a kept pixel beside a removed one is half see-through.
    for (let p = n; p < n * n - n; p++) {
      if (px[p * 4 + 3] === 0) continue;
      if (px[(p - 1) * 4 + 3] === 0 || px[(p + 1) * 4 + 3] === 0 || px[(p - n) * 4 + 3] === 0 || px[(p + n) * 4 + 3] === 0) {
        px[p * 4 + 3] = 128;
      }
    }
  }

  if (o.round) {
    const rad = n / 2;
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const d = Math.hypot(x + 0.5 - rad, y + 0.5 - rad);
        const k = (y * n + x) * 4 + 3;
        if (d > rad) px[k] = 0;
        else if (d > rad - 1.5) px[k] = Math.min(px[k], 128);
      }
    }
  }

  ctx.putImageData(data, 0, 0);
  return out;
}
