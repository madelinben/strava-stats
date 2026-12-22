import { useId } from 'react';
import { tileUrls } from '../lib/photo-art';

const CHAR_W = 64;
const H = 100;

/**
 * A word or number cut out of photos: each letter shows its own photo (they repeat when there are
 * fewer photos than letters). With no photos the letters are a flat accent colour.
 */
export function PhotoWord({ text, urls, height = 64 }: { text: string; urls: string[]; height?: number }) {
  const id = useId().replace(/:/g, '');
  const w = text.length * CHAR_W;
  const tiles = tileUrls(urls, text);
  return (
    <svg
      className="photo-word"
      viewBox={`0 0 ${w} ${H}`}
      style={{ height, width: (w / H) * height }}
      role="img"
      aria-label={text}
      data-photos={tiles.length}
    >
      <defs>
        <clipPath id={`pw-${id}`}>
          <text x="0" y="82" fontSize="104" fontWeight="900" textLength={w} lengthAdjust="spacingAndGlyphs">
            {text}
          </text>
        </clipPath>
      </defs>
      <g clipPath={`url(#pw-${id})`}>
        <rect width={w} height={H} className="photo-word-fill" />
        {tiles.map((u, i) => (
          <image
            key={i}
            href={u}
            x={i * CHAR_W}
            y="0"
            width={CHAR_W}
            height={H}
            preserveAspectRatio="xMidYMid slice"
          />
        ))}
      </g>
    </svg>
  );
}
