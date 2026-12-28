import assert from 'node:assert/strict';
import test from 'node:test';
import type { ActivityLite, RunEffort } from '../types.ts';
import { effortsFromLog, formatEffortTime, pbsByActivity } from './efforts.ts';

const rec = (id: number, date: string, efforts: Record<string, number>): RunEffort => ({ id, date, name: `r${id}`, efforts });

test('only runs that beat the best so far are flagged, and earlier years set the time to beat', () => {
  const records = [
    rec(1, '2025-06-01', { '5k': 1500, '10k': 3200 }),
    rec(2, '2026-02-01', { '5k': 1520 }), // slower: no flag
    rec(3, '2026-03-01', { '5k': 1450, '10k': 3300 }), // 5k PB only
    rec(4, '2026-04-01', { '5k': 1450 }), // equal: no flag
    rec(5, '2026-05-01', { '10k': 3100, half: 7000 }), // 10k PB and a first half
  ];
  const pbs = pbsByActivity(records, 2026);
  assert.deepEqual([...pbs.keys()], [3, 5]);
  assert.deepEqual(pbs.get(3), [{ id: '5k', label: '5K', seconds: 1450, previous: 1500 }]);
  assert.deepEqual(pbs.get(5)?.map((l) => [l.id, l.previous]), [['10k', 3200], ['half', null]]);
  assert.equal(pbsByActivity(records, 2025).size, 1);
});

test('times are shown as m:ss or h:mm:ss', () => {
  assert.equal(formatEffortTime(1334), '22:14');
  assert.equal(formatEffortTime(5025), '1:23:45');
});

test('without best efforts, near-distance runs give an estimated time at the standard distance', () => {
  const run = (id: number, km: number, sec: number, type = 'Run'): ActivityLite => ({
    id, name: `a${id}`, type: type as ActivityLite['type'], date: '2026-01-01', distanceKm: km, movingTime: '', movingTimeSec: sec, pace: '',
  });
  const out = effortsFromLog([run(1, 5.2, 1560), run(2, 7, 2000), run(3, 5, 1500, 'Ride')]);
  assert.equal(out.length, 1);
  assert.equal(out[0].estimated, true);
  assert.equal(Math.round(out[0].efforts['5k']), 1500);
});
