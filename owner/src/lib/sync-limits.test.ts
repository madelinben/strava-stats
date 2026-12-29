import assert from 'node:assert/strict';
import test from 'node:test';
import { dailyLimitReached, msUntilLimitReset, needsEfforts } from './sync-limits.ts';

test('a limited sync waits until just after the next quarter hour', () => {
  assert.equal(msUntilLimitReset(Date.parse('2026-12-29T11:23:35Z')), (6 * 60 + 25 + 5) * 1000);
  assert.equal(msUntilLimitReset(Date.parse('2026-12-29T11:29:37Z')), (23 + 5) * 1000);
});

test('the daily limit is told apart from the 15-minute one', () => {
  assert.equal(dailyLimitReached('201,400', '200,2000'), false);
  assert.equal(dailyLimitReached('20,2000', '200,2000'), true);
  assert.equal(dailyLimitReached(null, null), false);
});

test('only new and recent runs are asked for again', () => {
  const now = Date.parse('2026-12-29T09:00:00Z');
  const cached = new Set(['1', '2']);
  assert.equal(needsEfforts({ id: 1, start_date: '2026-06-28T08:00:00Z' }, cached, now), false);
  assert.equal(needsEfforts({ id: 2, start_date: '2026-12-27T08:00:00Z' }, cached, now), true);
  assert.equal(needsEfforts({ id: 3, start_date: '2026-06-28T08:00:00Z' }, cached, now), true);
});
