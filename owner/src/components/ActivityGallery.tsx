import { useMemo, useState } from 'react';
import type { ActivityLite, TrackedEvent } from '../types';
import { GROUPS, groupOf } from '../lib/groups';
import { groupPhotos, type GalleryMode, type GalleryPhoto } from '../lib/gallery';
import { usePhotos } from '../lib/photos';
import { eventActivityIds } from '../lib/event-activities';
import { PhotoRecap } from './PhotoRecap';
import { PhotoArtExport, type PhotoArtStart } from './export/PhotoArtExport';
import { PhotoViewer } from './PhotoViewer';

type Filter = 'all' | 'events' | (typeof GROUPS)[number]['id'];

const dateLabel = (d: string) =>
  new Date(`${d}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

/** Photos from Strava activities: parkruns, recurring groups and tracked events, newest first. */
export function ActivityGallery({
  activityLog,
  events,
  eventsOnly = false,
}: {
  activityLog: ActivityLite[];
  events: TrackedEvent[];
  /** Events tab: only the photos from days of the given events, no group filter chips. */
  eventsOnly?: boolean;
}) {
  const { data, isPending } = usePhotos();
  const [filter, setFilter] = useState<Filter>(eventsOnly ? 'events' : 'all');
  const [mode, setMode] = useState<GalleryMode | 'recap'>('all');
  const [open, setOpen] = useState<number | null>(null);
  const [editing, setEditing] = useState<PhotoArtStart | null>(null);

  const groupLabel = (name: string, isEvent: boolean): string => {
    const g = groupOf(name);
    return g ? (GROUPS.find((x) => x.id === g)?.name ?? 'Other') : isEvent ? 'Events' : 'Other';
  };

  // Every photo as one flat list, newest first (the viewer steps through this list).
  const items = useMemo(() => {
    if (!data) return [] as (GalleryPhoto & { group2: string | null; isEvent: boolean })[];
    const eventIds = eventActivityIds(events, activityLog);
    return activityLog
      .filter((a) => data.byActivity[String(a.id)]?.length)
      .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id)
      .flatMap((a) =>
        (data.byActivity[String(a.id)] ?? []).map((p, n) => ({
          key: `${a.id}-${n}`,
          activityId: a.id,
          activityName: a.name,
          date: a.date,
          group: groupLabel(a.name, eventIds.has(a.id)),
          group2: groupOf(a.name),
          isEvent: eventIds.has(a.id),
          url: p.url,
          caption: p.caption,
        })),
      );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, activityLog, events]);

  const shown = useMemo(
    () =>
      items.filter((i) =>
        filter === 'all' ? true : filter === 'events' ? i.isEvent : i.group2 === filter,
      ),
    [items, filter],
  );
  const sections = useMemo(() => (mode === 'recap' ? [] : groupPhotos(shown, mode)), [shown, mode]);
  const indexOf = useMemo(() => new Map(shown.map((p, i) => [p.key, i])), [shown]);

  return (
    <section id="gallery" aria-labelledby="gallery-title">
      <h2 id="gallery-title">{eventsOnly ? 'Event photos' : 'Photos'}</h2>
      {eventsOnly ? null : (
      <div className="chips gallery-filters" role="group" aria-label="Show photos from">
        {([['all', 'All'], ...GROUPS.map((g) => [g.id, g.name] as const), ['events', 'Events']] as [Filter, string][]).map(
          ([id, label]) => (
            <button
              key={id}
              type="button"
              className={`gallery-chip${filter === id ? ' is-active' : ''}`}
              aria-pressed={filter === id}
              onClick={() => setFilter(id)}
            >
              {label}
            </button>
          ),
        )}
      </div>
      )}
      <div className="gallery-modes" role="radiogroup" aria-label="Group photos by">
        {([['all', 'Grid'], ['recap', 'Recap'], ['activity', 'Activity'], ['month', 'Month'], ['group', 'Group']] as [GalleryMode | 'recap', string][]).map(
          ([id, label]) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={mode === id}
              className={mode === id ? 'is-active' : ''}
              onClick={() => setMode(id)}
            >
              {label}
            </button>
          ),
        )}
      </div>
      {isPending ? (
        <p className="muted">Loading photos…</p>
      ) : shown.length === 0 ? (
        <p className="muted">
          {eventsOnly
            ? 'No event photos yet. Photos you add to a completed event on Strava appear here after the next sync (Saturdays at 10:00).'
            : 'No photos yet. Photos you add to parkrun, group (CHSTR, RCIC) and event activities on Strava appear here after the next sync (Saturdays at 10:00).'}
        </p>
      ) : (
        <>
          {mode === 'recap' ? (
            <PhotoRecap photos={shown} onOpen={(key) => setOpen(indexOf.get(key) ?? 0)} onEdit={setEditing} />
          ) : null}
          {sections.map((sec) => (
            <div key={sec.key} className="gallery-section">
              {sec.title ? <h3 className="gallery-section-title">{sec.title}</h3> : null}
              <ul className="gallery-grid">
                {sec.photos.map((p) => (
                  <li key={p.key}>
                    <button
                      type="button"
                      className="gallery-tile"
                      onClick={() => setOpen(indexOf.get(p.key) ?? 0)}
                      aria-label={`Open photo from ${p.activityName}, ${dateLabel(p.date)}, full screen`}
                    >
                      <img src={p.url} loading="lazy" alt="" />
                      <span className="gallery-caption">
                        {p.activityName} · {dateLabel(p.date)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          {editing ? <PhotoArtExport start={editing} pool={shown} onClose={() => setEditing(null)} /> : null}
          {open !== null ? <PhotoViewer photos={shown} start={open} onClose={() => setOpen(null)} /> : null}
        </>
      )}
    </section>
  );
}
