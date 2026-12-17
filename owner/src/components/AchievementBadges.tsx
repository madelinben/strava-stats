import { lazy, Suspense, useMemo, useState } from 'react';
import type { ActivityLite, MapPoint, TrackedEvent } from '../types';
import { computeBadges, type Badge } from '../lib/badges';
import { matchParkrunVisits } from '../lib/parkrun';
import { useParkrunLocations } from '../hooks/useParkrunData';

const BadgeExport = lazy(() =>
  import('./export/BadgeExport').then((m) => ({ default: m.BadgeExport })),
);

function BadgeIcon({ label, color, unlocked }: { label: string; color: string; unlocked: boolean }) {
  return (
    <div
      className={`badge-icon${unlocked ? '' : ' is-locked'}`}
      style={{ '--badge-color': color } as React.CSSProperties}
    >
      {label.slice(0, 2).toUpperCase()}
    </div>
  );
}

export function AchievementBadges({
  activityLog,
  events,
  runPoints,
}: {
  activityLog: ActivityLite[];
  events: TrackedEvent[];
  runPoints: MapPoint[];
}) {
  const [exporting, setExporting] = useState<Badge | null>(null);
  const { data } = useParkrunLocations();

  const parkrun = useMemo(() => {
    if (!data) return null;
    return { locations: data.locations, visits: matchParkrunVisits(runPoints, data.locations) };
  }, [data, runPoints]);

  const badges = useMemo(
    () => computeBadges(activityLog, events, parkrun),
    [activityLog, events, parkrun],
  );

  return (
    <section id="achievements">
      <h2>Achievements</h2>
      <div className="badges-carousel">
        {badges.map((badge) => (
          <div
            key={badge.id}
            className={`badge-card${badge.unlocked ? ' is-unlocked' : ''}`}
            title={badge.description}
          >
            <BadgeIcon label={badge.label} color={badge.color} unlocked={badge.unlocked} />
            <div className="badge-label">{badge.label}</div>
            <div className="badge-note">{badge.unlocked ? (badge.earnedNote ?? 'Unlocked') : badge.description}</div>
            {badge.unlocked ? (
              <button
                type="button"
                className="export-trigger export-trigger-sm"
                onClick={() => setExporting(badge)}
                aria-label={`Download ${badge.label} badge sticker`}
              >
                Sticker
              </button>
            ) : null}
          </div>
        ))}
      </div>
      {exporting ? (
        <Suspense fallback={null}>
          <BadgeExport badge={exporting} onClose={() => setExporting(null)} />
        </Suspense>
      ) : null}
    </section>
  );
}
