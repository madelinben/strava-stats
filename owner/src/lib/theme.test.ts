import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SPORT_THEMES } from './theme.ts';

function lum(hex: string): number {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const [r, g, b] = c.map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

test('every sport primary colour holds white text at 4.5:1 (WCAG AA)', () => {
  for (const [id, t] of Object.entries(SPORT_THEMES)) {
    const ratio = 1.05 / (lum(t.primary) + 0.05);
    assert.ok(ratio >= 4.5, `${id} ${t.primary} contrast ${ratio.toFixed(2)}`);
  }
});
