import assert from 'node:assert/strict';
import { test } from 'node:test';
import { searchPlaces, type TownRow } from './place-search.ts';
import type { ParkrunEvent } from './parkrun.ts';

const towns: TownRow[] = [
  ['1', 'Chester', 53.19, -2.89],
  ['2', 'Chesterfield', 53.23, -1.43],
  ['3', 'Manchester', 53.48, -2.24],
];
const ev = (name: string, location: string, lat: number, lng: number): ParkrunEvent =>
  ({ name, slug: name.toLowerCase(), letter: name[0]!.toUpperCase(), lat, lng, location, country: 'UK', url: '' }) as ParkrunEvent;
const events = [ev('Delamere Forest', 'Delamere Forest', 53.22, -2.65), ev('Chester Meadows', 'Chester Meadows', 53.18, -2.88)];

test('needs two characters and returns nothing otherwise', () => {
  assert.deepEqual(searchPlaces('c', towns, events), []);
});

test('names starting with the text rank first (towns before courses), then names that only contain it', () => {
  const r = searchPlaces('chester', towns, events).map((x) => x.label);
  assert.deepEqual(r.slice(0, 3), ['Chester', 'Chesterfield', 'Chester Meadows']);
  assert.ok(r.includes('Manchester'), 'contains match is still offered');
  assert.ok(r.indexOf('Manchester') > r.indexOf('Chester Meadows'), 'a name that only contains the text comes last');
});

test('finds places that only exist as a parkrun course, ignoring case and accents', () => {
  const r = searchPlaces('DELAMÈRE', towns, events);
  assert.equal(r[0]?.label, 'Delamere Forest');
  assert.equal(r[0]?.sub, 'parkrun course');
});

test('respects the limit', () => {
  assert.equal(searchPlaces('ch', towns, events, 2).length, 2);
});
