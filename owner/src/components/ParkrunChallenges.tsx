import { useMemo } from 'react';
import type { MapPoint } from '../types';
import { useParkrunLocations } from '../hooks/useParkrunData';
import { useSearchLocation } from '../hooks/useSearchLocation';
import { formatMiles, matchParkrunVisits } from '../lib/parkrun';
import { CHALLENGES, fillSlots, remaining } from '../lib/parkrun-challenges';

/** Letter and name challenges, closest to done first. Each opens to show what is done and what is nearest. */
export function ParkrunChallenges({ runPoints }: { runPoints: MapPoint[] }) {
  const { data } = useParkrunLocations();
  const { origin } = useSearchLocation();

  const challenges = useMemo(() => {
    if (!data) return [];
    const visits = matchParkrunVisits(runPoints, data.locations);
    return CHALLENGES.map((challenge) => {
      const slots = fillSlots(challenge, visits);
      const done = slots.filter((s) => s.visit);
      return { ...challenge, slots, done, todo: remaining(slots, data.locations, visits, origin) };
    }).sort((a, b) => b.done.length / b.slots.length - a.done.length / a.slots.length);
  }, [data, runPoints, origin]);

  return (
    <>
      {challenges.map(({ id, title, about, slots, done, todo }) => (
        <section key={id} id={`parkrun-challenge-${id}`} aria-labelledby={`challenge-${id}`}>
          <details className="card pk-challenge">
            <summary>
              <h2 id={`challenge-${id}`}>{title}</h2>
              <span className="pk-challenge-count">
                {done.length} of {slots.length}
              </span>
              <progress value={done.length} max={slots.length} aria-label={`${title} progress`} />
            </summary>
            <p className="muted">{about}</p>

            {done.length > 0 ? (
              <ul className="alphabeteer-list" aria-label="Done">
                {done.map(({ rule, visit }) => (
                  <li key={visit!.location.slug}>
                    <div className="alphabeteer-rank">{rule.value[0]}</div>
                    <div className="alphabeteer-meta">
                      <strong>{visit!.location.name}</strong>
                      <div className="muted">{visit!.date}</div>
                    </div>
                    <div aria-hidden="true">✓</div>
                  </li>
                ))}
              </ul>
            ) : null}

            {todo.map(({ rule, count, options }) => (
              <div key={rule.value} className="pc-group">
                <h3>
                  {rule.value}
                  {count > 1 ? `, ${count} to find` : ', still to find'}
                </h3>
                <ul className="alphabeteer-list">
                  {options.map((loc) => (
                    <li key={loc.slug}>
                      <div className="alphabeteer-rank">{rule.value[0]}</div>
                      <div className="alphabeteer-meta">
                        <a href={loc.url} target="_blank" rel="noreferrer">
                          {loc.name}
                        </a>
                      </div>
                      <div className="alphabeteer-dist">{formatMiles(loc.distanceKm)}</div>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </details>
        </section>
      ))}
    </>
  );
}
