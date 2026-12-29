import assert from 'node:assert/strict';
import test from 'node:test';
import { KM_PER_MILE, formatMiles, rankNearby, type NearbyItem } from './parkrun.ts';

const item = (slug: string, letter: string, mi: number): NearbyItem => ({
  name: slug, slug, letter, lat: 0, lng: 0, location: '', country: 'UK', url: '', distanceKm: mi * KM_PER_MILE,
});
const items = [item('b2', 'B', 12), item('a1', 'A', 3), item('b1', 'B', 5), item('c1', 'C', 40), item('a2', 'A', 18)];

test('only what is inside the radius is kept, numbered nearest first', () => {
  const out = rankNearby([...items], 20, 'distance');
  assert.deepEqual(out.map((o) => o.slug), ['a1', 'b1', 'b2', 'a2']);
  assert.deepEqual(out.map((o) => o.pin), ['1', '2', '3', '4']);
});

test('sorting by letter groups letters, nearest first inside each, pins show the letter', () => {
  const out = rankNearby([...items], 50, 'letter');
  assert.deepEqual(out.map((o) => o.slug), ['a1', 'a2', 'b1', 'b2', 'c1']);
  assert.deepEqual(out.map((o) => o.pin), ['A', 'A', 'B', 'B', 'C']);
  assert.deepEqual(out.map((o) => o.letterRank), [1, 2, 1, 2, 1]);
  assert.equal(out.find((o) => o.slug === 'c1')?.rank, 5);
});

test('the limit keeps the nearest and miles are formatted', () => {
  assert.deepEqual(rankNearby([...items], 100, 'distance', 2).map((o) => o.slug), ['a1', 'b1']);
  assert.equal(formatMiles(3.2 * KM_PER_MILE), '3.2 mi');
  assert.equal(formatMiles(155.4 * KM_PER_MILE), '155 mi');
});
