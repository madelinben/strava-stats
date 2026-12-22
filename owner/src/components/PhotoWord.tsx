import { useId } from 'react';
import { tileUrls } from '../lib/photo-art';

const CHAR_W = 64;
const H = 100;
/** Extra letter thickness so more of each photo shows. */
const STROKE = 14;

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
        <mask id={`pw-${id}`} maskUnits="userSpaceOnUse" x="0" y="0" width={w} height={H}>
          <text
            x={STROKE / 2}
            y="82"
            fontSize="104"
            fontWeight="900"
            fill="#fff"
            stroke="#fff"
            strokeWidth={STROKE}
            strokeLinejoin="round"
            textLength={w - STROKE}
            lengthAdjust="spacingAndGlyphs"
          >
            {text}
          </text>
        </mask>
      </defs>
      <g mask={`url(#pw-${id})`}>
        <rect width={w} height={H} className="photo-word-fill" />
        {tiles.map((u, i) => (
          <image
            key={i}
            href={u}
            x={i * CHAR_W}
            y="0"
            width={CHAR_W}
            height={H}
            preserveAspectRatio="xMidYMin slice"
          />
        ))}
      </g>
    </svg>
  );
}
