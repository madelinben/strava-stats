import assert from 'node:assert/strict';
import test from 'node:test';
// @ts-expect-error plain script without types, shared with the workflow
import { syncDue } from '../../scripts/sync-due.mjs';

const due = (now: string, last: string | null): boolean => syncDue(new Date(now), last ? new Date(last) : null);

test('a run that GitHub starts hours late still syncs, once', () => {
  assert.equal(due('2027-01-04T16:26:00Z', '2027-01-03T10:00:00Z'), true);
  assert.equal(due('2027-01-04T17:14:00Z', '2027-01-04T16:30:00Z'), false);
});

test('nothing is due before 9am', () => {
  assert.equal(due('2027-01-04T08:23:00Z', '2027-01-02T10:00:00Z'), false);
});

test('parkrun days sync again after 10am and 11am', () => {
  assert.equal(due('2027-01-02T10:23:00Z', '2027-01-02T09:25:00Z'), true); // Saturday
  assert.equal(due('2027-01-01T11:23:00Z', '2027-01-01T10:25:00Z'), true); // New Year's Day, a Friday
  assert.equal(due('2027-01-04T11:23:00Z', '2027-01-04T09:25:00Z'), false); // Monday
});

test('summer time uses the UK clock', () => {
  assert.equal(due('2027-07-05T08:23:00Z', '2027-07-04T12:00:00Z'), true); // 9:23am in the UK
});

test('unknown last sync means sync', () => {
  assert.equal(due('2027-01-04T07:00:00Z', null), true);
});
