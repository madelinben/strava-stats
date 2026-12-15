import { useState } from 'react';
import type { GeneratedPlan } from '../lib/trainingPlan';
import type { ActivityLite, TrackedEvent, WeeklyCompliance, YearBundle } from '../types';
import { sportColorVar } from '../lib/events';
import { SHOW_EDITOR_BANNER } from '../lib/constants';
import { formatDurationLong } from '../lib/format';
import { useRouteExport } from './export/RouteExportProvider';

const DISMISS_KEY = 'strava-editor-banner-dismissed';

function daysUntil(date: string): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((new Date(`${date}T00:00:00`).getTime() - today.getTime()) / 86_400_000);
}

function shortDate(date: string): string {
  return new Date(`${date}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

function LastCard({ activity }: { activity: ActivityLite | undefined }) {
  const { canExport, open } = useRouteExport();
  if (!activity) return <div className="card home-card">No activities yet.</div>;
  return (
    <div className="card home-card" style={{ '--card-accent': sportColorVar(activity.type) } as React.CSSProperties}>
      <div className="home-kicker">Last activity · {shortDate(activity.date)}</div>
      <div className="home-title">{activity.name}</div>
      <div className="home-figures">
        <span>{activity.distanceKm} km</span>
        <span>{activity.movingTime}</span>
        {activity.pace && activity.pace !== '—' ? <span>{activity.pace}</span> : null}
      </div>
      {canExport(activity.id) ? (
        <button type="button" className="home-action" onClick={() => open(activity)}>
          Make an image
        </button>
      ) : null}
    </div>
  );
}

function NextCard({ event, plan }: { event: TrackedEvent | undefined; plan: GeneratedPlan | null }) {
  if (!event) {
    return (
      <div className="card home-card">
        <div className="home-kicker">Next event</div>
        <div className="home-title">Nothing planned</div>
        <p className="muted">Star an event on the Plan tab to build a training plan.</p>
      </div>
    );
  }
  const days = daysUntil(event.date);
  const target = plan && plan.raceName === event.title ? plan.raceTarget : event.targetTime;
  return (
    <div className="card home-card">
      <div className="home-kicker">Next event · {shortDate(event.date)}</div>
      <div className="home-title">{event.title}</div>
      <div className="home-figures">
        <span>{days <= 0 ? 'Today' : `in ${days} day${days === 1 ? '' : 's'}`}</span>
        <span>{event.distanceKm} km</span>
        {target ? <span>Target {target}</span> : null}
      </div>
    </div>
  );
}

function WeekCard({ compliance }: { compliance: WeeklyCompliance }) {
  const met = compliance.rules.filter((r) => r.status === 'met').length;
  const total = compliance.rules.length;
  const pct = total ? Math.round((met / total) * 100) : 0;
  return (
    <div className="card home-card">
      <div className="home-kicker">
        This week{compliance.weekNumber > 0 ? ` · week ${compliance.weekNumber}` : ''} · {compliance.phaseName}
      </div>
      <div className="home-title">
        {met} of {total} checks met
      </div>
      <div className="wear-bar-bg" role="img" aria-label={`${pct}% of weekly checks met`}>
        <div className="wear-bar-fill" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function EditorBanner({ recent }: { recent: ActivityLite[] }) {
  const { canExport, open } = useRouteExport();
  const [hidden, setHidden] = useState(() => localStorage.getItem(DISMISS_KEY) === '1');
  const choices = recent.filter((a) => canExport(a.id)).slice(0, 3);
  if (!SHOW_EDITOR_BANNER || hidden || choices.length === 0) return null;
  return (
    <div className="card editor-banner">
      <button
        type="button"
        className="banner-close"
        aria-label="Hide this banner"
        onClick={() => {
          localStorage.setItem(DISMISS_KEY, '1');
          setHidden(true);
        }}
      >
        ✕
      </button>
      <div className="home-kicker">Image editor</div>
      <div className="home-title">Make a post or story</div>
      <p className="muted">Pick an activity, get a ready-to-share image for Instagram.</p>
      <div className="banner-choices">
        {choices.map((a) => (
          <button key={a.id} type="button" className="home-action" onClick={() => open(a)}>
            {a.name.length > 22 ? `${a.name.slice(0, 21)}…` : a.name}
          </button>
        ))}
      </div>
    </div>
  );
}

export function HomeSummary({
  activityLog,
  sportLabel,
  nextEvent,
  plan,
  compliance,
  summary,
}: {
  activityLog: ActivityLite[];
  /** null = all sports; otherwise the activityLog is already filtered to this sport. */
  sportLabel: string | null;
  nextEvent: TrackedEvent | undefined;
  plan: GeneratedPlan | null;
  compliance: WeeklyCompliance;
  summary: YearBundle['summary'];
}) {
  const recent = [...activityLog].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
  return (
    <>
      <div className="home-grid">
        <LastCard activity={recent[0]} />
        <NextCard event={nextEvent} plan={plan} />
        <WeekCard compliance={compliance} />
      </div>
      <EditorBanner recent={recent} />
      {sportLabel ? (
        <div className="chips" tabIndex={0} role="list" aria-label={`${sportLabel}, all time`}>
          <span role="listitem">{recent.length} {sportLabel.toLowerCase()} activities</span>
          <span role="listitem">{Number(recent.reduce((s, a) => s + a.distanceKm, 0).toFixed(1))} km</span>
          <span role="listitem">{formatDurationLong(recent.reduce((s, a) => s + a.movingTimeSec, 0))}</span>
          <span role="listitem">all time</span>
        </div>
      ) : (
        <div className="chips" tabIndex={0} role="list" aria-label="Year so far">
          <span role="listitem">{summary.activities} activities</span>
          <span role="listitem">{summary.runDistanceKm} km run</span>
          <span role="listitem">{summary.runs} runs</span>
          <span role="listitem">{summary.rides} rides</span>
          <span role="listitem">{summary.hikes} hikes</span>
        </div>
      )}
    </>
  );
}
