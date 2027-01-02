import { useCallback } from 'react';
import type { Palette } from '../lib/draw-kit';
import { drawShowFrame, showSeconds } from '../lib/show/draw';
import { SHOWS, type Show, type ShowId } from '../lib/show/scene';
import { VideoPlayer } from './VideoPlayer';

/** Fireworks, the globe, the squares explored or the photo pile, as a video. */
export function ShowPlayer({ id, show, onClose }: { id: ShowId; show: Show; onClose: () => void }) {
  const name = SHOWS.find(([s]) => s === id)![1];
  const paint = useCallback((ctx: CanvasRenderingContext2D, t: number, palette: Palette) => drawShowFrame(ctx, id, show, t, palette), [id, show]);
  return (
    <VideoPlayer
      name={`${name} video`}
      title={`${name} · ${show.span ?? show.year}`}
      subtitle={`${show.runs.length} route${show.runs.length === 1 ? '' : 's'} · ${show.pics.length} photo${show.pics.length === 1 ? '' : 's'}`}
      total={showSeconds(id, show)}
      filename={`${id}-${show.span ? 'lifetime' : show.year}`}
      paint={paint}
      onClose={onClose}
    />
  );
}
