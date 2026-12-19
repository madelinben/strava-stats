import { useEffect, useRef, useState } from 'react';
import type { TrackedEvent } from '../types';
import { DEFAULT_CUTOUT, cutoutMedal, removeMedal, saveMedal, type CutoutOptions } from '../lib/medals';
import { Slider, Toggle } from './export/ExportControls';

/** Photograph or upload a medal, line the circle up on it, remove the background and save it to the cabinet. */
export function MedalScanner({
  event,
  hasMedal,
  onClose,
}: {
  event: TrackedEvent;
  hasMedal: boolean;
  onClose: () => void;
}) {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [opts, setOpts] = useState<CutoutOptions>(DEFAULT_CUTOUT);
  const [saving, setSaving] = useState(false);
  const sourceRef = useRef<HTMLCanvasElement>(null);
  const resultRef = useRef<HTMLCanvasElement>(null);
  const set = <K extends keyof CutoutOptions>(k: K, v: CutoutOptions[K]) => setOpts((o) => ({ ...o, [k]: v }));

  const pick = (file: File | undefined) => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    const el = new Image();
    el.onload = () => {
      setImg(el);
      setOpts(DEFAULT_CUTOUT);
    };
    el.src = url;
  };

  useEffect(() => {
    if (!img) return;
    const src = sourceRef.current;
    if (src) {
      const w = 600;
      const h = Math.round((img.height / img.width) * w);
      src.width = w;
      src.height = h;
      const c = src.getContext('2d')!;
      c.drawImage(img, 0, 0, w, h);
      c.fillStyle = 'rgba(0,0,0,0.45)';
      c.beginPath();
      c.rect(0, 0, w, h);
      c.arc(opts.cx * w, opts.cy * h, Math.min(w, h) * opts.r, 0, Math.PI * 2, true);
      c.fill();
      c.strokeStyle = '#fff';
      c.lineWidth = 3;
      c.beginPath();
      c.arc(opts.cx * w, opts.cy * h, Math.min(w, h) * opts.r, 0, Math.PI * 2);
      c.stroke();
    }
    const res = resultRef.current;
    if (res) {
      const cut = cutoutMedal(img, opts);
      res.width = cut.width;
      res.height = cut.height;
      res.getContext('2d')!.drawImage(cut, 0, 0);
    }
  }, [img, opts]);

  const centreOn = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    setOpts((o) => ({
      ...o,
      cx: Math.min(1, Math.max(0, (e.clientX - box.left) / box.width)),
      cy: Math.min(1, Math.max(0, (e.clientY - box.top) / box.height)),
    }));
  };

  const save = async () => {
    if (!img) return;
    setSaving(true);
    const cut = cutoutMedal(img, opts);
    const blob = await new Promise<Blob | null>((r) => cut.toBlob(r, 'image/png'));
    if (blob) await saveMedal(event.id, blob);
    setSaving(false);
    onClose();
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-box medal-scanner" role="dialog" aria-label={`Medal for ${event.title}`} onClick={(e) => e.stopPropagation()}>
        <h2>Scan your medal</h2>
        <p className="muted">{event.title}</p>
        <label className="medal-upload">
          <span>{img ? 'Use another photo' : 'Take or choose a photo'}</span>
          <input
            type="file"
            accept="image/*"
            capture="environment"
            aria-label="Medal photo"
            onChange={(e) => pick(e.target.files?.[0])}
          />
        </label>
        <p className="muted">Lay the medal on a plain surface, fill the frame and shoot from straight above.</p>

        {img ? (
          <>
            <div className="medal-stage">
              <canvas
                ref={sourceRef}
                className="medal-source"
                onPointerDown={centreOn}
                aria-label="Photo: tap the middle of the medal"
              />
              <canvas ref={resultRef} className="medal-result" aria-label="Medal cut-out" />
            </div>
            <Slider label="Size" value={Math.round(opts.r * 100)} min={10} max={70} format={(v) => `${v}%`} onChange={(v) => set('r', v / 100)} />
            <Slider label="Left / right" value={Math.round(opts.cx * 100)} min={0} max={100} format={(v) => `${v}%`} onChange={(v) => set('cx', v / 100)} />
            <Slider label="Up / down" value={Math.round(opts.cy * 100)} min={0} max={100} format={(v) => `${v}%`} onChange={(v) => set('cy', v / 100)} />
            <Toggle label="Remove background" checked={opts.removeBackground} onChange={(v) => set('removeBackground', v)} />
            {opts.removeBackground ? (
              <Slider label="Background strength" value={opts.tolerance} min={5} max={70} onChange={(v) => set('tolerance', v)} />
            ) : null}
            <Toggle label="Round medal (trim to the circle)" checked={opts.round} onChange={(v) => set('round', v)} />
          </>
        ) : null}

        <div className="modal-actions medal-actions">
          {hasMedal ? (
            <button
              type="button"
              className="btn-secondary"
              onClick={() => {
                void removeMedal(event.id);
                onClose();
              }}
            >
              Remove medal
            </button>
          ) : null}
          <button type="button" className="btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="btn-location" disabled={!img || saving} onClick={() => void save()}>
            {saving ? 'Saving…' : 'Add to cabinet'}
          </button>
        </div>
      </div>
    </div>
  );
}
