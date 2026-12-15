import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { ActivityLite, PhotosFile, TrackedEvent } from '../types';
import { GROUPS, groupOf } from '../lib/groups';

async function fetchPhotos(): Promise<PhotosFile | null> {
  const res = await fetch(`${import.meta.env.BASE_URL}data/photos.json`);
  return res.ok ? ((await res.json()) as PhotosFile) : null;
}

type Filter = 'all' | 'events' | (typeof GROUPS)[number]['id'];

const dateLabel = (d: string) =>
  new Date(`${d}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

/** Photos from Strava activities: parkruns, recurring groups and tracked events, newest first. */
export function ActivityGallery({ activityLog, events }: { activityLog: ActivityLite[]; events: TrackedEvent[] }) {
  const { data, isPending } = useQuery({ queryKey: ['photos'], queryFn: fetchPhotos });
  const [filter, setFilter] = useState<Filter>('all');

  const items = useMemo(() => {
    if (!data) return [];
    const eventDates = new Set(events.map((e) => e.date));
    return activityLog
      .filter((a) => data.byActivity[String(a.id)]?.length)
      .map((a) => ({
        activity: a,
        group: groupOf(a.name),
        isEvent: eventDates.has(a.date),
        photos: data.byActivity[String(a.id)] ?? [],
      }))
      .sort((a, b) => b.activity.date.localeCompare(a.activity.date));
  }, [data, activityLog, events]);

  const shown = items.filter((i) =>
    filter === 'all' ? true : filter === 'events' ? i.isEvent : i.group === filter,
  );

  return (
    <section id="gallery" aria-labelledby="gallery-title">
      <h2 id="gallery-title">Photos</h2>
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
      {isPending ? (
        <p className="muted">Loading photos…</p>
      ) : shown.length === 0 ? (
        <p className="muted">
          No photos yet. Photos you add to parkrun, group (CHSTR, RCIC) and event activities on Strava
          appear here after the next sync (Saturdays at 10:00).
        </p>
      ) : (
        <ul className="gallery-grid">
          {shown.flatMap((i) =>
            i.photos.map((p, n) => (
              <li key={`${i.activity.id}-${n}`}>
                <a
                  href={`https://www.strava.com/activities/${i.activity.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <img
                    src={p.url}
                    loading="lazy"
                    alt={p.caption ? `${p.caption} (${i.activity.name}, ${dateLabel(i.activity.date)})` : `Photo from ${i.activity.name}, ${dateLabel(i.activity.date)}`}
                  />
                  <span className="gallery-caption">
                    {i.activity.name} · {dateLabel(i.activity.date)}
                    <span className="visually-hidden"> (opens the activity on Strava in a new tab)</span>
                  </span>
                </a>
              </li>
            )),
          )}
        </ul>
      )}
    </section>
  );
}
