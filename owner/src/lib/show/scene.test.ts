import assert from 'node:assert/strict';
import test from 'node:test';
import type { Highlight, PlayerRun } from '../route-video.ts';
import { groundOf } from './ground.ts';
import { displayOf, type Show } from './scene.ts';

const run = (id: number): PlayerRun => ({ id, date: `2026-01-${String((id % 28) + 1).padStart(2, '0')}`, name: `r${id}`, km: 5, sec: 1500, elevM: 10, colour: '#ff8866', pts: [[-1, 0], [1, 0]] });
const show = (n: number, best: number[] = []): Show => ({
  year: 2026,
  label: 'RUNNING',
  runs: Array.from({ length: n }, (_, i) => run(i + 1)),
  log: [],
  highlights: new Map(best.map((id): [number, Highlight] => [id, { tags: ['EVENT'], lines: [] }])),
  pics: [],
  area: { routes: [], ground: groundOf([], 1) },
});

test('a busy year of fireworks still fits in about a minute, with every highlight in it', () => {
  const best = Array.from({ length: 30 }, (_, i) => i * 10 + 1);
  const d = displayOf(show(300, best));
  assert.ok(d.total < 80, `${d.total}`);
  assert.deepEqual(d.lit.filter((l) => l.best).map((l) => l.run?.id), best);
});

test('one route gets the whole sky, and none still ends well', () => {
  assert.equal(displayOf(show(1)).lit[0].r, 430);
  assert.ok(displayOf(show(0)).total > 6);
});

test('a square is counted once however often it is crossed', () => {
  const line: Array<[number, number]> = [[0.01, 0.01], [0.51, 0.01]];
  const g = groundOf([line, line], 2);
  assert.equal(g.squares.length, 11);
  assert.ok(g.squares.every((s) => s.first === 0));
});
