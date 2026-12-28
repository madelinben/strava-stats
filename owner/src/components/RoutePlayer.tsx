import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { effortsFromLog, useRunEfforts } from '../lib/efforts';
import { VIDEO_H, VIDEO_W, buildHighlights, buildPlayerRuns, buildTimeline } from '../lib/route-video';
import { drawFrame, type Palette } from '../lib/route-video-draw';
import { useEvents } from '../hooks/useEvents';
import type { ActivityLite, SportRoute } from '../types';

const CANVAS_W = 720;
const CANVAS_H = 1280;

interface Props {
  year: number;
  /** "Running", "All sports"… */
  label: string;
  routes: Array<SportRoute & { bucketId: string }>;
  log: ActivityLite[];
  previousLog: ActivityLite[] | null;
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

/** Full-screen player: every route drawn start to finish and flown through into the next, with stats building up. */
export function RoutePlayer({ year, label, routes, log, previousLog, onClose }: Props) {
  const { events } = useEvents();
  const { data: effortFile } = useRunEfforts();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [palette, setPalette] = useState<Palette>('cream');
  const [playing, setPlaying] = useState(false);
  const [recording, setRecording] = useState(false);
  const [shown, setShown] = useState(0);
  const [note, setNote] = useState<string | null>(null);
  const tRef = useRef(0);
  const recorderRef = useRef<MediaRecorder | null>(null);

  const runs = useMemo(() => buildPlayerRuns(routes, log), [routes, log]);
  const efforts = useMemo(() => effortFile ?? effortsFromLog([...(previousLog ?? []), ...log]), [effortFile, previousLog, log]);
  const estimated = !effortFile;
  const highlights = useMemo(() => buildHighlights(year, log, events, efforts), [year, log, events, efforts]);
  const timeline = useMemo(() => buildTimeline(runs, highlights), [runs, highlights]);
  const pbCount = useMemo(() => [...highlights.values()].filter((h) => h.tags.includes('NEW PB')).length, [highlights]);
  const eventCount = useMemo(() => [...highlights.values()].filter((h) => h.tags.includes('EVENT')).length, [highlights]);

  const paint = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    ctx.setTransform(CANVAS_W / VIDEO_W, 0, 0, CANVAS_H / VIDEO_H, 0, 0);
    drawFrame(ctx, timeline, tRef.current, { year, label: label.toUpperCase(), palette });
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }, [timeline, year, label, palette]);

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
      tRef.current = Math.min(timeline.total, tRef.current + (now - last) / 1000);
      last = now;
      paint();
      setShown(tRef.current);
      if (tRef.current >= timeline.total) {
        finish();
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, paint, timeline.total, finish]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !recording && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, recording]);

  const toggle = () => {
    if (recording) return;
    if (tRef.current >= timeline.total) tRef.current = 0;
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
      a.download = `routes-${year}.${kind.ext}`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      setNote(`Saved routes-${year}.${kind.ext}`);
    };
    recorderRef.current = rec;
    tRef.current = 0;
    setRecording(true);
    rec.start();
    setPlaying(true);
  };

  const t = Math.min(shown, timeline.total);
  return (
    <div className="route-player" role="dialog" aria-modal="true" aria-label="Route video">
      <div className="route-player-bar">
        <div>
          <h2>Route video · {year}</h2>
          <p className="muted">
            {runs.length} routes · {eventCount} event{eventCount === 1 ? '' : 's'} · {pbCount} new PB{pbCount === 1 ? '' : 's'}
            {estimated && pbCount ? ' (estimated from whole runs until the next sync)' : ''}
          </p>
        </div>
        <button type="button" className="route-player-close" onClick={onClose} disabled={recording} aria-label="Close route video">
          ×
        </button>
      </div>

      {runs.length === 0 ? (
        <p className="muted route-player-empty">No routes with GPS for this selection yet.</p>
      ) : (
        <>
          <div className="route-player-stage">
            <canvas ref={canvasRef} width={CANVAS_W} height={CANVAS_H} aria-label="Route animation" />
          </div>
          <div className="route-player-controls">
            <button type="button" className="export-trigger" onClick={toggle} disabled={recording}>
              {playing ? 'Pause' : t >= timeline.total ? 'Replay' : 'Play'}
            </button>
            <button type="button" className="route-player-secondary" onClick={restart} disabled={recording}>
              Restart
            </button>
            <input
              type="range"
              min={0}
              max={timeline.total}
              step={0.05}
              value={t}
              aria-label="Position in video"
              onChange={(e) => scrub(Number(e.target.value))}
              disabled={recording}
            />
            <span className="route-player-time">
              {mmss(t)} / {mmss(timeline.total)}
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
