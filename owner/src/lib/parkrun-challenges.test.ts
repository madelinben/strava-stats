import assert from 'node:assert/strict';
import test from 'node:test';
import type { ParkrunLocation, ParkrunVisit } from './parkrun.ts';
import { CHALLENGES, fillSlots, openGoals, remaining, suggestNext } from './parkrun-challenges.ts';

const loc = (name: string, lat = 0): ParkrunLocation => ({
  name, slug: name.toLowerCase().replace(/ /g, ''), letter: name[0].toUpperCase(), lat, lng: 0, location: '', country: 'UK', url: '',
});
const visit = (name: string, date: string): ParkrunVisit => ({ activityName: 'parkrun', date, location: loc(name), matchKm: 0 });
const challenge = (id: string) => CHALLENGES.find((c) => c.id === id)!;

test('Namely needs a parkrun for all 15 letters, and one parkrun fills one slot', () => {
  const slots = fillSlots(challenge('namely'), [visit('Ellesmere Port', '2026-10-24'), visit('Ellesmere Port', '2026-11-07')]);
  assert.equal(slots.length, 15);
  assert.equal(slots.filter((s) => s.visit).length, 1);
});

test('compass points are found inside names', () => {
  const done = fillSlots(challenge('compass'), [visit('Northwich', '2026-12-12')]).filter((s) => s.visit);
  assert.deepEqual(done.map((s) => s.rule.value), ['North']);
});

test('remaining groups repeats and offers the nearest parkruns not yet run', () => {
  const visits = [visit('Brooklands', '2026-01-31')];
  const all = [loc('Brooklands'), loc('Bushy', 2), loc('Bala', 1), loc('Bedford', 3), loc('Bolton', 4)];
  const [b, g] = remaining(fillSlots(challenge('staying-alive'), visits), all, visits, { lat: 0, lng: 0 });
  assert.equal(b.count, 2);
  assert.deepEqual(b.options.map((o) => o.name), ['Bala', 'Bushy', 'Bedford']);
  assert.equal(g.count, 3);
});

test('the suggestion favours more challenges for the distance, and keeps to new letters', () => {
  const visits = [visit('Brooklands', '2026-01-31')];
  const all = [loc('Brooklands'), loc('Bedford', 0.01), loc('Kingston', 0.02), loc('Southport', 0.1)];
  const places = [{ label: 'Home', lat: 0, lng: 0 }];
  const goals = openGoals(all, visits);

  const [first] = suggestNext(all, visits, goals, places);
  assert.equal(first.location.name, 'Southport');
  assert.deepEqual(first.covers, ['Alphabeteer', 'Compass Club', 'Snakes']);
  assert.ok(suggestNext(all, visits, goals, places).every((s) => s.location.name !== 'Bedford'));

  const without = suggestNext(all, visits, goals.filter((g) => g.id !== 'alphabeteer'), places);
  assert.ok(without.some((s) => s.location.name === 'Bedford'));
});

test('distance is measured from the nearest selected place', () => {
  const all = [loc('Southport', 5)];
  const [s] = suggestNext(all, [], openGoals(all, []), [
    { label: 'Far', lat: 0, lng: 0 },
    { label: 'Near', lat: 5, lng: 0 },
  ]);
  assert.equal(s.from.label, 'Near');
});
