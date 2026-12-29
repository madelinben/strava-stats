import assert from 'node:assert/strict';
import test from 'node:test';
import type { ActivityLite, TrackedEvent } from '../types.ts';
import { beatAt, buildMediaTimeline, dayCells, mediaDays, monthGrid, totalsTo } from './media-year.ts';
import { encodePolyline } from './polyline.ts';
import { tabsFromActivityLog } from './sports.ts';

const act = (id: number, date: string, type = 'Run', distanceKm = 5): ActivityLite => ({
  id, name: `a${id}`, type: type as ActivityLite['type'], date, distanceKm, movingTime: '25:00', movingTimeSec: 1500, pace: '',
});
const log = [act(1, '2026-06-27'), act(2, '2026-06-28', 'Run', 10), act(3, '2026-06-28', 'Ride'), act(4, '2026-07-02'), act(5, '2026-04-25')];
const events: TrackedEvent[] = [
  { id: 'e', title: 'Tatton 10k (charity)', distanceKm: 10, activityType: 'Run', date: '2026-06-28', officialTime: '56:38' },
  { id: 'n', title: 'No photos', distanceKm: 5, activityType: 'Run', date: '2026-04-25' },
  { id: 'f', title: 'Not run yet', distanceKm: 21.1, activityType: 'Run', date: '2027-01-31' },
];
const photos = { '1': [{ url: 'p.jpg' }], '2': [{ url: 'x.jpg' }, { url: 'y.jpg' }], '3': [{ url: 'ride.jpg' }] };

test('months start on Monday and know their length', () => {
  assert.deepEqual(monthGrid(2026, 5), { offset: 0, days: 30, rows: 5 }); // 1 June 2026 is a Monday
  assert.deepEqual(monthGrid(2027, 0), { offset: 4, days: 31, rows: 5 }); // 1 January 2027 is a Friday
  assert.equal(monthGrid(2028, 1).days, 29);
});

test('completed events and photo days are kept, the event first with its own photos leading', () => {
  const days = mediaDays({ log, fullLog: log, events, photos, eventsOnly: false });
  assert.deepEqual(days.map((d) => d.date), ['2026-04-25', '2026-06-27', '2026-06-28']);
  const tatton = days[2];
  assert.equal(tatton.title, 'Tatton 10k');
  assert.equal(tatton.detail, '10.0 km · 56:38');
  assert.deepEqual(tatton.photos, ['x.jpg', 'y.jpg', 'ride.jpg']);
  assert.deepEqual(days[0].photos, []);
});

test('events only, a chosen highlight, and a type filter that does not steal a run event', () => {
  assert.equal(mediaDays({ log, fullLog: log, events, photos, eventsOnly: true }).length, 2);
  const picked = mediaDays({ log, fullLog: log, events, photos, eventsOnly: true, picks: { '2026-06-28': 'y.jpg' } });
  assert.deepEqual(picked[1].photos.slice(0, 2), ['y.jpg', 'x.jpg']);
  const rides = mediaDays({ log: log.filter((a) => a.type === 'Ride'), fullLog: log, events, photos, eventsOnly: false });
  assert.deepEqual(rides.map((d) => [d.title, d.isEvent]), [['a3', false]]);
});

test('the video turns every month, stops at each photo day and stays about a minute long', () => {
  const days = mediaDays({ log, fullLog: log, events, photos, eventsOnly: false });
  const months = [0, 1, 2, 3, 4, 5, 6];
  const tl = buildMediaTimeline(2026, months, days);
  assert.equal(tl.beats.filter((b) => b.kind === 'photo').length, 3);
  assert.deepEqual([...new Set(tl.beats.flatMap((b) => (b.kind === 'sweep' ? [b.month] : [])))], months);
  tl.beats.reduce((end, b) => (assert.ok(Math.abs(b.at - end) < 1e-9), b.at + b.dur), 0);
  assert.equal(beatAt(tl, 0).beat.kind, 'intro');
  assert.equal(beatAt(tl, tl.total + 1).beat.kind, 'outro');
  const many = Array.from({ length: 120 }, (_, i) => ({ ...days[1], month: i % 12, day: (i % 28) + 1 })).sort((a, b) => a.month - b.month || a.day - b.day);
  assert.ok(buildMediaTimeline(2026, [...Array(12).keys()], many).total < 100);
});

test('totals run up to the day shown', () => {
  const days = mediaDays({ log, fullLog: log, events, photos, eventsOnly: false });
  const t = totalsTo(log, days, '2026-06-27');
  assert.deepEqual([t.activities, t.km, t.photos], [2, 10, 1]);
});

test('a new year keeps the activity types of earlier years, with nothing logged yet', () => {
  assert.deepEqual(tabsFromActivityLog([], [], log).map((t) => [t.id, t.count]), [['run', 0], ['ride', 0]]);
  assert.deepEqual(tabsFromActivityLog([act(9, '2027-01-01', 'Ride')], [], log).map((t) => [t.id, t.count]), [['ride', 1], ['run', 0]]);
});

test('a day shows its activity with a route first, then the longest, and counts the others', () => {
  const polyline = encodePolyline([[53.1, -2.9], [53.2, -2.8], [53.15, -2.7]]);
  const cells = dayCells([act(1, '2026-06-01', 'Padel', 0), act(2, '2026-06-01', 'Run', 5), act(3, '2026-06-02', 'Padel', 0)], [{ id: 2, date: '2026-06-01', polyline }]);
  const first = cells.get('2026-06-01')!;
  assert.equal(first.bucketId, 'run');
  assert.equal(first.more, 1);
  assert.ok(first.pts && first.pts.every(([x, y]) => Math.abs(x) <= 1 && Math.abs(y) <= 1));
  assert.deepEqual([cells.get('2026-06-02')!.pts, cells.get('2026-06-02')!.name], [null, 'a3']);
});
