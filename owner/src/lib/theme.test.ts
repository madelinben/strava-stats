import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SPORT_THEMES } from './theme.ts';

function lum(hex: string): number {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const [r, g, b] = c.map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

const ratio = (a: string, b: string) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

test('every sport primary colour holds white text at 7:1 (WCAG AAA)', () => {
  for (const [id, t] of Object.entries(SPORT_THEMES)) {
    assert.ok(ratio('#ffffff', t.primary) >= 7, `${id} ${t.primary} = ${ratio('#ffffff', t.primary).toFixed(2)}`);
  }
});

test('every sport onDark colour holds 7:1 as text on the dark card (#181b21)', () => {
  for (const [id, t] of Object.entries(SPORT_THEMES)) {
    assert.ok(ratio(t.onDark, '#181b21') >= 7, `${id} ${t.onDark} = ${ratio(t.onDark, '#181b21').toFixed(2)}`);
  }
});
