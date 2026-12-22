import { stripPanels } from '../lib/photo-art';

/** Up to three photos side by side, split by diagonal "//" dividers. Fills its parent. */
export function PhotoStrip({ urls, className = '' }: { urls: string[]; className?: string }) {
  const shown = urls.slice(0, 3);
  const panels = stripPanels(shown.length);
  return (
    <div className={`photo-strip ${className}`} aria-hidden="true" data-count={shown.length}>
      {panels.map((p, i) => (
        <div
          key={`${i}-${shown[i]}`}
          className="photo-strip-panel"
          style={{ left: p.left, width: p.width, clipPath: p.clip, backgroundImage: `url("${shown[i]}")` }}
        />
      ))}
    </div>
  );
}
