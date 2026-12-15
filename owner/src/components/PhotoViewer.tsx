import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  clampPan,
  clampScale,
  pinchScale,
  stepIndex,
  swipeStep,
  type GalleryPhoto,
} from '../lib/gallery';

const dateLabel = (d: string) =>
  new Date(`${d}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

/** Full-screen photo carousel: swipe or arrows to move, pinch / wheel / double-tap to zoom, drag to pan, Esc to close. */
export function PhotoViewer({
  photos,
  start,
  onClose,
}: {
  photos: GalleryPhoto[];
  start: number;
  onClose: () => void;
}) {
  const [index, setIndex] = useState(start);
  const [scale, setScale] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const dialogRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef({ startScale: 1, startDist: 0, startPan: { x: 0, y: 0 }, startX: 0, startY: 0, moved: false });
  const lastTap = useRef(0);
  const photo = photos[index];

  const go = useCallback(
    (step: 1 | -1) => {
      setIndex((i) => stepIndex(i, step, photos.length));
      setScale(1);
      setPan({ x: 0, y: 0 });
    },
    [photos.length],
  );

  const box = () => {
    const r = stageRef.current?.getBoundingClientRect();
    return { w: r?.width ?? 300, h: r?.height ?? 400 };
  };

  const zoomTo = useCallback((next: number) => {
    const s = clampScale(next);
    setScale(s);
    setPan((p) => (s === 1 ? { x: 0, y: 0 } : clampPan(p, s, box())));
  }, []);

  // Esc closes, arrows move, +/- zoom; focus stays inside the dialog and returns on close.
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialogRef.current?.querySelector<HTMLElement>('.viewer-close')?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight') go(1);
      else if (e.key === 'ArrowLeft') go(-1);
      else if (e.key === '+' || e.key === '=') zoomTo(scale + 0.5);
      else if (e.key === '-') zoomTo(scale - 0.5);
      else if (e.key === 'Tab' && dialogRef.current) {
        const f = dialogRef.current.querySelectorAll<HTMLElement>('button, a[href]');
        const first = f[0];
        const last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
      opener?.focus();
    };
  }, [go, onClose, scale, zoomTo]);

  const dist = () => {
    const [a, b] = [...pointers.current.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  };

  function onPointerDown(e: React.PointerEvent) {
    stageRef.current?.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    gesture.current = {
      startScale: scale,
      startDist: dist(),
      startPan: pan,
      startX: e.clientX,
      startY: e.clientY,
      moved: false,
    };
  }

  function onPointerMove(e: React.PointerEvent) {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = gesture.current;
    if (pointers.current.size >= 2) {
      const s = pinchScale(g.startScale, g.startDist, dist());
      setScale(s);
      setPan((p) => (s === 1 ? { x: 0, y: 0 } : clampPan(p, s, box())));
      g.moved = true;
    } else if (scale > 1) {
      setPan(clampPan({ x: g.startPan.x + e.clientX - g.startX, y: g.startPan.y + e.clientY - g.startY }, scale, box()));
      g.moved = true;
    }
  }

  function onPointerUp(e: React.PointerEvent) {
    const g = gesture.current;
    const was = pointers.current.size;
    pointers.current.delete(e.pointerId);
    if (was === 1 && scale === 1) {
      const step = swipeStep(e.clientX - g.startX, e.clientY - g.startY);
      if (step) return go(step);
    }
    if (was === 1 && !g.moved && Math.hypot(e.clientX - g.startX, e.clientY - g.startY) < 8) {
      const now = Date.now();
      if (now - lastTap.current < 300) {
        zoomTo(scale > 1 ? 1 : 2.5); // double tap
        lastTap.current = 0; // a third tap must not count as another double tap
      } else {
        lastTap.current = now;
      }
    }
    if (pointers.current.size === 1) {
      // One finger left after a pinch: carry on panning from here.
      const rest = [...pointers.current.values()][0];
      if (rest) gesture.current = { ...gesture.current, startPan: pan, startX: rest.x, startY: rest.y, startScale: scale };
    }
  }

  if (!photo) return null;
  return createPortal(
    <div
      className="viewer"
      role="dialog"
      aria-modal="true"
      aria-label={`Photo ${index + 1} of ${photos.length}`}
      ref={dialogRef}
    >
      <header className="viewer-head">
        <span className="viewer-count" aria-live="polite">
          {index + 1} / {photos.length}
        </span>
        <button type="button" className="viewer-close" onClick={onClose} aria-label="Close photo viewer">
          ×
        </button>
      </header>

      <div
        className="viewer-stage"
        ref={stageRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onWheel={(e) => zoomTo(scale - e.deltaY / 300)}
      >
        <img
          src={photo.url}
          draggable={false}
          alt={
            photo.caption
              ? `${photo.caption} (${photo.activityName}, ${dateLabel(photo.date)})`
              : `Photo from ${photo.activityName}, ${dateLabel(photo.date)}`
          }
          style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${scale})` }}
        />
      </div>

      <button type="button" className="viewer-nav viewer-prev" onClick={() => go(-1)} aria-label="Previous photo">
        ‹
      </button>
      <button type="button" className="viewer-nav viewer-next" onClick={() => go(1)} aria-label="Next photo">
        ›
      </button>

      <footer className="viewer-foot">
        <p>
          <strong>{photo.activityName}</strong> · {dateLabel(photo.date)} · {photo.group}
          {photo.caption ? <span className="viewer-caption"> — {photo.caption}</span> : null}
        </p>
        <div className="viewer-actions">
          <button type="button" onClick={() => zoomTo(scale - 0.5)} disabled={scale <= 1} aria-label="Zoom out">
            −
          </button>
          <button type="button" onClick={() => zoomTo(scale + 0.5)} disabled={scale >= 4} aria-label="Zoom in">
            +
          </button>
          <a href={`https://www.strava.com/activities/${photo.activityId}`} target="_blank" rel="noopener noreferrer">
            Open on Strava<span className="visually-hidden"> (new tab)</span>
          </a>
        </div>
      </footer>
    </div>,
    document.body,
  );
}
