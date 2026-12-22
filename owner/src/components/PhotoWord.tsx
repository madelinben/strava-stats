import { useEffect, useState } from 'react';
import { PHOTO_ART_DEFAULTS } from '../lib/photo-art';
import { loadArtImage, renderPhotoArt } from '../lib/export/photoArt';

const BLANK = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';

/**
 * A word or number cut out of photos, drawn by the same code as the downloadable image, so what you see is what you get.
 * Photo edges only fall between letters: one photo covers every letter, two split them in half, and so on.
 */
export function PhotoWord({ text, urls, height = 64 }: { text: string; urls: string[]; height?: number }) {
  const [src, setSrc] = useState(BLANK);
  const key = `${text}|${urls.join('|')}`;
  useEffect(() => {
    let live = true;
    (async () => {
      const loaded = (await Promise.all(urls.map(loadArtImage))).filter((i): i is HTMLImageElement => !!i);
      const opts = { ...PHOTO_ART_DEFAULTS, text, style: 'letters' as const, outline: false };
      let url: string;
      try {
        url = renderPhotoArt(loaded, opts).toDataURL('image/png');
      } catch {
        url = renderPhotoArt([], opts).toDataURL('image/png');
      }
      if (live) setSrc(url);
    })();
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return <img className="photo-word" src={src} alt={text} style={{ height }} data-photos={urls.length} />;
}
