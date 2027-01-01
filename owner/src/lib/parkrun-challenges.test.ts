import assert from 'node:assert/strict';
import test from 'node:test';
import type { ParkrunLocation, ParkrunVisit } from './parkrun.ts';
import { CHALLENGES, fillSlots, remaining } from './parkrun-challenges.ts';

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
