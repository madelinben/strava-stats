import { useMemo, useState } from 'react';
import { MdAcUnit, MdCelebration } from 'react-icons/md';
import type { IconType } from 'react-icons';
import type { MapPoint } from '../types';
import { useParkrunLocations, useParkrunSpecialEvents } from '../hooks/useParkrunData';
import { useSearchLocation } from '../hooks/useSearchLocation';
import {
  SPECIAL_EVENT_DAYS,
  formatDistance,
  matchParkrunVisits,
  nearestForSpecialEvent,
  specialEventVisits,
  type SpecialEventKey,
} from '../lib/parkrun';

const SPECIAL_EVENT_ICONS: Record<SpecialEventKey, IconType> = {
  christmas: MdAcUnit,
  newYear: MdCelebration,
};

/** Christmas Day and New Year's Day parkruns: done once you have a run on that date in any year. */
export function ParkrunSpecialEvents({ runPoints }: { runPoints: MapPoint[] }) {
  const { origin } = useSearchLocation();
  const { data: locationsData, isPending: locationsPending, isError: locationsError } = useParkrunLocations();
  const specialEventsQuery = useParkrunSpecialEvents();
  const [dayKey, setDayKey] = useState<SpecialEventKey>('christmas');
  const day = SPECIAL_EVENT_DAYS.find((d) => d.key === dayKey) ?? SPECIAL_EVENT_DAYS[0];

  const visits = useMemo(
    () => (locationsData ? matchParkrunVisits(runPoints, locationsData.locations) : []),
    [locationsData, runPoints],
  );

  const done = useMemo(() => {
    const out = {} as Record<SpecialEventKey, boolean>;
    for (const d of SPECIAL_EVENT_DAYS) out[d.key] = specialEventVisits(visits, d.monthDay).length > 0;
    return out;
  }, [visits]);

  const completed = useMemo(() => specialEventVisits(visits, day.monthDay), [visits, day]);

  const nearest = useMemo(() => {
    if (!locationsData || !specialEventsQuery.data) return [];
    return nearestForSpecialEvent(locationsData.locations, specialEventsQuery.data[day.key], origin, 3);
  }, [locationsData, specialEventsQuery.data, day, origin]);

  const pending = locationsPending || specialEventsQuery.isPending;
  const failed = locationsError || specialEventsQuery.isError;
  const listDate = specialEventsQuery.data?.updatedAt
    ? new Date(specialEventsQuery.data.updatedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
    : null;

  return (
    <div className="card parkrun-special-events">
      <h3 style={{ marginBottom: 4 }}>Parkrun special events</h3>
      <p className="muted" style={{ margin: '0 0 12px' }}>
        Extra parkruns on Christmas Day and New Year&apos;s Day, often on a day other than Saturday.
        Green once you have a parkrun on that date (any year). Tap a day for the nearest events.
      </p>

      <div className="letter-legend">
        <span>
          <i className="legend-swatch letter-done" /> Done
        </span>
        <span>
          <i className="legend-swatch letter-todo" /> Not yet
        </span>
      </div>

      <div className="special-event-grid" role="group" aria-label="Special event days">
        {SPECIAL_EVENT_DAYS.map((d) => {
          const Icon = SPECIAL_EVENT_ICONS[d.key];
          const isDone = done[d.key];
          return (
            <button
              key={d.key}
              type="button"
              className={`letter-btn special-event-btn ${isDone ? 'letter-done' : 'letter-todo'}${dayKey === d.key ? ' is-active' : ''}`}
              onClick={() => setDayKey(d.key)}
              aria-pressed={dayKey === d.key}
              aria-label={`${d.label} parkrun — ${isDone ? 'done' : 'not done yet'}`}
              title={`${d.label} parkrun — ${isDone ? 'done' : 'not done yet'}`}
            >
              <Icon aria-hidden="true" />
              <span>{d.label}</span>
            </button>
          );
        })}
      </div>

      <div className="alphabeteer-results">
        <h3 className="alphabeteer-letter-heading">
          <span>{day.label}</span>
          {done[day.key] ? (
            <span className="status-pill status-met" style={{ marginLeft: 8 }}>
              done
            </span>
          ) : null}
        </h3>

        {completed.length > 0 ? (
          <div className="alphabeteer-done-box">
            <strong>Completed:</strong>{' '}
            {completed.map((v) => `${v.location.name} (${v.date})`).join(' · ')}
          </div>
        ) : null}

        {pending ? <p className="muted">Loading {day.label} events…</p> : null}
        {failed ? <p className="alphabeteer-warn">Could not load {day.label} events.</p> : null}

        {!pending && !failed && nearest.length === 0 ? (
          <p className="muted">
            No {day.label} parkruns listed yet. parkrun publishes them on its special events page in
            late autumn.
          </p>
        ) : null}

        {nearest.length > 0 ? (
          <>
            <p className="muted" style={{ marginBottom: 8 }}>
              Nearest events running on {day.label}
              {specialEventsQuery.data?.season ? ` ${specialEventsQuery.data.season}` : ''}
              {listDate ? ` (list from ${listDate})` : ''}. Usually a 9am start — check the event page
              before you go.
            </p>
            <ul className="alphabeteer-list">
              {nearest.map((loc, i) => (
                <li key={loc.slug}>
                  <div className="alphabeteer-rank">{i + 1}</div>
                  <div className="alphabeteer-meta">
                    <a href={loc.url} target="_blank" rel="noreferrer">
                      {loc.name}
                    </a>
                    <div className="muted">
                      {loc.time} start · {loc.location || loc.country}
                    </div>
                  </div>
                  <div className="alphabeteer-dist">{formatDistance(loc.distanceKm)}</div>
                </li>
              ))}
            </ul>
          </>
        ) : null}
      </div>
    </div>
  );
}
