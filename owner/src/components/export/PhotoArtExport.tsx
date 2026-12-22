import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { GalleryPhoto } from '../../lib/gallery';
import { PHOTO_ART_DEFAULTS, type PhotoArtOptions } from '../../lib/photo-art';
import { composeOnFrame } from '../../lib/export/frame';
import { loadArtImage, renderPhotoArt } from '../../lib/export/photoArt';
import { ExportModal, type CommonExportOptions } from './ExportModal';
import { Field, Seg, Slider, Toggle } from './ExportControls';

export interface ArtPhoto {
  id: string;
  url: string;
  label: string;
}

export interface PhotoArtStart {
  text: string;
  style: PhotoArtOptions['style'];
  photos: ArtPhoto[];
}

/** Editor for the photo-filled labels and diagonal strips: change the text, swap, reorder or remove photos, add your own. */
export function PhotoArtExport({
  start,
  pool,
  onClose,
}: {
  start: PhotoArtStart;
  /** Every photo from the gallery, offered as swap-ins. */
  pool: GalleryPhoto[];
  onClose: () => void;
}) {
  const [opts, setOpts] = useState<PhotoArtOptions>({ ...PHOTO_ART_DEFAULTS, text: start.text, style: start.style });
  const [photos, setPhotos] = useState<ArtPhoto[]>(start.photos);
  const [loaded, setLoaded] = useState<Record<string, HTMLImageElement | null>>({});
  const [note, setNote] = useState<string | null>(null);
  const uploads = useRef(0);
  const set = <K extends keyof PhotoArtOptions>(k: K, v: PhotoArtOptions[K]) => setOpts((o) => ({ ...o, [k]: v }));

  useEffect(() => {
    let live = true;
    for (const p of photos) {
      if (p.url in loaded) continue;
      loadArtImage(p.url).then((img) => {
        if (!live) return;
        setLoaded((l) => ({ ...l, [p.url]: img }));
        if (!img) setNote("One photo can't be used in a download (its website blocks it). Remove it or upload your own.");
      });
    }
    return () => {
      live = false;
    };
  }, [photos, loaded]);

  const images = useMemo(
    () => photos.map((p) => loaded[p.url]).filter((i): i is HTMLImageElement => !!i),
    [photos, loaded],
  );
  const inList = new Set(photos.map((p) => p.id));

  const render = useCallback(
    (common: CommonExportOptions) => composeOnFrame(renderPhotoArt(images, opts), { ...common, padding: 32 }),
    [images, opts],
  );

  const move = (i: number, d: -1 | 1) =>
    setPhotos((list) => {
      const j = i + d;
      if (j < 0 || j >= list.length) return list;
      const next = list.slice();
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });

  return (
    <ExportModal
      kind="photo-art"
      title="Edit photo label"
      filename={`${opts.text.trim() || 'photos'}-${opts.style}.png`}
      render={render}
      onClose={onClose}
      options={
        <>
          <Seg
            label="Style"
            value={opts.style}
            options={[
              ['letters', 'Photo letters'],
              ['strip', 'Diagonal strip'],
            ]}
            onChange={(v) => set('style', v)}
          />
          {opts.style === 'letters' ? (
            <>
              <Field label="Text">
                <input
                  type="text"
                  className="photo-art-text"
                  value={opts.text}
                  maxLength={12}
                  aria-label="Text"
                  onChange={(e) => set('text', e.target.value)}
                />
              </Field>
              <Slider
                label="Letter thickness"
                value={opts.weight}
                min={0}
                max={50}
                format={(v) => `${v}`}
                onChange={(v) => set('weight', v)}
              />
              <Toggle label="White outline" checked={opts.outline} onChange={(v) => set('outline', v)} />
            </>
          ) : (
            <>
              <Slider label="Slant" value={opts.slant} min={0} max={120} format={(v) => `${v}px`} onChange={(v) => set('slant', v)} />
              <Slider label="Gap" value={opts.gap} min={0} max={30} format={(v) => `${v}px`} onChange={(v) => set('gap', v)} />
              <p className="muted photo-art-hint">A strip uses the first three photos in the list.</p>
            </>
          )}

          <p className="muted photo-art-hint">
            {opts.style === 'letters'
              ? 'Photos go left to right. One photo covers every letter, two take half each, and with one photo per letter each letter has its own. More photos than letters split each letter into equal pieces.'
              : 'The first three photos fill the strip left to right.'}
          </p>
          <Field label={`Photos, in order (${photos.length})`}>
            <ol className="photo-art-list">
              {photos.map((p, i) => (
                <li key={p.id}>
                  <img src={p.url} alt="" />
                  <span className="photo-art-name">{p.label}</span>
                  <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Move ${p.label} earlier`}>
                    ↑
                  </button>
                  <button type="button" onClick={() => move(i, 1)} disabled={i === photos.length - 1} aria-label={`Move ${p.label} later`}>
                    ↓
                  </button>
                  <button type="button" onClick={() => setPhotos((l) => l.filter((x) => x.id !== p.id))} aria-label={`Remove ${p.label}`}>
                    ×
                  </button>
                </li>
              ))}
              {photos.length === 0 ? <li className="muted">No photos yet — add some below.</li> : null}
            </ol>
          </Field>
          {note ? <p className="export-error">{note}</p> : null}

          <Field label="Add your own photo">
            <input
              type="file"
              accept="image/*"
              aria-label="Upload a photo to add"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const n = ++uploads.current;
                setPhotos((l) => [...l, { id: `upload-${n}`, url: URL.createObjectURL(file), label: file.name }]);
                e.target.value = '';
              }}
            />
          </Field>
          <Field label="Add from your gallery">
            <ul className="photo-art-pool">
              {pool.slice(0, 60).map((g) => (
                <li key={g.key}>
                  <button
                    type="button"
                    disabled={inList.has(g.key)}
                    aria-label={`Add photo from ${g.activityName}, ${g.date}`}
                    onClick={() => setPhotos((l) => [...l, { id: g.key, url: g.url, label: `${g.activityName} · ${g.date}` }])}
                  >
                    <img src={g.url} alt="" loading="lazy" />
                  </button>
                </li>
              ))}
            </ul>
          </Field>
        </>
      }
    />
  );
}
