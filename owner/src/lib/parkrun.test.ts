import assert from 'node:assert/strict';
import { test } from 'node:test';
import { specialEventVisits, nearestForSpecialEvent, type ParkrunLocation, type ParkrunVisit } from './parkrun.ts';

const makeLocation = (slug: string, lat: number, lng: number): ParkrunLocation => ({
  name: slug,
  slug,
  letter: slug[0].toUpperCase(),
  lat,
  lng,
  location: '',
  country: 'UK',
  url: '',
});

const near = makeLocation('near', 51.5, -0.1);
const mid = makeLocation('mid', 52.5, -1.5);
const far = makeLocation('far', 55, -3);

test('nearestForSpecialEvent keeps only listed locations, nearest first, with their time', () => {
  const out = nearestForSpecialEvent([far, near, mid], { far: '09:00', near: '10:00' }, { lat: 51.5, lng: -0.1 });
  assert.deepEqual(
    out.map((e) => [e.slug, e.time]),
    [
      ['near', '10:00'],
      ['far', '09:00'],
    ],
  );
});

test('nearestForSpecialEvent ignores inherited keys like "constructor"', () => {
  assert.deepEqual(nearestForSpecialEvent([makeLocation('constructor', 0, 0)], {}, { lat: 0, lng: 0 }), []);
});

test('specialEventVisits matches the day in any year, oldest first', () => {
  const visit = (date: string): ParkrunVisit => ({ activityName: 'parkrun', date, location: near, matchKm: 0 });
  const out = specialEventVisits([visit('2026-12-25'), visit('2025-12-25'), visit('2026-12-26')], '12-25');
  assert.deepEqual(
    out.map((v) => v.date),
    ['2025-12-25', '2026-12-25'],
  );
});
