import assert from 'node:assert/strict';
import { test } from 'node:test';
import { runningPbs } from './running-pbs.ts';

const effort = (id: string, value: string) => ({ id, label: `Quickest ${id}`, value, pace: '5:00 /km', sub: 'a run' });
const dashboard = {
  generatedAt: '2026-12-17T08:00:00Z',
  years: { all: { running: { distancePbs: [effort('5k', '24:43'), effort('10k', '56:24'), effort('10mile', '—'), effort('half', '—')] } } },
};

test('keeps 5k, 10k and half in order with short labels', () => {
  const out = runningPbs(dashboard);
  assert.deepEqual(out?.pbs.map((p) => [p.id, p.label, p.value]), [['5k', '5k', '24:43'], ['10k', '10k', '56:24'], ['half', '21.1k', '—']]);
  assert.equal(out?.updatedAt, '2026-12-17T08:00:00Z');
});

test('returns null when the dashboard has no efforts', () => {
  assert.equal(runningPbs({}), null);
  assert.equal(runningPbs({ years: { all: { running: { distancePbs: [] } } } }), null);
});
