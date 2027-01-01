import assert from 'node:assert/strict';
import test from 'node:test';
import { compareLetters, type LetterStatus, type ParkrunLocation } from './parkrun.ts';

const loc = (name: string, lat: number): ParkrunLocation => ({
  name, slug: name.toLowerCase(), letter: name[0], lat, lng: 0, location: '', country: 'UK', url: '',
});
const locations = [loc('Ash', 50.1), loc('Alder', 53.3), loc('Birch', 52.9), loc('Cedar', 50), loc('Zeta', 50)];
const statuses: Record<string, LetterStatus> = { A: 'todo', B: 'todo', C: 'done', X: 'abroad', Z: 'abroad' };
const south = { label: 'South', lat: 50, lng: 0 };
const north = { label: 'North', lat: 53, lng: 0 };

test('each remaining letter goes to the place with the nearest one, nearest first', () => {
  const rows = compareLetters(locations, statuses, [north, south]);
  assert.deepEqual(rows.map((r) => [r.letter, r.best.place.label, r.best.location.name]).sort(), [
    ['A', 'South', 'Ash'],
    ['B', 'North', 'Birch'],
  ]);
  assert.ok(rows[0].best.location.distanceKm <= rows[1].best.location.distanceKm);
  assert.equal(rows.find((r) => r.letter === 'A')?.others[0].location.name, 'Alder');
});

test('no places gives no rows', () => {
  assert.deepEqual(compareLetters(locations, statuses, []), []);
});
