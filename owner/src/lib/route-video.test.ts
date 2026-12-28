import assert from 'node:assert/strict';
import test from 'node:test';
import { buildHighlights, buildTimeline, normalisePoints, stateAt, type Highlight, type PlayerRun } from './route-video.ts';
import type { ActivityLite, RunEffort, TrackedEvent } from '../types.ts';

const run = (id: number, date: string, km = 5): PlayerRun => ({
  id, date, name: `r${id}`, km, sec: km * 300, elevM: 10, colour: '#fff', pts: [[-1, 0], [1, 0]],
});

test('a route is fitted into the -1..1 box and keeps its proportions', () => {
  const pts = normalisePoints([[50, -2], [50.01, -2], [50.01, -1.98], [50, -1.98]]);
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  assert.equal(Math.max(...xs.map(Math.abs), ...ys.map(Math.abs)), 1);
  assert.ok(Math.max(...xs) - Math.min(...xs) > Math.max(...ys) - Math.min(...ys)); // wider than tall
  assert.deepEqual(normalisePoints([[1, 1]]), []);
});

test('runs are laid out in order, highlights add a pause, totals build up', () => {
  const hl = new Map<number, Highlight>([[2, { tags: ['NEW PB'], lines: [{ big: '5K · 22:00', small: '' }] }]]);
  const tl = buildTimeline([run(1, '2026-01-01'), run(2, '2026-01-08'), run(3, '2026-01-15')], hl, 30);
  assert.equal(tl.segments.length, 3);
  assert.ok(tl.segments[1].hold > tl.segments[0].hold + 1.5);
  assert.ok(tl.segments[1].at > tl.segments[0].at + tl.segments[0].draw);
  assert.equal(tl.totals.km, 15);
  assert.equal(tl.segments[2].before.runs, 2);
  assert.ok(tl.total > tl.segments[2].at + tl.segments[2].draw);
});

test('a year of runs still fits in about a minute', () => {
  const runs = Array.from({ length: 100 }, (_, i) => run(i + 1, `2026-01-${String((i % 28) + 1).padStart(2, '0')}`));
  const hl = new Map<number, Highlight>(
    [10, 40, 70, 90].map((id) => [id, { tags: ['EVENT'], lines: [{ big: 'x', small: '' }] }]),
  );
  const tl = buildTimeline(runs, hl, 50);
  assert.ok(tl.total < 75, `total ${tl.total}`);
});

test('the frame state walks through intro, draw, hold, tunnel and outro with growing totals', () => {
  const hl = new Map<number, Highlight>([[1, { tags: ['EVENT'], lines: [{ big: 'e', small: '' }] }]]);
  const tl = buildTimeline([run(1, '2026-01-01', 10), run(2, '2026-01-08', 10)], hl, 30);
  const [a, b] = tl.segments;
  assert.equal(stateAt(tl, 0).phase, 'intro');
  const mid = stateAt(tl, a.at + a.draw / 2);
  assert.equal(mid.phase, 'draw');
  assert.equal(Math.round(mid.totals.km), 5);
  assert.equal(stateAt(tl, a.at + a.draw + 0.5).phase, 'hold');
  assert.equal(stateAt(tl, b.at - tl.tunnel / 2).phase, 'tunnel');
  assert.equal(stateAt(tl, b.at - tl.tunnel / 2).totals.runs, 1);
  const end = stateAt(tl, tl.total);
  assert.equal(end.phase, 'outro');
  assert.equal(end.totals.km, 20);
  assert.equal(stateAt(buildTimeline([], new Map()), 1).phase, 'outro');
});

test('past events and new personal bests become highlights on their activity', () => {
  const log: ActivityLite[] = [
    { id: 1, name: 'Chester 10K', type: 'Run', date: '2026-03-01', distanceKm: 10, movingTime: '48:20', movingTimeSec: 2900, pace: '' },
    { id: 2, name: 'Easy', type: 'Run', date: '2026-03-08', distanceKm: 5, movingTime: '25:00', movingTimeSec: 1500, pace: '' },
  ];
  const events: TrackedEvent[] = [
    { id: 'e', title: 'Chester 10K', distanceKm: 10, activityType: 'Run', date: '2026-03-01', officialTime: '48:10' },
    { id: 'old', title: 'Old', distanceKm: 5, activityType: 'Run', date: '2025-03-01' },
  ];
  const efforts: RunEffort[] = [
    { id: 9, date: '2025-05-01', name: 'p', efforts: { '5k': 1500 } },
    { id: 2, date: '2026-03-08', name: 'Easy', efforts: { '5k': 1440 } },
  ];
  const h = buildHighlights(2026, log, events, efforts);
  assert.deepEqual(h.get(1)?.tags, ['EVENT']);
  assert.equal(h.get(1)?.lines[0].small, '10 km · 48:10');
  assert.deepEqual(h.get(2)?.tags, ['NEW PB']);
  assert.equal(h.get(2)?.lines[0].big, '5K · 24:00');
  assert.equal(h.get(2)?.lines[0].small, '1:00 faster than before');
  assert.equal(h.size, 2);
});
