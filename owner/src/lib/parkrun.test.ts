import assert from 'node:assert/strict';
import { test } from 'node:test';
import { festiveVisits, nearestFestive, type ParkrunEvent, type ParkrunVisit } from './parkrun.ts';

const ev = (slug: string, lat: number, lng: number): ParkrunEvent => ({
  name: slug,
  slug,
  letter: slug[0].toUpperCase(),
  lat,
  lng,
  location: '',
  country: 'UK',
  url: '',
});

const near = ev('near', 51.5, -0.1);
const mid = ev('mid', 52.5, -1.5);
const far = ev('far', 55, -3);

test('nearestFestive keeps only listed events, nearest first, with their time', () => {
  const out = nearestFestive([far, near, mid], { far: '09:00', near: '10:00' }, { lat: 51.5, lng: -0.1 });
  assert.deepEqual(
    out.map((e) => [e.slug, e.time]),
    [
      ['near', '10:00'],
      ['far', '09:00'],
    ],
  );
});

test('nearestFestive ignores inherited keys like "constructor"', () => {
  assert.deepEqual(nearestFestive([ev('constructor', 0, 0)], {}, { lat: 0, lng: 0 }), []);
});

test('festiveVisits matches the day in any year, oldest first', () => {
  const visit = (date: string): ParkrunVisit => ({ activityName: 'parkrun', date, event: near, matchKm: 0 });
  const out = festiveVisits([visit('2026-12-25'), visit('2025-12-25'), visit('2026-12-26')], '12-25');
  assert.deepEqual(
    out.map((v) => v.date),
    ['2025-12-25', '2026-12-25'],
  );
});
