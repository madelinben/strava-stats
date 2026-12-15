import assert from 'node:assert/strict';
import { test } from 'node:test';
import { clampPan, clampScale, groupPhotos, pinchScale, stepIndex, swipeStep, type GalleryPhoto } from './gallery.ts';

const ph = (activityId: number, date: string, group: string, n = 0): GalleryPhoto => ({
  key: `${activityId}-${n}`, activityId, activityName: `Run ${activityId}`, date, group, url: `https://x/${activityId}-${n}.jpg`,
});
const photos = [ph(3, '2026-12-06', 'Events'), ph(2, '2026-11-29', 'Parkrun', 0), ph(2, '2026-11-29', 'Parkrun', 1), ph(1, '2026-11-01', 'CHSTR')];

test('groups by activity, month and group, keeping newest-first order', () => {
  assert.deepEqual(groupPhotos(photos, 'activity').map((s) => [s.key, s.photos.length]), [['3', 1], ['2', 2], ['1', 1]]);
  assert.deepEqual(groupPhotos(photos, 'month').map((s) => [s.key, s.photos.length]), [['2026-12', 1], ['2026-11', 3]]);
  assert.deepEqual(groupPhotos(photos, 'group').map((s) => s.title), ['Events', 'Parkrun', 'CHSTR']);
  assert.equal(groupPhotos(photos, 'all').length, 1);
  assert.equal(groupPhotos([], 'month').length, 0);
});

test('scale stays between 1x and 4x and pinch follows finger distance', () => {
  assert.equal(clampScale(0.2), 1);
  assert.equal(clampScale(9), 4);
  assert.equal(pinchScale(1, 100, 200), 2);
  assert.equal(pinchScale(2, 100, 400), 4);
  assert.equal(pinchScale(2, 0, 400), 2);
});

test('pan is limited so the image cannot leave its frame', () => {
  assert.deepEqual(clampPan({ x: 500, y: -500 }, 1, { w: 300, h: 400 }), { x: 0, y: 0 });
  assert.deepEqual(clampPan({ x: 500, y: -500 }, 3, { w: 300, h: 400 }), { x: 300, y: -400 });
  assert.deepEqual(clampPan({ x: 40, y: 10 }, 2, { w: 300, h: 400 }), { x: 40, y: 10 });
});

test('carousel steps wrap and swipes need to be long and mostly horizontal', () => {
  assert.equal(stepIndex(0, -1, 5), 4);
  assert.equal(stepIndex(4, 1, 5), 0);
  assert.equal(swipeStep(-80, 10), 1);
  assert.equal(swipeStep(80, 10), -1);
  assert.equal(swipeStep(30, 0), 0);
  assert.equal(swipeStep(60, 80), 0);
});
