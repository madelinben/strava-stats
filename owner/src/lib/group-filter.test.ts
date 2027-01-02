import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { ActivityLite } from '../types';
import { groupTotals, groupsIn, inGroup, quickest, routesOf } from './group-filter';

const a = (id: number, name: string, date: string, distanceKm: number, movingTimeSec: number): ActivityLite => ({
  id, name, date, distanceKm, movingTimeSec, type: 'Run', movingTime: '', pace: '',
});
const log = [a(1, 'Parkrun 1', '2026-01-03', 5, 1500), a(2, 'CHSTR loop', '2026-01-05', 6, 2160), a(3, 'Parkrun 2', '2026-01-10', 5, 1400)];

test('a group keeps only its own activities and routes', () => {
  const parkrun = inGroup(log, 'parkrun');
  assert.deepEqual(parkrun.map((x) => x.id), [1, 3]);
  assert.equal(inGroup(log, null).length, 3);
  assert.deepEqual(groupsIn(log).map((g) => g.id), ['parkrun', 'chstr']);
  const routes = { run: [1, 2, 3].map((id) => ({ id, date: '', polyline: '' })) };
  assert.deepEqual(routesOf(routes, parkrun).run.map((r) => r.id), [1, 3]);
});

test('totals and quickest efforts come from the group only', () => {
  const t = groupTotals(inGroup(log, 'parkrun'));
  assert.equal(t.count, 2);
  assert.equal(t.km, 10);
  assert.equal(t.avgPace, 290);
  assert.equal(t.fastestPace, 280);
  assert.equal(t.last?.id, 3);
  const records = [{ id: 2, date: '2026-01-05', name: 'CHSTR loop', efforts: { '5k': 100 } }, { id: 3, date: '2026-01-10', name: 'Parkrun 2', efforts: { '5k': 1400 } }];
  assert.equal(quickest(records, inGroup(log, 'parkrun'), '5k')?.seconds, 1400);
});
