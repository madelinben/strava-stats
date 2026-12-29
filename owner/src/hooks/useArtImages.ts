import { useEffect, useState } from 'react';
import { loadArtImage } from '../lib/export/photoArt';

/** Photos loaded for drawing on a canvas, by url. Photos that cannot be used are left out. */
export function useArtImages(urls: string[]): { images: Map<string, HTMLImageElement>; loading: boolean } {
  const key = urls.join('\n');
  const [state, setState] = useState<{ key: string; images: Map<string, HTMLImageElement> }>({ key: '', images: new Map() });
  useEffect(() => {
    let live = true;
    const wanted = key ? key.split('\n') : [];
    void Promise.all(wanted.map(async (u) => [u, await loadArtImage(u)] as const)).then((all) => {
      if (live) setState({ key, images: new Map(all.filter((e): e is [string, HTMLImageElement] => e[1] !== null)) });
    });
    return () => {
      live = false;
    };
  }, [key]);
  return { images: state.images, loading: state.key !== key };
}
