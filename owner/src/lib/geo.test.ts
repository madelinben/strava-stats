import assert from 'node:assert/strict';
import { test } from 'node:test';
import { trimRange } from './geo.ts';
import { decodePolyline, encodePolyline } from './polyline.ts';

// ~11 m per 0.0001 deg latitude; a straight north-going line of 101 points, 1.1 km long.
const line: [number, number][] = Array.from({ length: 101 }, (_, i) => [53 + i * 0.0001, -2.9]);

test('trimRange cuts both ends by the given metres', () => {
  const r = trimRange(line, 200);
  assert.ok(r);
  const [from, to] = r;
  assert.ok(from >= 18 && from <= 19, `from=${from}`); // ~200 m / 11 m
  assert.ok(to >= 81 && to <= 82, `to=${to}`);
});

test('trimRange returns null when the route is shorter than both cuts', () => {
  assert.equal(trimRange(line.slice(0, 30), 200), null);
  assert.equal(trimRange([], 200), null);
});

test('encodePolyline round-trips', () => {
  const back = decodePolyline(encodePolyline(line));
  assert.equal(back.length, line.length);
  assert.ok(Math.abs(back[50][0] - line[50][0]) < 1e-5);
});
