import assert from 'node:assert/strict';
import test from 'node:test';
import type { GalleryPhoto } from './gallery.ts';
import { layoutCells, pickEvenly, recapByYear, stripPanels, stripPolygons, tileUrls } from './photo-art.ts';

const ph = (date: string, n = 0): GalleryPhoto => ({
  key: `${date}-${n}`, activityId: 1, activityName: 'Run', date, group: 'Other', url: `u-${date}-${n}`,
});

test('photos are picked evenly, keeping first and last', () => {
  assert.deepEqual(pickEvenly([1, 2, 3, 4, 5, 6, 7], 3), [1, 4, 7]);
  assert.deepEqual(pickEvenly([1, 2], 3), [1, 2]);
  assert.deepEqual(pickEvenly([1, 2, 3], 1), [2]);
  assert.deepEqual(pickEvenly([], 3), []);
});

test('a strip has one panel per photo, straight on the outer edges and slanted between them', () => {
  assert.equal(stripPanels(0).length, 0);
  assert.equal(stripPanels(1)[0].clip, 'none');
  const three = stripPanels(3, 30, 4);
  assert.equal(three.length, 3);
  assert.ok(three[0].clip.startsWith('polygon(0px 0, '));
  assert.ok(three[2].clip.includes('100% 0, 100% 100%'));
  assert.ok(three[1].clip.includes('32px 0'));
  assert.ok(three[1].clip.includes('2px 100%'));
});

test('photos group by year then month, newest first', () => {
  const years = recapByYear([ph('2026-12-06'), ph('2026-11-29'), ph('2026-11-02', 1), ph('2025-03-01')]);
  assert.deepEqual(years.map((y) => y.year), [2026, 2025]);
  assert.deepEqual(years[0].months.map((m) => [m.label, m.photos.length]), [['Dec', 1], ['Nov', 2]]);
  assert.equal(years[0].photos.length, 3);
});

test('letters take photos in turn, cycling when there are fewer photos than letters', () => {
  assert.deepEqual(tileUrls(['a', 'b'], '2026'), ['a', 'b', 'a', 'b']);
  assert.deepEqual(tileUrls([], 'Feb'), []);
});

test('pixel polygons match the css panels: straight outer edges, slanted dividers, a gap between', () => {
  const [a, b, c] = stripPolygons(3, 300, 100, 30, 4);
  assert.deepEqual([a[0].x, a[3].x], [0, 0]);
  assert.deepEqual([c[1].x, c[2].x], [300, 300]);
  assert.equal(b[0].x, 100 + 15 + 2);
  assert.equal(b[3].x, 100 - 15 + 2);
  assert.equal(a[1].x, 100 + 15 - 2);
  assert.equal(a[2].x, 100 - 15 - 2);
  assert.ok(b[0].x - a[1].x === 4);
});

const edges = (cells: Array<{ x: number; w: number }>) => cells.map((c) => [c.x, c.x + c.w]);

test('photos are shared out so an edge never falls inside a letter', () => {
  const letters = [100, 80, 120, 100]; // uneven letter boxes: boundaries at 0, 100, 180, 300, 400
  assert.deepEqual(edges(layoutCells(letters, 200, 1)), [[0, 400]]);
  assert.deepEqual(edges(layoutCells(letters, 200, 2)), [[0, 180], [180, 400]]);
  assert.deepEqual(edges(layoutCells(letters, 200, 3)), [[0, 100], [100, 300], [300, 400]]);
  assert.deepEqual(edges(layoutCells(letters, 200, 4)), [[0, 100], [100, 180], [180, 300], [300, 400]]);
});

test('with more photos than letters each letter is split into a tree of equal cells', () => {
  const letters = [100, 100, 100, 100];
  const five = layoutCells(letters, 200, 5);
  assert.equal(five.length, 5);
  assert.deepEqual(five.map((c) => c.photo), [0, 1, 2, 3, 4]);
  // every cell stays inside one letter, and the cells of a letter fill it exactly
  for (const c of five) assert.equal(Math.floor(c.x / 100), Math.floor((c.x + c.w - 0.001) / 100));
  const area = five.reduce((sum, c) => sum + c.w * c.h, 0);
  assert.equal(Math.round(area), 4 * 100 * 200);
  const eight = layoutCells(letters, 200, 8);
  assert.ok(eight.every((c) => c.w === 100 && c.h === 100));
  const twelve = layoutCells(letters, 200, 12);
  assert.equal(twelve.length, 12);
  assert.ok(twelve.every((c) => Math.round(c.w * c.h) === Math.round((100 * 200) / 3)));
  assert.deepEqual(layoutCells(letters, 200, 0), []);
});
