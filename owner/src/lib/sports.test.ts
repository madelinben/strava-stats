import assert from 'node:assert/strict';
import { test } from 'node:test';
import { filterBySport } from './sports.ts';
import type { ActivityLite } from '../types.ts';

const mk = (id: number, type: string): ActivityLite => ({
  id, name: `a${id}`, type, date: '2026-01-01', distanceKm: 1, movingTime: '10:00', movingTimeSec: 600, pace: '',
});

test('filterBySport keeps one sport bucket and passes "all" through', () => {
  const log = [mk(1, 'Run'), mk(2, 'TrailRun'), mk(3, 'Ride'), mk(4, 'Hike')];
  assert.deepEqual(filterBySport(log, 'run').map((a) => a.id), [1, 2]);
  assert.deepEqual(filterBySport(log, 'ride').map((a) => a.id), [3]);
  assert.equal(filterBySport(log, 'all').length, 4);
  assert.equal(filterBySport(log, 'padel').length, 0);
});
