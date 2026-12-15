import assert from 'node:assert/strict';
import { test } from 'node:test';
import { coverRect, PRESETS } from './frame.ts';

test('coverRect crops a wide image to a tall frame, centred', () => {
  const r = coverRect(2000, 1000, 1080, 1920);
  assert.ok(Math.abs(r.sh - 1000) < 1e-6, 'full height used');
  assert.ok(Math.abs(r.sw / r.sh - 1080 / 1920) < 1e-6, 'aspect matches frame');
  assert.ok(Math.abs(r.sx - (2000 - r.sw) / 2) < 1e-6, 'centred horizontally');
});

test('coverRect crops a tall image to a wide frame', () => {
  const r = coverRect(1000, 2000, 1200, 900);
  assert.ok(Math.abs(r.sw - 1000) < 1e-6);
  assert.ok(Math.abs(r.sw / r.sh - 1200 / 900) < 1e-6);
});

test('presets include Instagram post 4:5 and story 9:16', () => {
  assert.deepEqual(PRESETS.portrait.size, [1080, 1350]);
  assert.deepEqual(PRESETS.story.size, [1080, 1920]);
});
