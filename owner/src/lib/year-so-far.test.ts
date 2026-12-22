import assert from 'node:assert/strict';
import { test } from 'node:test';
import { encodePolyline } from './polyline.ts';
import { glyphPath, layoutPoster, longestStreak, monthsSoFar, summariseMonth, summariseYear } from './year-so-far.ts';
import type { ActivityLite } from '../types.ts';

const act = (id: number, date: string, type: string, km: number, extra: Partial<ActivityLite> = {}): ActivityLite => ({
  id,
  name: `a${id}`,
  type: type as ActivityLite['type'],
  date,
  distanceKm: km,
  movingTime: '1h',
  movingTimeSec: 3600,
  pace: '',
  ...extra,
});

const LOG = [
  act(1, '2026-01-03', 'Run', 5),
  act(2, '2026-01-04', 'Run', 10, { elevationM: 80 }),
  act(3, '2026-01-05', 'Ride', 40, { elevationM: 300 }),
  act(4, '2026-03-14', 'Hike', 16, { elevationM: 640 }),
  act(5, '2026-03-14', 'Run', 5),
];

test('a month is summed on its own, with its top sport and longest activity', () => {
  const jan = summariseMonth(LOG, 0);
  assert.equal(jan.activities, 3);
  assert.equal(jan.km, 55);
  assert.equal(jan.activeDays, 3);
  assert.equal(jan.topSport?.id, 'run');
  assert.equal(jan.longest?.id, 3);
  assert.equal(summariseMonth(LOG, 1).activities, 0);
});

test('the year rolls up totals, streak, busiest month, weekday and climbs', () => {
  const y = summariseYear(LOG);
  assert.equal(y.activities, 5);
  assert.equal(y.km, 76);
  assert.equal(y.activeDays, 4);
  assert.equal(y.longestStreak, 3);
  assert.equal(y.busiestMonth?.month, 0);
  assert.equal(y.biggestClimb?.id, 4);
  assert.equal(y.topSport?.id, 'run');
  assert.deepEqual(y.busiestWeekday, { name: 'Saturday', count: 3 });
});

test('streaks count consecutive days only, and survive month ends', () => {
  assert.equal(longestStreak(['2026-01-30', '2026-01-31', '2026-02-01', '2026-02-03']), 3);
  assert.equal(longestStreak([]), 0);
});

test('so far runs January to the latest month: to now this year, to the last activity in a past year', () => {
  assert.deepEqual(monthsSoFar(LOG, 2025, new Date('2026-06-10')), [0, 1, 2]);
  assert.equal(monthsSoFar(LOG, 2026, new Date('2026-06-10')).length, 6);
  assert.deepEqual(monthsSoFar([], 2025, new Date('2026-06-10')), []);
});

test('a route becomes a path inside its square, and a one-point route is dropped', () => {
  const line = encodePolyline([
    [53.2, -2.9],
    [53.21, -2.88],
    [53.22, -2.9],
  ]);
  const d = glyphPath(line, 100, 100, 50)!;
  const nums = [...d.matchAll(/-?\d+\.\d/g)].map((m) => Number(m[0]));
  assert.ok(nums.every((n) => n >= 99.9 && n <= 150.1));
  assert.equal(glyphPath(encodePolyline([[53.2, -2.9]]), 0, 0, 50), null);
});

test('the poster lays routes out oldest first, inside the page', () => {
  const line = encodePolyline([
    [53.2, -2.9],
    [53.21, -2.88],
  ]);
  const routes = Array.from({ length: 30 }, (_, i) => ({ id: i, date: `2026-01-${String(30 - i).padStart(2, '0')}`, polyline: line, bucketId: 'run' }));
  const layout = layoutPoster(routes);
  assert.equal(layout.glyphs.length, 30);
  assert.equal(layout.glyphs[0].id, 29);
  assert.ok(layout.cols * layout.cell > 0);
});
