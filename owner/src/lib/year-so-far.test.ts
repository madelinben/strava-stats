import assert from 'node:assert/strict';
import { test } from 'node:test';
import { encodePolyline } from './polyline.ts';
import { spanOf, POSTER, compareMonths, compareYears, cumulativeKm, deltaLabel, glyphPath, layoutPoster, longestStreak, monthsSoFar, summariseMonth, summariseYear, upTo } from './year-so-far.ts';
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

const D2025 = [act(10, '2025-01-10', 'Run', 10), act(11, '2025-06-20', 'Run', 20), act(12, '2025-11-20', 'Ride', 100)];
const D2026 = [act(20, '2026-01-12', 'Run', 15), act(21, '2026-06-10', 'Run', 30), act(22, '2026-06-25', 'Run', 5)];

test('years are compared over the same days: later 2025 activity is left out of the like-for-like total', () => {
  const c = compareYears(D2026, D2025, 2026, new Date(2026, 5, 15));
  assert.equal(c.thisTotals.km, 45);
  assert.equal(c.lastTotals.km, 10);
  assert.equal(c.lastFull.km, 130);
  assert.equal(c.window, '1 Jan – 15 Jun');
  assert.equal(c.thisSeries.length, 166);
  assert.equal(c.thisSeries.at(-1), 45);
  assert.equal(c.lastSeries.length, 365);
});

test('a month is compared with the one before over the same days, and January with last December', () => {
  const log = [act(1, '2026-05-02', 'Run', 10), act(2, '2026-05-20', 'Run', 10), act(3, '2026-06-03', 'Run', 8), act(4, '2026-06-16', 'Run', 9)];
  const c = compareMonths(log, [], 2026, 5, new Date(2026, 5, 10));
  assert.equal(c.thisTotals.km, 8);
  assert.equal(c.lastTotals.km, 10);
  assert.equal(c.lastFull.km, 20);
  const jan = compareMonths([act(5, '2026-01-04', 'Run', 12)], [act(6, '2025-12-02', 'Run', 7)], 2026, 0, new Date(2026, 0, 20));
  assert.equal(jan.lastLabel, 'December');
  assert.equal(jan.lastTotals.km, 7);
});

test('change is shown as a percentage, new, or no change', () => {
  assert.deepEqual(deltaLabel(150, 100), { text: '▲ 50%', dir: 'up' });
  assert.deepEqual(deltaLabel(75, 100), { text: '▼ 25%', dir: 'down' });
  assert.deepEqual(deltaLabel(5, 0), { text: 'new', dir: 'up' });
  assert.deepEqual(deltaLabel(100, 100), { text: 'no change', dir: 'flat' });
  assert.equal(upTo(D2026, 5, 10).length, 2);
  assert.deepEqual(cumulativeKm([act(1, '2026-01-02', 'Run', 3), act(2, '2026-01-03', 'Run', 2)], (a) => Number(a.date.slice(8, 10)), 4), [0, 3, 5, 5]);
});

test('the routes poster keeps every row above the title, however many routes the year has', () => {
  const polyline = encodePolyline([[53.1, -2.9], [53.2, -2.8], [53.15, -2.7]]);
  for (const n of [1, 7, 60, 126, 155, 300, 420]) {
    const routes = Array.from({ length: n }, (_, i) => ({ id: i + 1, date: '2027-01-01', polyline, bucketId: 'run' }));
    const l = layoutPoster(routes);
    assert.equal(l.glyphs.length, n);
    assert.ok(POSTER.gridTop + l.rows * l.cell <= POSTER.gridBottom + 0.01, `${n} routes`);
  }
});

test('a span names the first and last year', () => {
  const on = (date: string) => ({ date }) as Parameters<typeof spanOf>[0][number];
  assert.equal(spanOf([on('2027-01-01'), on('2024-05-05')]), '2024–27');
  assert.equal(spanOf([on('2026-02-01')]), '2026');
});
