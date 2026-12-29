import { useCallback, useEffect, useRef, useState } from 'react';
import type { Palette } from '../lib/draw-kit';
import { VIDEO_H, VIDEO_W } from '../lib/route-video';

const CANVAS_W = 720;
const CANVAS_H = 1280;

interface Props {
  /** "Route video": names the dialog and its buttons. */
  name: string;
  title: string;
  subtitle: string;
  /** Length in seconds. */
  total: number;
  /** Shown instead of the player when there is nothing to play. */
  empty?: string | null;
  /** Without extension. */
  filename: string;
  /** Draws the frame at `t` seconds in a 1080 x 1920 space. */
  paint: (ctx: CanvasRenderingContext2D, t: number, palette: Palette) => void;
  onClose: () => void;
}

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

function pickMime(): { mime: string; ext: string } | null {
  if (typeof MediaRecorder === 'undefined') return null;
  const options: Array<[string, string]> = [
    ['video/mp4;codecs=avc1.42E01E', 'mp4'],
    ['video/mp4', 'mp4'],
    ['video/webm;codecs=vp9', 'webm'],
    ['video/webm;codecs=vp8', 'webm'],
    ['video/webm', 'webm'],
  ];
  const hit = options.find(([m]) => MediaRecorder.isTypeSupported(m));
  return hit ? { mime: hit[0], ext: hit[1] } : null;
}

/** Full-screen player for a canvas video: play, scrub, pick a style and save it as a file. */
export function VideoPlayer({ name, title, subtitle, total, empty, filename, paint: draw, onClose }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [palette, setPalette] = useState<Palette>('cream');
  const [playing, setPlaying] = useState(false);
  const [recording, setRecording] = useState(false);
  const [shown, setShown] = useState(0);
  const [note, setNote] = useState<string | null>(null);
  const tRef = useRef(0);
  const recorderRef = useRef<MediaRecorder | null>(null);

  const paint = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    ctx.setTransform(CANVAS_W / VIDEO_W, 0, 0, CANVAS_H / VIDEO_H, 0, 0);
    draw(ctx, tRef.current, palette);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }, [draw, palette]);

  const finish = useCallback(() => {
    setPlaying(false);
    if (recorderRef.current && recorderRef.current.state !== 'inactive') recorderRef.current.stop();
  }, []);

  // playback clock
  useEffect(() => {
    paint();
    if (!playing) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      tRef.current = Math.min(total, tRef.current + (now - last) / 1000);
      last = now;
      paint();
      setShown(tRef.current);
      if (tRef.current >= total) {
        finish();
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, paint, total, finish]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !recording && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, recording]);

  const toggle = () => {
    if (recording) return;
    if (tRef.current >= total) tRef.current = 0;
    setPlaying((p) => !p);
  };
  const restart = () => {
    if (recording) return;
    tRef.current = 0;
    setShown(0);
    setPlaying(true);
  };
  const scrub = (v: number) => {
    if (recording) return;
    tRef.current = v;
    setShown(v);
    paint();
  };

  const record = () => {
    const canvas = canvasRef.current;
    const kind = pickMime();
    if (!canvas || !kind || !canvas.captureStream) {
      setNote("This browser can't record video. Try Chrome, or screen-record the player.");
      return;
    }
    setNote(null);
    const chunks: Blob[] = [];
    const rec = new MediaRecorder(canvas.captureStream(30), { mimeType: kind.mime, videoBitsPerSecond: 6_000_000 });
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    rec.onstop = () => {
      setRecording(false);
      const url = URL.createObjectURL(new Blob(chunks, { type: kind.mime }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `${filename}.${kind.ext}`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      setNote(`Saved ${filename}.${kind.ext}`);
    };
    recorderRef.current = rec;
    tRef.current = 0;
    setRecording(true);
    rec.start();
    setPlaying(true);
  };

  const t = Math.min(shown, total);
  return (
    <div className="route-player" role="dialog" aria-modal="true" aria-label={name}>
      <div className="route-player-bar">
        <div>
          <h2>{title}</h2>
          <p className="muted">
            {subtitle}
          </p>
        </div>
        <button type="button" className="route-player-close" onClick={onClose} disabled={recording} aria-label={`Close ${name.toLowerCase()}`}>
          ×
        </button>
      </div>

      {empty ? (
        <p className="muted route-player-empty">{empty}</p>
      ) : (
        <>
          <div className="route-player-stage">
            <canvas ref={canvasRef} width={CANVAS_W} height={CANVAS_H} aria-label={`${name} animation`} />
          </div>
          <div className="route-player-controls">
            <button type="button" className="export-trigger" onClick={toggle} disabled={recording}>
              {playing ? 'Pause' : t >= total ? 'Replay' : 'Play'}
            </button>
            <button type="button" className="route-player-secondary" onClick={restart} disabled={recording}>
              Restart
            </button>
            <input
              type="range"
              min={0}
              max={total}
              step={0.05}
              value={t}
              aria-label="Position in video"
              onChange={(e) => scrub(Number(e.target.value))}
              disabled={recording}
            />
            <span className="route-player-time">
              {mmss(t)} / {mmss(total)}
            </span>
          </div>
          <div className="route-player-controls">
            <div className="route-player-seg" role="group" aria-label="Style">
              {(['cream', 'night'] as const).map((p) => (
                <button key={p} type="button" aria-pressed={palette === p} onClick={() => setPalette(p)} disabled={recording}>
                  {p === 'cream' ? 'Cream' : 'Night'}
                </button>
              ))}
            </div>
            <button type="button" className="route-player-secondary" onClick={record} disabled={recording}>
              {recording ? `Recording… ${mmss(t)}` : 'Save video'}
            </button>
          </div>
          {note ? <p className="muted route-player-note">{note}</p> : null}
        </>
      )}
    </div>
  );
}
