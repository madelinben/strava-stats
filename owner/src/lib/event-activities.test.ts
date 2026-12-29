import assert from 'node:assert/strict';
import test from 'node:test';
import { eventActivityIds } from './event-activities.ts';
import type { TrackedEvent } from '../types.ts';

const ev = (date: string, activityType: TrackedEvent['activityType']): TrackedEvent => ({
  id: date, title: 'e', distanceKm: 10, activityType, date,
});

test('an event takes the activities of its date and kind, not other kinds or other days', () => {
  const acts = [
    { id: 1, date: '2026-06-28', type: 'Run' },
    { id: 2, date: '2026-06-28', type: 'Ride' },
    { id: 3, date: '2026-06-29', type: 'Run' },
    { id: 4, date: '2026-06-28', type: 'TrailRun' },
  ];
  assert.deepEqual([...eventActivityIds([ev('2026-06-28', 'Run')], acts)].sort(), [1, 4]);
});

test('with nothing of the same kind that day, every activity that day counts', () => {
  const acts = [
    { id: 1, date: '2026-04-25', type: 'Hike' },
    { id: 2, date: '2026-04-25', type: 'Ride' },
    { id: 3, date: '2026-04-26', type: 'Run' },
  ];
  assert.deepEqual([...eventActivityIds([ev('2026-04-25', 'Triathlon')], acts)].sort(), [1, 2]);
});
